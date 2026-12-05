import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { resolve, join } from "node:path";
import { ApplicationStatus, UserRole } from "@prisma/client";
import type { AuthPrincipal } from "../auth/auth.types";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ProposalStorageService {
  constructor(private readonly prisma: PrismaService) {}

  private root(): string {
    return resolve(process.env.PRIVATE_UPLOAD_DIR ?? "./private-uploads");
  }

  async upload(user: AuthPrincipal, applicationId: string, file?: Express.Multer.File) {
    if (!file || file.size > 10 * 1024 * 1024 || file.mimetype !== "application/pdf" || file.buffer.length < 5 || file.buffer.subarray(0, 5).toString("ascii") !== "%PDF-") {
      throw new BadRequestException("Berkas harus berupa PDF yang valid");
    }
    const application = await this.prisma.application.findUnique({ where: { id: applicationId } });
    if (!application) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (user.role !== UserRole.MAHASISWA || application.studentId !== user.sub) throw new ForbiddenException();
    if (application.status !== ApplicationStatus.MENUNGGU_PEMERIKSAAN && application.status !== ApplicationStatus.PERLU_PERBAIKAN) {
      throw new BadRequestException("Proposal tidak dapat diubah pada tahap ini");
    }
    const key = "proposal-" + randomUUID() + ".pdf";
    const root = this.root();
    await mkdir(root, { recursive: true });
    await writeFile(join(root, key), file.buffer, { flag: "wx", mode: 0o600 });
    return this.prisma.application.update({ where: { id: applicationId }, data: { proposalPath: key } });
  }

  async download(user: AuthPrincipal, applicationId: string) {
    const application = await this.prisma.application.findUnique({ where: { id: applicationId } });
    if (!application || !application.proposalPath) throw new NotFoundException("Proposal tidak ditemukan");
    const permitted = user.role === UserRole.ADMIN ||
      (user.role === UserRole.MAHASISWA && application.studentId === user.sub) ||
      (user.role === UserRole.DPM && application.dpmUserId === user.sub);
    if (!permitted) throw new ForbiddenException();
    const key = application.proposalPath;
    if (!/^proposal-[a-f0-9-]+\.pdf$/.test(key)) throw new NotFoundException("Referensi dokumen tidak valid");
    return { stream: createReadStream(join(this.root(), key)), filename: "proposal-" + application.id + ".pdf" };
  }
}
