import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";

type PartnerInput = {
  name?: string; category?: string; address?: string; distanceKm?: number;
  minimumGrade?: number; availability?: "TERSEDIA" | "TIDAK_TERSEDIA" | "PERLU_KONFIRMASI";
  verification?: "RESMI" | "SEKUNDER" | "BELUM_ADA";
  sourceDescription?: string; scoreDta?: number; scorePsi?: number; scoreSia?: number;
};

@Injectable()
export class PartnersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async list(page = 1) {
    const take = 50;
    const safePage = Math.max(1, page);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.partner.findMany({ where: { isActive: true }, orderBy: { name: "asc" }, skip: (safePage - 1) * take, take }),
      this.prisma.partner.count({ where: { isActive: true } }),
    ]);
    return { items, page: safePage, pageSize: take, total };
  }

  async get(id: string) {
    const partner = await this.prisma.partner.findUnique({ where: { id } });
    if (!partner || !partner.isActive) throw new NotFoundException("Mitra tidak ditemukan");
    return partner;
  }

  async create(input: PartnerInput, actorId: string) {
    if (!input.name?.trim()) throw new BadRequestException("Nama mitra wajib diisi");
    const created = await this.prisma.partner.create({
      data: {
        name: input.name.trim(), category: input.category, address: input.address,
        distanceKm: input.distanceKm, minimumGrade: input.minimumGrade,
        availability: input.availability ?? "PERLU_KONFIRMASI",
        verification: input.verification ?? "BELUM_ADA",
        sourceDescription: input.sourceDescription,
        sourceCheckedAt: input.verification && input.verification !== "BELUM_ADA" ? new Date() : null,
        scoreDta: input.scoreDta, scorePsi: input.scorePsi, scoreSia: input.scoreSia,
      },
    });
    await this.invalidateClusters();
    await this.audit.record(actorId, "PARTNER_CREATED", "partner", created.id, { name: created.name });
    return created;
  }

  async update(id: string, input: PartnerInput, actorId: string) {
    await this.get(id);
    if (input.name !== undefined && !input.name.trim()) throw new BadRequestException("Nama mitra tidak boleh kosong");
    const updated = await this.prisma.partner.update({
      where: { id },
      data: {
        name: input.name?.trim(), category: input.category, address: input.address,
        distanceKm: input.distanceKm, minimumGrade: input.minimumGrade,
        availability: input.availability, verification: input.verification,
        sourceDescription: input.sourceDescription,
        sourceCheckedAt: input.verification ? (input.verification === "BELUM_ADA" ? null : new Date()) : undefined,
        scoreDta: input.scoreDta, scorePsi: input.scorePsi, scoreSia: input.scoreSia,
      },
    });
    await this.invalidateClusters();
    await this.audit.record(actorId, "PARTNER_UPDATED", "partner", updated.id, { name: updated.name });
    return updated;
  }

  async deactivate(id: string, actorId: string) {
    await this.get(id);
    const updated = await this.prisma.partner.update({ where: { id }, data: { isActive: false } });
    await this.invalidateClusters();
    await this.audit.record(actorId, "PARTNER_ARCHIVED", "partner", updated.id);
    return { id: updated.id, isActive: updated.isActive };
  }

  private async invalidateClusters() {
    await this.prisma.clusterRun.updateMany({ where: { status: "SUCCESS" }, data: { status: "STALE" } });
  }
}
