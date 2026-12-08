import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";
import { ClusteringService } from "../algorithms/clustering.service";

type PartnerInput = {
  name?: string; category?: string; address?: string; distanceKm?: number;
  minimumGrade?: number; availability?: "TERSEDIA" | "TIDAK_TERSEDIA" | "PERLU_KONFIRMASI";
  verification?: "RESMI" | "SEKUNDER" | "BELUM_ADA";
  sourceDescription?: string; scoreDta?: number; scorePsi?: number; scoreSia?: number;
};

@Injectable()
export class PartnersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService, private readonly clustering: ClusteringService) {}

  private validateComplete(input: {
    name: string; address: string; distanceKm: number; minimumGrade: number;
    scoreDta: number; scorePsi: number; scoreSia: number;
  }) {
    if (!input.name.trim()) throw new BadRequestException("Nama mitra wajib diisi");
    if (!input.address.trim()) throw new BadRequestException("Alamat wajib diisi; gunakan 'Belum terverifikasi' jika alamat belum diketahui");
    if (!Number.isFinite(input.distanceKm) || input.distanceKm <= 0) throw new BadRequestException("Jarak harus lebih dari 0 km");
    if (!Number.isFinite(input.minimumGrade) || input.minimumGrade <= 0 || input.minimumGrade > 100) throw new BadRequestException("Nilai minimum harus lebih dari 0 dan maksimal 100");
    for (const [label, value] of [["DTA", input.scoreDta], ["PSI", input.scorePsi], ["SIA", input.scoreSia]] as const) {
      if (!Number.isFinite(value) || value < 0 || value > 100) throw new BadRequestException("Skor " + label + " harus berada pada rentang 0 sampai 100");
    }
  }

  async list(page = 1, status: "active" | "archived" | "all" = "active", includeCounts = false, search = "") {
    const take = 50;
    const safePage = Math.max(1, page);
    const q = search.trim().slice(0, 190);
    const where: Prisma.PartnerWhereInput = { ...(status === "all" ? {} : { isActive: status === "active" }), ...(q ? { AND: q.split(/\s+/).map(term => ({ OR: [{ name: { contains: term } }, { category: { contains: term } }, { address: { contains: term } }] })) } : {}) };
    const [items, active, archived, matched] = await this.prisma.$transaction([
      this.prisma.partner.findMany({ where, orderBy: [{ name: "asc" }, { id: "asc" }], skip: (safePage - 1) * take, take }),
      this.prisma.partner.count({ where: { isActive: true } }),
      this.prisma.partner.count({ where: { isActive: false } }),
      this.prisma.partner.count({ where }),
    ]);
    const total = q ? matched : status === "all" ? active + archived : status === "archived" ? archived : active;
    return { items, page: safePage, pageSize: take, total, ...(includeCounts ? { counts: { active, archived, all: active + archived } } : {}) };
  }

  async get(id: string) {
    const partner = await this.prisma.partner.findUnique({ where: { id } });
    if (!partner || !partner.isActive) throw new NotFoundException("Mitra tidak ditemukan");
    return partner;
  }

  async create(input: PartnerInput, actorId: string) {
    const data = {
      name: input.name?.trim() ?? "",
      address: input.address?.trim() ?? "",
      distanceKm: input.distanceKm ?? Number.NaN,
      minimumGrade: input.minimumGrade ?? Number.NaN,
      scoreDta: input.scoreDta ?? Number.NaN,
      scorePsi: input.scorePsi ?? Number.NaN,
      scoreSia: input.scoreSia ?? Number.NaN,
    };
    this.validateComplete(data);
    const duplicate = await this.prisma.partner.findFirst({ where: { name: data.name } });
    if (duplicate) throw new ConflictException("Nama mitra sudah terdaftar");
    const created = await this.prisma.partner.create({
      data: {
        ...data, category: input.category?.trim(), availability: input.availability ?? "PERLU_KONFIRMASI",
        verification: input.verification ?? "BELUM_ADA", sourceDescription: input.sourceDescription?.trim(),
        sourceCheckedAt: input.verification && input.verification !== "BELUM_ADA" ? new Date() : null,
      },
    });
    await this.invalidateClusters();
    await this.refreshClusters(actorId);
    await this.audit.record(actorId, "PARTNER_CREATED", "partner", created.id, { name: created.name });
    return created;
  }

  async update(id: string, input: PartnerInput, actorId: string) {
    const current = await this.get(id);
    const data = {
      name: (input.name ?? current.name).trim(),
      address: (input.address ?? current.address ?? "").trim(),
      distanceKm: input.distanceKm ?? Number(current.distanceKm),
      minimumGrade: input.minimumGrade ?? Number(current.minimumGrade),
      scoreDta: input.scoreDta ?? Number(current.scoreDta),
      scorePsi: input.scorePsi ?? Number(current.scorePsi),
      scoreSia: input.scoreSia ?? Number(current.scoreSia),
    };
    this.validateComplete(data);
    const duplicate = await this.prisma.partner.findFirst({ where: { name: data.name, id: { not: id } } });
    if (duplicate) throw new ConflictException("Nama mitra sudah digunakan");
    const updated = await this.prisma.partner.update({
      where: { id },
      data: {
        ...data, category: input.category, availability: input.availability, verification: input.verification,
        sourceDescription: input.sourceDescription?.trim(),
        sourceCheckedAt: input.verification ? (input.verification === "BELUM_ADA" ? null : new Date()) : undefined,
      },
    });
    await this.invalidateClusters();
    await this.refreshClusters(actorId);
    await this.audit.record(actorId, "PARTNER_UPDATED", "partner", updated.id, { name: updated.name });
    return updated;
  }

  async deactivate(id: string, actorId: string) {
    const partner = await this.get(id);
    const completeScoreCount = await this.prisma.partner.count({
      where: { isActive: true, scoreDta: { not: null }, scorePsi: { not: null }, scoreSia: { not: null } },
    });
    const partnerHasCompleteScores = partner.scoreDta !== null && partner.scorePsi !== null && partner.scoreSia !== null;
    if (partner.isActive && partnerHasCompleteScores && completeScoreCount <= 5) {
      throw new BadRequestException("Minimal lima mitra aktif dengan skor DTA, PSI, dan SIA lengkap harus dipertahankan untuk analisis K-Means");
    }
    const updated = await this.prisma.partner.update({ where: { id }, data: { isActive: false } });
    await this.invalidateClusters();
    await this.refreshClusters(actorId);
    await this.audit.record(actorId, "PARTNER_ARCHIVED", "partner", updated.id);
    return { id: updated.id, isActive: updated.isActive };
  }

  async restore(id: string, actorId: string) {
    const partner = await this.prisma.partner.findUnique({ where: { id } });
    if (!partner) throw new NotFoundException("Mitra tidak ditemukan");
    if (partner.isActive) throw new BadRequestException("Mitra sudah aktif");
    const changed = await this.prisma.partner.updateMany({ where: { id, isActive: false }, data: { isActive: true } });
    if (changed.count !== 1) throw new BadRequestException("Status mitra telah berubah; muat ulang daftar");
    await this.invalidateClusters();
    await this.refreshClusters(actorId);
    await this.audit.record(actorId, "PARTNER_RESTORED", "partner", id);
    return { id, isActive: true, availability: partner.availability };
  }

  private async invalidateClusters() {
    await this.prisma.clusterRun.updateMany({ where: { status: "SUCCESS" }, data: { status: "STALE" } });
  }

  private async refreshClusters(actorId: string) {
    const count = await this.prisma.partner.count({
      where: { isActive: true, scoreDta: { not: null }, scorePsi: { not: null }, scoreSia: { not: null } },
    });
    if (count < 5) return;
    try {
      await this.clustering.run(3, actorId);
    } catch {
      // Keep prior runs stale; the Admin can retry from the K-Means analysis page.
    }
  }
}
