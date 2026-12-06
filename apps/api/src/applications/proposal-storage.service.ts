import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { createReadStream } from "node:fs";
import { chmod, mkdir, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { resolve, join } from "node:path";
import { ApplicationStatus, UserRole } from "@prisma/client";
import type { AuthPrincipal } from "../auth/auth.types";
import { PrismaService } from "../prisma/prisma.service";

const DOCUMENT_TYPES: Record<string, { extension: string; signature: (bytes: Buffer) => boolean }> = {
  "application/pdf": {
    extension: ".pdf",
    signature: bytes => bytes.length >= 5 && bytes.subarray(0, 5).toString("ascii") === "%PDF-",
  },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": {
    extension: ".docx",
    signature: bytes => bytes.length >= 4 && bytes.subarray(0, 4).equals(Buffer.from([0x50, 0x4b, 0x03, 0x04])),
  },
};

@Injectable()
export class ProposalStorageService {
  constructor(private readonly prisma: PrismaService) {}

  private root(): string {
    return resolve(process.env.PRIVATE_UPLOAD_DIR ?? "./private-uploads");
  }

  async upload(user: AuthPrincipal, applicationId: string, file?: Express.Multer.File) {
    const type = file ? DOCUMENT_TYPES[file.mimetype] : undefined;
    if (!file || file.size > 10 * 1024 * 1024 || !type || !type.signature(file.buffer)) {
      throw new BadRequestException("Proposal harus berupa PDF atau DOCX valid, maksimal 10 MB");
    }
    const application = await this.prisma.application.findUnique({ where: { id: applicationId } });
    if (!application) throw new NotFoundException("Pengajuan tidak ditemukan");
    if (user.role !== UserRole.MAHASISWA || application.studentId !== user.sub) throw new ForbiddenException();
    if (application.status !== ApplicationStatus.MENUNGGU_PEMERIKSAAN && application.status !== ApplicationStatus.PERLU_PERBAIKAN) {
      throw new BadRequestException("Proposal tidak dapat diubah pada tahap ini");
    }
    const key = "proposal-" + randomUUID() + type.extension;
    const root = this.root();
    await mkdir(root, { recursive: true, mode: 0o700 });
    await chmod(root, 0o700);
    await writeFile(join(root, key), file.buffer, { flag: "wx", mode: 0o600 });
    let committed = false;
    try {
      const updated = await this.prisma.application.updateMany({
        where: {
          id: applicationId,
          studentId: user.sub,
          proposalPath: application.proposalPath,
          status: { in: [ApplicationStatus.MENUNGGU_PEMERIKSAAN, ApplicationStatus.PERLU_PERBAIKAN] },
        },
        data: { proposalPath: key },
      });
      if (updated.count !== 1) throw new BadRequestException("Status pengajuan berubah; proposal tidak dapat diperbarui");
      committed = true;
      if (application.proposalPath && /^proposal-[a-f0-9-]+\.(pdf|docx)$/.test(application.proposalPath)) {
        await unlink(join(root, application.proposalPath)).catch(() => undefined);
      }
      const profile=await this.prisma.studentProfile.findUnique({where:{userId:user.sub}});
      const admins=await this.prisma.user.findMany({where:{role:UserRole.ADMIN,isActive:true},select:{id:true}});
      if(admins.length)await this.prisma.notification.createMany({data:admins.map(a=>({userId:a.id,message:profile?.transcriptPath?"Transkrip dan proposal telah diunggah. "+(application.status===ApplicationStatus.PERLU_PERBAIKAN?"Menunggu kirim ulang.":"Berkas siap diperiksa."):"Proposal baru diunggah. Transkrip belum tersedia.",target:"applications"}))});
      return this.prisma.application.findUnique({ where: { id: applicationId } });
    } catch (error) {
      if (!committed) await unlink(join(root, key)).catch(() => undefined);
      throw error;
    }
  }

  async download(user: AuthPrincipal, applicationId: string) {
    const application = await this.prisma.application.findUnique({ where: { id: applicationId } });
    if (!application || !application.proposalPath) throw new NotFoundException("Proposal tidak ditemukan");
    const permitted = user.role === UserRole.ADMIN ||
      (user.role === UserRole.MAHASISWA && application.studentId === user.sub) ||
      (user.role === UserRole.DPM && application.dpmUserId === user.sub);
    if (!permitted) throw new ForbiddenException();
    const key = application.proposalPath;
    if (!/^proposal-[a-f0-9-]+\.(pdf|docx)$/.test(key)) throw new NotFoundException("Referensi dokumen tidak valid");
    const extension = key.endsWith(".docx") ? ".docx" : ".pdf";
    const type = extension === ".pdf"
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    return { stream: createReadStream(join(this.root(), key)), type, filename: "proposal-" + application.id + extension };
  }
}
