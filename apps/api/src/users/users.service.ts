import { ConflictException, Injectable, BadRequestException } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString("hex");
    return "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex");
  }

  async createAccount(input: {
    name: string; email: string; password: string; role: UserRole;
    nim?: string; interest?: string; entryYear?: number; nidn?: string;
  }) {
    const email = input.email.trim().toLowerCase();
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException("Email sudah digunakan");
    if (input.role === UserRole.MAHASISWA && (!input.nim || !["DTA", "PSI", "SIA"].includes(input.interest ?? "") || !input.entryYear)) {
      throw new BadRequestException("Profil mahasiswa memerlukan NIM, peminatan DTA/PSI/SIA, dan tahun masuk");
    }
    if (input.role === UserRole.DPM && !input.nidn) {
      throw new BadRequestException("Profil DPM memerlukan NIDN");
    }
    return this.prisma.user.create({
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
  }

  async listStudents(page = 1) {
    const take = 20;
    const skip = (Math.max(1, page) - 1) * take;
    const [items, total] = await this.prisma.$transaction([
      this.prisma.studentProfile.findMany({
        include: { user: { select: { id: true, name: true, email: true, isActive: true } } },
        orderBy: { nim: "asc" }, skip, take,
      }),
      this.prisma.studentProfile.count(),
    ]);
    return { items, page: Math.max(1, page), pageSize: take, total };
  }

  async getStudent(id: string) {
    const student = await this.prisma.studentProfile.findFirst({
      where: { OR: [{ id }, { nim: id }, { userId: id }] },
      include: { user: { select: { id: true, name: true, email: true, isActive: true } } },
    });
    if (!student) throw new BadRequestException("Mahasiswa tidak ditemukan");
    return student;
  }
}
