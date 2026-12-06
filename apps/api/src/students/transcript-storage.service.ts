import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { createReadStream } from "node:fs";
import { chmod, mkdir, unlink, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { extname, join, resolve } from "node:path";
import { ApplicationStatus, UserRole } from "@prisma/client";
import type { AuthPrincipal } from "../auth/auth.types";
import { PrismaService } from "../prisma/prisma.service";

const MIME_EXT: Record<string, string> = {
  "application/pdf": ".pdf",
  "image/jpeg": ".jpg",
  "image/png": ".png",
};

@Injectable()
export class TranscriptStorageService {
  constructor(private readonly prisma: PrismaService) {}

  private root() { return resolve(process.env.PRIVATE_UPLOAD_DIR ?? "./private-uploads"); }

  async upload(user: AuthPrincipal, file?: Express.Multer.File) {
    if (user.role !== UserRole.MAHASISWA) throw new ForbiddenException();
    if (!file || file.size > 5 * 1024 * 1024 || !MIME_EXT[file.mimetype]) throw new BadRequestException("Transkrip harus PDF, JPG, atau PNG, maksimal 5 MB");
    const bytes = file.buffer;
    const valid = file.mimetype === "application/pdf"
      ? bytes.subarray(0, 5).toString("ascii") === "%PDF-"
      : file.mimetype === "image/png"
        ? bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        : bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    if (!valid) throw new BadRequestException("Isi berkas tidak sesuai dengan tipe file");
    const profile = await this.prisma.studentProfile.findUnique({ where: { userId: user.sub } });
    if (!profile) throw new NotFoundException("Profil mahasiswa tidak ditemukan");
    const lockedStatuses = [ApplicationStatus.LENGKAP, ApplicationStatus.DITERUSKAN, ApplicationStatus.DITERIMA];
    if (await this.prisma.application.findFirst({where:{studentId:user.sub,status:{in:lockedStatuses}}})) throw new BadRequestException("Transkrip terkunci karena berkas sudah lengkap atau diteruskan");
    const key = "transcript-" + randomUUID() + MIME_EXT[file.mimetype];
    const root = this.root();
    await mkdir(root, { recursive: true, mode: 0o700 });
    await chmod(root, 0o700);
    await writeFile(join(root, key), bytes, { flag: "wx", mode: 0o600 });
    let committed = false;
    try {
      const updated = await this.prisma.studentProfile.updateMany({
        where: { userId: user.sub, transcriptPath: profile.transcriptPath, user: {is:{applications:{none:{status:{in:lockedStatuses}}}}} },
        data: { transcriptPath: key },
      });
      if (updated.count !== 1) throw new BadRequestException("Transkrip atau status pengajuan berubah; silakan muat ulang");
      committed = true;
      if (profile.transcriptPath && /^transcript-[a-f0-9-]+\.(pdf|jpg|png)$/.test(profile.transcriptPath)) {
        await unlink(join(root, profile.transcriptPath)).catch(() => undefined);
      }
      const pending = await this.prisma.application.findFirst({where:{studentId:user.sub,proposalPath:{not:null},status:ApplicationStatus.MENUNGGU_PEMERIKSAAN}});
      if (pending) {const admins=await this.prisma.user.findMany({where:{role:UserRole.ADMIN,isActive:true},select:{id:true}});if(admins.length)await this.prisma.notification.createMany({data:admins.map(a=>({userId:a.id,message:"Transkrip dan proposal telah diunggah. Berkas siap diperiksa.",target:"applications"}))});}
      return this.prisma.studentProfile.findUnique({
        where: { userId: user.sub },
        select: { id: true, nim: true, transcriptPath: true },
      });
    } catch (error) {
      if (!committed) await unlink(join(root, key)).catch(() => undefined);
      throw error;
    }
  }

  async download(user: AuthPrincipal, studentId?: string) {
    const profile = await this.prisma.studentProfile.findFirst({
      where: studentId ? { OR: [{ id: studentId }, { userId: studentId }, { nim: studentId }] } : { userId: user.sub },
    });
    if (!profile || !profile.transcriptPath) throw new NotFoundException("Transkrip belum tersedia");
    const permitted = user.role === UserRole.ADMIN ||
      (user.role === UserRole.MAHASISWA && profile.userId === user.sub);
    if (!permitted) throw new ForbiddenException();
    const key = profile.transcriptPath;
    if (!/^transcript-[a-f0-9-]+\.(pdf|jpg|png)$/.test(key)) throw new NotFoundException("Referensi dokumen tidak valid");
    const ext = extname(key);
    const type = ext === ".pdf" ? "application/pdf" : ext === ".png" ? "image/png" : "image/jpeg";
    return { stream: createReadStream(join(this.root(), key)), type, filename: "transkrip-" + profile.nim + ext };
  }
}
