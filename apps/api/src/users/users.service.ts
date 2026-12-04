import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString("hex");
    return "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex");
  }

  async createAccount(input: {
    name: string; email: string; password: string; role: UserRole;
    nim?: string; interest?: string; entryYear?: number; nidn?: string;
  }, actorId: string) {
    if (!input.name.trim()) throw new BadRequestException("Nama akun wajib diisi");
    const email = input.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException("Email sudah digunakan");
    if (input.role === UserRole.MAHASISWA && input.nim && await this.prisma.studentProfile.findUnique({ where: { nim: input.nim } })) {
      throw new ConflictException("NIM sudah terdaftar");
    }
    if (input.role === UserRole.DPM && input.nidn && await this.prisma.dpmProfile.findUnique({ where: { nidn: input.nidn } })) {
      throw new ConflictException("NIDN sudah terdaftar");
    }
    if (input.role === UserRole.MAHASISWA && (!input.nim || !["DTA", "PSI", "SIA"].includes(input.interest ?? "") || !input.entryYear)) {
      throw new BadRequestException("Profil mahasiswa memerlukan NIM, peminatan DTA/PSI/SIA, dan tahun masuk");
    }
    if (input.role === UserRole.DPM && !input.nidn) throw new BadRequestException("Profil DPM memerlukan NIDN");
    const created = await this.prisma.user.create({
      data: {
        name: input.name.trim(),
        email,
        passwordHash: this.hashPassword(input.password),
        role: input.role,
        studentProfile: input.role === UserRole.MAHASISWA ? {
          create: { nim: input.nim!, interest: input.interest!, entryYear: input.entryYear! },
        } : undefined,
        dpmProfile: input.role === UserRole.DPM ? { create: { nidn: input.nidn } } : undefined,
      },
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
    });
    await this.audit.record(actorId, "USER_CREATED", "user", created.id, { role: created.role });
    return created;
  }

  async updateAccount(id: string, input: { name?: string; email?: string; password?: string }, actorId: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Akun tidak ditemukan");
    if (input.name !== undefined && !input.name.trim()) throw new BadRequestException("Nama akun tidak boleh kosong");
    const email = input.email?.trim().toLowerCase();
    if (email && email !== existing.email) {
      const duplicate = await this.prisma.user.findUnique({ where: { email } });
      if (duplicate) throw new ConflictException("Email sudah digunakan");
    }
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        name: input.name?.trim(),
        email,
        passwordHash: input.password ? this.hashPassword(input.password) : undefined,
      },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
    await this.audit.record(actorId, "USER_UPDATED", "user", id, { changedName: Boolean(input.name), changedEmail: Boolean(email), changedPassword: Boolean(input.password) });
    return updated;
  }

  async listAccounts(page = 1) {
    const take = 50;
    const safePage = Math.max(1, page);
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true,
          studentProfile: { select: { nim: true, interest: true, entryYear: true } },
          dpmProfile: { select: { nidn: true, isActive: true } } },
        orderBy: [{ role: "asc" }, { name: "asc" }],
        skip: (safePage - 1) * take, take,
      }),
      this.prisma.user.count(),
    ]);
    return { items, page: safePage, pageSize: take, total };
  }

  async deactivateAccount(id: string, actorId: string) {
    if (id === actorId) throw new BadRequestException("Akun sendiri tidak dapat dinonaktifkan");
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException("Akun tidak ditemukan");
    if (user.role === UserRole.ADMIN) {
      const activeAdmins = await this.prisma.user.count({ where: { role: UserRole.ADMIN, isActive: true } });
      if (activeAdmins <= 1) throw new BadRequestException("Admin aktif terakhir tidak dapat dinonaktifkan");
    }
    const updated = await this.prisma.user.update({
      where: { id }, data: { isActive: false },
      select: { id: true, name: true, email: true, role: true, isActive: true },
    });
    await this.audit.record(actorId, "USER_DEACTIVATED", "user", id);
    return updated;
  }

  async listStudents(page = 1) {
    const take = 20;
    const safePage = Math.max(1, page);
    const skip = (safePage - 1) * take;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.studentProfile.findMany({
        include: { user: { select: { id: true, name: true, email: true, isActive: true } } },
        orderBy: { nim: "asc" }, skip, take,
      }),
      this.prisma.studentProfile.count(),
    ]);
    return { items, page: safePage, pageSize: take, total };
  }

  async getStudent(id: string) {
    const student = await this.prisma.studentProfile.findFirst({
      where: { OR: [{ id }, { nim: id }, { userId: id }] },
      include: { user: { select: { id: true, name: true, email: true, isActive: true } } },
    });
    if (!student) throw new NotFoundException("Mahasiswa tidak ditemukan");
    return student;
  }
}
