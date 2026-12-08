import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { Prisma, UserRole } from "@prisma/client";
import { randomBytes, scryptSync } from "node:crypto";
import xlsx from "node-xlsx";
import { calculateRelevantGrade } from "../students/student-subjects";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  private hashPassword(password: string): string {
    const salt = randomBytes(16).toString("hex");
    return "scrypt$" + salt + "$" + scryptSync(password, salt, 64).toString("hex");
  }

  async importStudents(file: Express.Multer.File | undefined, actorId: string) {
    if (!file) throw new BadRequestException("Pilih berkas Excel atau CSV terlebih dahulu");
    if (file.size > 5 * 1024 * 1024) throw new BadRequestException("Ukuran berkas maksimal 5 MB");
    const extension = file.originalname.toLowerCase().split(".").pop();
    if (!["xlsx", "xls", "csv"].includes(extension ?? "")) {
      throw new BadRequestException("Format berkas harus XLSX, XLS, atau CSV");
    }

    let rows: unknown[][];
    try {
      const sheets = xlsx.parse(file.buffer);
      rows = sheets[0]?.data ?? [];
    } catch {
      throw new BadRequestException("Berkas tidak dapat dibaca. Periksa format dan isi file");
    }
    if (rows.length < 2) throw new BadRequestException("File kosong atau hanya berisi judul kolom");
    if (rows.length > 501) throw new BadRequestException("Maksimal 500 baris data mahasiswa per impor");

    const normalizeHeader = (value: unknown) => String(value ?? "").trim().toLowerCase().replace(/[\s_]+/g, "");
    const headers = rows[0].map(normalizeHeader);
    const required = ["nim", "nama", "angkatan", "peminatan"];
    if (required.some(key => !headers.includes(key))) {
      throw new BadRequestException("Kolom wajib: nim, nama, angkatan, peminatan. Kolom email dan password bersifat opsional");
    }

    const credentials: { row: number; nim: string; email: string; temporaryPassword: string }[] = [];
    const errors: string[] = [];
    const seenNim = new Set<string>();
    const seenEmail = new Set<string>();
    let created = 0;

    for (let index = 1; index < rows.length; index++) {
      const cells = rows[index] ?? [];
      const values: Record<string, string> = {};
      headers.forEach((header, column) => {
        if (header) values[header] = String(cells[column] ?? "").trim();
      });
      if (Object.values(values).every(value => !value)) continue;

      const nim = (values.nim ?? "").replace(/\.0+$/, "");
      const name = values.nama ?? "";
      const entryText = (values.angkatan ?? "").replace(/\.0+$/, "");
      const interest = (values.peminatan ?? "").toUpperCase();
      const email = (values.email || (nim ? nim + "@spk.test" : "")).toLowerCase();
      const suppliedPassword = values.password || values.katasandi || "";
      const temporaryPassword = suppliedPassword ? "" : randomBytes(18).toString("base64url");
      const password = suppliedPassword || temporaryPassword;
      const problems: string[] = [];

      if (!/^\d{8,14}$/.test(nim)) problems.push("NIM harus 8 sampai 14 digit angka");
      if (!name) problems.push("nama kosong");
      if (!/^20\d{2}$/.test(entryText)) problems.push("angkatan harus empat digit, contoh 2024");
      if (!["DTA", "PSI", "SIA"].includes(interest)) problems.push("peminatan harus DTA, PSI, atau SIA");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) problems.push("format email tidak valid");
      if (password.length < 12) problems.push("kata sandi minimal 12 karakter");
      if (seenNim.has(nim)) problems.push("NIM duplikat dalam file");
      if (seenEmail.has(email)) problems.push("email duplikat dalam file");

      if (problems.length) {
        errors.push("Baris " + (index + 1) + ": " + problems.join(", "));
        continue;
      }

      try {
        await this.createAccount({
          name, email, password, role: UserRole.MAHASISWA, nim,
          interest, entryYear: Number(entryText),
        }, actorId);
        seenNim.add(nim);
        seenEmail.add(email);
        created++;
        if (temporaryPassword) credentials.push({ row: index + 1, nim, email, temporaryPassword });
      } catch (error) {
        const message = error instanceof Error ? error.message : "gagal membuat akun";
        errors.push("Baris " + (index + 1) + ": " + message);
      }
    }

    return { created, failed: errors.length, errors: errors.slice(0, 100), credentials };
  }

  async createAccount(input: {
    name: string; email: string; password: string; role: UserRole;
    nim?: string; interest?: string; entryYear?: number; nidn?: string;
  }, actorId: string) {
    if (!input.name.trim() || input.name.length > 150) throw new BadRequestException("Nama akun wajib diisi dan maksimal 150 karakter");
    if (input.password.length < 12 || input.password.length > 128) throw new BadRequestException("Kata sandi harus 12 sampai 128 karakter");
    const email = input.email.trim().toLowerCase();
    if (email.length > 190 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new BadRequestException("Format email tidak valid");
    if (await this.prisma.user.findUnique({ where: { email } })) throw new ConflictException("Email sudah digunakan");
    if (input.role === UserRole.MAHASISWA && input.nim && await this.prisma.studentProfile.findUnique({ where: { nim: input.nim } })) {
      throw new ConflictException("NIM sudah terdaftar");
    }
    if (input.role === UserRole.DPM && input.nidn && await this.prisma.dpmProfile.findUnique({ where: { nidn: input.nidn } })) {
      throw new ConflictException("NIDN sudah terdaftar");
    }
    if (input.role === UserRole.MAHASISWA && (!input.nim || !/^\d{8,14}$/.test(input.nim) || !["DTA", "PSI", "SIA"].includes(input.interest ?? "") || !Number.isInteger(input.entryYear) || (input.entryYear ?? 0) < 2000 || (input.entryYear ?? 0) > 2099)) {
      throw new BadRequestException("Profil mahasiswa memerlukan NIM 8-14 digit, peminatan DTA/PSI/SIA, dan angkatan 2000-2099");
    }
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

  async updateAccount(id: string, input: {
    name?: string; email?: string; password?: string; nim?: string; interest?: string; entryYear?: number;
  }, actorId: string) {
    const existing = await this.prisma.user.findUnique({ where: { id } });
    if (!existing) throw new NotFoundException("Akun tidak ditemukan");
    if (input.name !== undefined && !input.name.trim()) throw new BadRequestException("Nama akun tidak boleh kosong");
    if (input.password && (input.password.length < 12 || input.password.length > 128)) throw new BadRequestException("Kata sandi harus 12 sampai 128 karakter");
    const email = input.email?.trim().toLowerCase();
    if (email && (email.length > 190 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email))) throw new BadRequestException("Format email tidak valid");
    if (email && email !== existing.email) {
      const duplicate = await this.prisma.user.findUnique({ where: { email } });
      if (duplicate) throw new ConflictException("Email sudah digunakan");
    }

    let studentProfile: { id: string; nim: string; interest: string; entryYear: number } | null = null;
    if (existing.role === UserRole.MAHASISWA) {
      studentProfile = await this.prisma.studentProfile.findUnique({ where: { userId: id }, select: { id: true, nim: true, interest: true, entryYear: true } });
      if (!studentProfile) throw new NotFoundException("Profil mahasiswa tidak ditemukan");
      const nim = input.nim?.trim() ?? studentProfile.nim;
      const interest = input.interest ?? studentProfile.interest;
      const entryYear = input.entryYear ?? studentProfile.entryYear;
      if (!/^\d{8,14}$/.test(nim)) throw new BadRequestException("NIM harus 8 sampai 14 digit angka");
      if (!["DTA", "PSI", "SIA"].includes(interest)) throw new BadRequestException("Peminatan tidak valid");
      if (!Number.isInteger(entryYear) || entryYear < 2000 || entryYear > 2099) throw new BadRequestException("Angkatan harus empat digit, contoh 2024");
      const duplicateNim = await this.prisma.studentProfile.findFirst({ where: { nim, userId: { not: id } } });
      if (duplicateNim) throw new ConflictException("NIM sudah terdaftar");
    } else if (input.nim !== undefined || input.interest !== undefined || input.entryYear !== undefined) {
      throw new BadRequestException("Data akademik hanya dapat diubah pada akun mahasiswa");
    }

    const updated = await this.prisma.$transaction(async tx => {
      const user = await tx.user.update({
        where: { id },
        data: {
          name: input.name?.trim(),
          email,
          passwordHash: input.password ? this.hashPassword(input.password) : undefined,
        },
        select: { id: true, name: true, email: true, role: true, isActive: true },
      });
      if (studentProfile) {
        const interest = input.interest ?? studentProfile.interest;
        await tx.studentProfile.update({
          where: { userId: id },
          data: {
            nim: input.nim?.trim() ?? studentProfile.nim,
            interest,
            entryYear: input.entryYear ?? studentProfile.entryYear,
            relevantGrades: interest !== studentProfile.interest ? Prisma.DbNull : undefined,
          },
        });
      }
      return user;
    });
    await this.audit.record(actorId, "USER_UPDATED", "user", id, {
      changedName: Boolean(input.name), changedEmail: Boolean(email), changedPassword: Boolean(input.password),
      changedStudentProfile: Boolean(input.nim || input.interest || input.entryYear),
    });
    return updated;
  }

  async listDpms() { return this.prisma.user.findMany({where:{role:UserRole.DPM,isActive:true,dpmProfile:{is:{isActive:true}}},select:{id:true,name:true,email:true,isActive:true,role:true},orderBy:{name:"asc"}}); }

  async listAccounts(page = 1, search = "", role = "") {
    const take = 50;
    const safePage = Math.max(1, page);
    const q=search.trim().slice(0,190);
    const where: Prisma.UserWhereInput = {...(Object.values(UserRole).includes(role as UserRole)?{role:role as UserRole}:{}),...(q?{OR:[{name:{contains:q}},{email:{contains:q}},{studentProfile:{is:{nim:{contains:q}}}},{dpmProfile:{is:{nidn:{contains:q}}}}]}:{})};
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true,
          studentProfile: { select: { nim: true, interest: true, entryYear: true } },
          dpmProfile: { select: { nidn: true, isActive: true } } },
        orderBy: [{ role: "asc" }, { name: "asc" }],
        skip: (safePage - 1) * take, take,
      }),
      this.prisma.user.count({where}),
    ]);
    const roles=await this.prisma.user.groupBy({by:["role"],_count:{_all:true}});
    return { items, page: safePage, pageSize: take, total, byRole:roles.map(r=>({role:r.role,count:r._count._all})) };
  }

  async deactivateAccount(id: string, actorId: string) {
    if (id === actorId) throw new BadRequestException("Akun sendiri tidak dapat dinonaktifkan");
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException("Akun tidak ditemukan");
    if (user.role === UserRole.DPM) {
      const assigned = await this.prisma.application.count({ where: { dpmUserId: id } });
      if (assigned > 0) throw new BadRequestException("DPM masih memiliki mahasiswa bimbingan; alihkan penugasan sebelum menonaktifkan akun");
    }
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

  async studentSummary() {
    const profiles = await this.prisma.studentProfile.findMany({
      where: { user: { is: { isActive: true } } },
      select: { interest: true, entryYear: true, relevantGrades:true },
    });
    const counts = new Map<string, number>();
    for (const profile of profiles) counts.set(profile.interest, (counts.get(profile.interest) ?? 0) + 1);
    const years = [...new Set(profiles.map(p=>p.entryYear))].sort((a,b)=>a-b);
    return {
      total: profiles.length,
      byInterest: [...counts.entries()].map(([interest, count]) => ({ interest, count })),
      byYear: years.map(year=>{const rows=profiles.filter(p=>p.entryYear===year);return {year,total:rows.length,graded:rows.filter(p=>p.relevantGrades&&typeof p.relevantGrades==="object"&&!Array.isArray(p.relevantGrades)&&Object.keys(p.relevantGrades).length>0).length,byInterest:["DTA","PSI","SIA"].map(interest=>({interest,count:rows.filter(p=>p.interest===interest).length}))};}),
    };
  }

  async listStudents(page = 1, year?: number, search = "", transcript: "all" | "uploaded" | "missing" = "all") {
    const take = 20;
    const safePage = Math.max(1, page);
    const skip = (safePage - 1) * take;
    const q = search.trim().slice(0, 190);
    const filters: Prisma.StudentProfileWhereInput[] = q ? q.split(/\s+/).map(term => ({ OR: [
      { nim: { contains: term } }, { interest: { contains: term } },
      { user: { is: { name: { contains: term } } } },
      { user: { is: { email: { contains: term } } } },
    ] })) : [];
    if (transcript === "uploaded") filters.push({ transcriptPath: { not: null }, NOT: { transcriptPath: "" } });
    if (transcript === "missing") filters.push({ OR: [{ transcriptPath: null }, { transcriptPath: "" }] });
    const where: Prisma.StudentProfileWhereInput = {
      user: { is: { isActive: true } }, ...(year ? { entryYear: year } : {}),
      ...(filters.length ? { AND: filters } : {}),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.studentProfile.findMany({
        where,
        include: { user: { select: { id: true, name: true, email: true, isActive: true } } },
        orderBy: { nim: "asc" }, skip, take,
      }),
      this.prisma.studentProfile.count({where}),
    ]);
    const enriched = items.map(profile => ({
      ...profile,
      relevantGrade: profile.relevantGrades
        ? calculateRelevantGrade(profile.relevantGrades as Record<string, number>)
        : null,
    }));
    return { items: enriched, page: safePage, pageSize: take, total };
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
