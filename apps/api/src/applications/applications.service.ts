import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { ApplicationStatus, PartnerAvailability, UserRole } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import type { AuthPrincipal } from "../auth/auth.types";
import { NotificationsService } from "../notifications/notifications.service";
import { AuditService } from "../audit/audit.service";

const ACTIVE_STATUSES: ApplicationStatus[] = [
  ApplicationStatus.MENUNGGU_PEMERIKSAAN, ApplicationStatus.PERLU_PERBAIKAN,
  ApplicationStatus.LENGKAP, ApplicationStatus.DITERUSKAN, ApplicationStatus.DITERIMA,
];

@Injectable()
export class ApplicationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  async create(user: AuthPrincipal, partnerId: string) {
    if (user.role !== UserRole.MAHASISWA) throw new ForbiddenException();
    const created = await this.prisma.$transaction(async tx => {
      const activeUser = await tx.$queryRaw<{ id: string }[]>`SELECT id FROM users WHERE id = ${user.sub} AND is_active = 1 FOR UPDATE`;
      if (!activeUser.length) throw new ForbiddenException();
      await tx.$queryRaw`SELECT id FROM partners WHERE id = ${partnerId} FOR UPDATE`;
      const student = await tx.studentProfile.findUnique({ where: { userId: user.sub } });
      if (!student) throw new BadRequestException("Profil mahasiswa belum lengkap");
      const partner = await tx.partner.findUnique({ where: { id: partnerId } });
      if (!partner || !partner.isActive || partner.availability === PartnerAvailability.TIDAK_TERSEDIA) {
        throw new BadRequestException("Mitra tidak tersedia untuk pengajuan");
      }
      const active = await tx.application.findFirst({
        where: { studentId: user.sub, status: { in: ACTIVE_STATUSES } },
      });
      if (active) throw new BadRequestException("Masih terdapat pengajuan aktif yang sedang diproses");
      if (await tx.application.findFirst({where:{studentId:user.sub,partnerId,status:ApplicationStatus.DITOLAK}})) throw new BadRequestException("Mitra ini sudah menolak pengajuanmu. Pilih mitra lain.");
      return tx.application.create({
        data: { studentId: user.sub, partnerId, interestSnapshot: student.interest },
      });
    });
    const partner = await this.prisma.partner.findUnique({ where: { id: partnerId }, select: { name: true } });
    await this.notifications.notifyRole(UserRole.ADMIN, "Mahasiswa mengajukan magang ke " + (partner?.name ?? "mitra") + ". Berkas perlu diperiksa.", "applications");
    await this.audit.record(user.sub, "APPLICATION_CREATED", "application", created.id, { partnerId });
    return created;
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
        student: { select: { id: true, name: true, email: true, studentProfile: { select: { nim: true, interest: true, entryYear: true, transcriptPath: true } } } },
        dpm: { select: { id: true, name: true, isActive: true } },
        notes: { include: { author: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 10 },
      },
      orderBy: { createdAt: "desc" },
    });
  }

  async resubmit(user: AuthPrincipal, id: string) {
    const current = await this.prisma.application.findUnique({where:{id},include:{student:{select:{studentProfile:{select:{transcriptPath:true}}}}}});
    if (!current) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (current.studentId !== user.sub || user.role !== UserRole.MAHASISWA) throw new ForbiddenException();
    if (current.status !== ApplicationStatus.PERLU_PERBAIKAN || !current.proposalPath || !current.student.studentProfile?.transcriptPath) throw new BadRequestException("Kirim ulang hanya untuk berkas yang dikembalikan dan sudah memiliki transkrip serta proposal");
    const changed = await this.prisma.application.updateMany({where:{id,studentId:user.sub,status:ApplicationStatus.PERLU_PERBAIKAN,proposalPath:{not:null},student:{is:{studentProfile:{is:{transcriptPath:{not:null}}}}}},data:{status:ApplicationStatus.MENUNGGU_PEMERIKSAAN,partnerDecisionNote:null}});
    if (changed.count !== 1) throw new BadRequestException("Pengajuan berubah, muat ulang data");
    await this.notifications.notifyRole(UserRole.ADMIN,"Mahasiswa mengirim ulang berkas pengajuan untuk diperiksa.","applications");
    await this.audit.record(user.sub,"APPLICATION_RESUBMITTED","application",id);
    return this.prisma.application.findUniqueOrThrow({where:{id}});
  }

  async review(id: string, status: ApplicationStatus, actorId: string, note?: string) {
    const current = await this.prisma.application.findUnique({ where: { id }, include: { partner: true, student: { select: { studentProfile: { select: { transcriptPath: true } } } } } });
    if (!current) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (current.status !== ApplicationStatus.MENUNGGU_PEMERIKSAAN && current.status !== ApplicationStatus.PERLU_PERBAIKAN) {
      throw new BadRequestException("Status pengajuan tidak dapat diperiksa pada tahap ini");
    }
    if (status !== ApplicationStatus.PERLU_PERBAIKAN && status !== ApplicationStatus.LENGKAP) {
      throw new BadRequestException("Hasil pemeriksaan hanya dapat berupa PERLU_PERBAIKAN atau LENGKAP");
    }
    if (status === ApplicationStatus.LENGKAP && !current.proposalPath) {
      throw new BadRequestException("Proposal wajib diunggah sebelum berkas dinyatakan lengkap");
    }
    if (status === ApplicationStatus.LENGKAP && !current.student.studentProfile?.transcriptPath) {
      throw new BadRequestException("Transkrip wajib diunggah sebelum berkas dinyatakan lengkap");
    }
    const changed = await this.prisma.application.updateMany({
      where: { id, status: current.status, ...(status === ApplicationStatus.LENGKAP ? { proposalPath: { not: null }, student: { is: { studentProfile: { is: { transcriptPath: { not: null } } } } } } : {}) },
      data: { status, partnerDecisionNote: note?.trim() || null },
    });
    if (changed.count !== 1) throw new BadRequestException("Pengajuan telah berubah. Muat ulang data sebelum mencoba lagi");
    const updated = await this.prisma.application.findUniqueOrThrow({ where: { id } });
    await this.notifications.notifyUser(current.studentId,
      status === ApplicationStatus.LENGKAP
        ? "Berkas pengajuan ke " + current.partner.name + " dinyatakan lengkap."
        : "Berkas pengajuan ke " + current.partner.name + " perlu diperbaiki.",
      "applications");
    await this.audit.record(actorId, "APPLICATION_REVIEWED", "application", id, { status });
    return updated;
  }

  async forward(id: string, actorId: string) {
    const current = await this.prisma.application.findUnique({ where: { id }, include: { partner: true, student: { select: { studentProfile: { select: { transcriptPath: true } } } } } });
    if (!current) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (current.status !== ApplicationStatus.LENGKAP || !current.proposalPath || !current.student.studentProfile?.transcriptPath) {
      throw new BadRequestException("Pengajuan harus lengkap dan memiliki transkrip serta proposal sebelum diteruskan");
    }
    const changed = await this.prisma.application.updateMany({
      where: { id, status: ApplicationStatus.LENGKAP, proposalPath: { not: null }, student: { is: { studentProfile: { is: { transcriptPath: { not: null } } } } } },
      data: { status: ApplicationStatus.DITERUSKAN, forwardedAt: new Date() },
    });
    if (changed.count !== 1) throw new BadRequestException("Pengajuan telah berubah. Muat ulang data sebelum mencoba lagi");
    const updated = await this.prisma.application.findUniqueOrThrow({ where: { id } });
    await this.notifications.notifyUser(current.studentId, "Proposal telah diteruskan ke " + current.partner.name + ". Menunggu keputusan mitra.", "applications");
    await this.audit.record(actorId, "APPLICATION_FORWARDED", "application", id);
    return updated;
  }

  async partnerDecision(id: string, decision: "DITERIMA" | "DITOLAK", actorId: string, note?: string) {
    const current = await this.prisma.application.findUnique({ where: { id }, include: { partner: true, student: { select: { studentProfile: { select: { transcriptPath: true } } } } } });
    if (!current) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (current.status !== ApplicationStatus.DITERUSKAN) {
      throw new BadRequestException("Keputusan mitra hanya dapat dicatat setelah proposal diteruskan");
    }
    const updatedStatus = decision === "DITERIMA" ? ApplicationStatus.DITERIMA : ApplicationStatus.DITOLAK;
    const changed = await this.prisma.application.updateMany({
      where: { id, status: ApplicationStatus.DITERUSKAN },
      data: { status: updatedStatus, partnerDecisionAt: new Date(), partnerDecisionNote: note?.trim() || null },
    });
    if (changed.count !== 1) throw new BadRequestException("Keputusan mitra telah dicatat oleh proses lain");
    const updated = await this.prisma.application.findUniqueOrThrow({ where: { id } });
    await this.notifications.notifyUser(current.studentId,
      decision === "DITERIMA"
        ? "Selamat, kamu diterima di " + current.partner.name + ". Menunggu penetapan DPM."
        : current.partner.name + " menolak pengajuanmu. Kamu dapat mengajukan ke mitra lain.",
      "applications");
    await this.audit.record(actorId, "PARTNER_DECISION_RECORDED", "application", id, { decision });
    return updated;
  }

  async assignDpm(id: string, dpmUserId: string, actorId: string) {
    const current = await this.prisma.application.findUnique({ where: { id }, include: { student: true, partner: true } });
    if (!current) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (current.status !== ApplicationStatus.DITERIMA) {
      throw new BadRequestException("DPM hanya dapat ditetapkan setelah mahasiswa diterima mitra");
    }
    if (current.dpmUserId) {
      const previousDpm = await this.prisma.user.findUnique({ where: { id: current.dpmUserId }, select: { isActive: true, dpmProfile: { select: { isActive: true } } } });
      if (previousDpm?.isActive && previousDpm.dpmProfile?.isActive) throw new BadRequestException("DPM aktif sudah ditetapkan pada pengajuan ini");
    }
    const dpm = await this.prisma.user.findFirst({
      where: { id: dpmUserId, role: UserRole.DPM, isActive: true, dpmProfile: { isActive: true } },
    });
    if (!dpm) throw new BadRequestException("Akun DPM tidak aktif atau tidak ditemukan");
    const changed = await this.prisma.application.updateMany({
      where: { id, status: ApplicationStatus.DITERIMA, dpmUserId: current.dpmUserId },
      data: { dpmUserId },
    });
    if (changed.count !== 1) throw new BadRequestException("Penetapan DPM telah berubah. Muat ulang data sebelum mencoba lagi");
    const updated = await this.prisma.application.findUniqueOrThrow({ where: { id } });
    await this.notifications.notifyUser(current.studentId, "DPM kamu telah ditetapkan: " + dpm.name + ".", "applications");
    await this.notifications.notifyUser(dpm.id, current.student.name + " ditetapkan sebagai mahasiswa bimbinganmu di " + current.partner.name + ".", "applications");
    await this.audit.record(actorId, "DPM_ASSIGNED", "application", id, { dpmUserId });
    return updated;
  }

  async addGuidanceNote(user: AuthPrincipal, applicationId: string, note: string) {
    const application = await this.prisma.application.findUnique({ where: { id: applicationId } });
    if (!application) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (user.role !== UserRole.DPM || application.dpmUserId !== user.sub) throw new ForbiddenException();
    if (application.status !== ApplicationStatus.DITERIMA) throw new BadRequestException("Bimbingan belum dapat dicatat");
    const normalizedNote = note.trim();
    if (normalizedNote.length < 3) throw new BadRequestException("Catatan bimbingan minimal 3 karakter setelah spasi di awal dan akhir dihapus");
    const created = await this.prisma.guidanceNote.create({ data: { applicationId, authorId: user.sub, note: normalizedNote } });
    await this.notifications.notifyUser(application.studentId, "Catatan bimbingan baru dari DPM.", "guidance");
    await this.audit.record(user.sub, "GUIDANCE_NOTE_CREATED", "application", applicationId);
    return created;
  }
}
