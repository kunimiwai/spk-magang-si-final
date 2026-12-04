import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { ApplicationStatus, PartnerAvailability, UserRole } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthPrincipal } from "../auth/auth.types";

const ACTIVE_STATUSES: ApplicationStatus[] = [
  ApplicationStatus.MENUNGGU_PEMERIKSAAN, ApplicationStatus.PERLU_PERBAIKAN,
  ApplicationStatus.LENGKAP, ApplicationStatus.DITERUSKAN,
];

@Injectable()
export class ApplicationsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(user: AuthPrincipal, partnerId: string) {
    if (user.role !== UserRole.MAHASISWA) throw new ForbiddenException();
    const student = await this.prisma.studentProfile.findUnique({ where: { userId: user.sub } });
    if (!student) throw new BadRequestException("Profil mahasiswa belum lengkap");
    const partner = await this.prisma.partner.findUnique({ where: { id: partnerId } });
    if (!partner || !partner.isActive || partner.availability === PartnerAvailability.TIDAK_TERSEDIA) {
      throw new BadRequestException("Mitra tidak tersedia untuk pengajuan");
    }
    const active = await this.prisma.application.findFirst({
      where: { studentId: user.sub, status: { in: ACTIVE_STATUSES } },
    });
    if (active) throw new BadRequestException("Masih terdapat pengajuan aktif yang sedang diproses");
    return this.prisma.application.create({
      data: { studentId: user.sub, partnerId, interestSnapshot: student.interest },
    });
  }

  async list(user: AuthPrincipal) {
    const where = user.role === UserRole.MAHASISWA
      ? { studentId: user.sub }
      : user.role === UserRole.DPM
        ? { dpmUserId: user.sub }
        : {};
    return this.prisma.application.findMany({
      where,
      include: {
        partner: { select: { id: true, name: true, address: true } },
        student: { select: { id: true, name: true, email: true } },
        dpm: { select: { id: true, name: true } },
        notes: { orderBy: { createdAt: "desc" }, take: 10 },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async review(id: string, status: ApplicationStatus, note?: string) {
    const current = await this.prisma.application.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (current.status !== ApplicationStatus.MENUNGGU_PEMERIKSAAN &&
        current.status !== ApplicationStatus.PERLU_PERBAIKAN) {
      throw new BadRequestException("Status pengajuan tidak dapat diperiksa pada tahap ini");
    }
    if (![ApplicationStatus.PERLU_PERBAIKAN, ApplicationStatus.LENGKAP].includes(status)) {
      throw new BadRequestException("Hasil pemeriksaan hanya dapat berupa PERLU_PERBAIKAN atau LENGKAP");
    }
    return this.prisma.application.update({
      where: { id },
      data: { status, partnerDecisionNote: note?.trim() || null },
    });
  }

  async forward(id: string) {
    const current = await this.prisma.application.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (current.status !== ApplicationStatus.LENGKAP || !current.proposalPath) {
      throw new BadRequestException("Pengajuan harus lengkap dan memiliki proposal sebelum diteruskan");
    }
    return this.prisma.application.update({
      where: { id }, data: { status: ApplicationStatus.DITERUSKAN, forwardedAt: new Date() },
    });
  }

  async partnerDecision(id: string, decision: "DITERIMA" | "DITOLAK", note?: string) {
    const current = await this.prisma.application.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (current.status !== ApplicationStatus.DITERUSKAN) {
      throw new BadRequestException("Keputusan mitra hanya dapat dicatat setelah proposal diteruskan");
    }
    return this.prisma.application.update({
      where: { id },
      data: {
        status: decision === "DITERIMA" ? ApplicationStatus.DITERIMA : ApplicationStatus.DITOLAK,
        partnerDecisionAt: new Date(), partnerDecisionNote: note?.trim() || null,
      },
    });
  }

  async assignDpm(id: string, dpmUserId: string) {
    const current = await this.prisma.application.findUnique({ where: { id } });
    if (!current) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (current.status !== ApplicationStatus.DITERIMA) {
      throw new BadRequestException("DPM hanya dapat ditetapkan setelah mahasiswa diterima mitra");
    }
    const dpm = await this.prisma.user.findFirst({
      where: { id: dpmUserId, role: UserRole.DPM, isActive: true, dpmProfile: { isActive: true } },
    });
    if (!dpm) throw new BadRequestException("Akun DPM tidak aktif atau tidak ditemukan");
    return this.prisma.application.update({ where: { id }, data: { dpmUserId } });
  }

  async addGuidanceNote(user: AuthPrincipal, applicationId: string, note: string) {
    const application = await this.prisma.application.findUnique({ where: { id: applicationId } });
    if (!application) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (user.role !== UserRole.DPM || application.dpmUserId !== user.sub) throw new ForbiddenException();
    if (application.status !== ApplicationStatus.DITERIMA) throw new BadRequestException("Bimbingan belum dapat dicatat");
    return this.prisma.guidanceNote.create({ data: { applicationId, authorId: user.sub, note: note.trim() } });
  }
}
