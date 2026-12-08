import { UsersService } from "./users.service";
import type { PrismaService } from "../prisma/prisma.service";
import type { AuditService } from "../audit/audit.service";

describe("student spreadsheet import", () => {
  function service() {
    return new UsersService({} as PrismaService, {} as AuditService);
  }

  it("creates accounts from CSV and returns generated temporary passwords once", async () => {
    const users = service();
    const create = jest.spyOn(users, "createAccount").mockResolvedValue({
      id: "student-1", name: "Ayu", email: "12345678@spk.test", role: "MAHASISWA",
    } as any);
    const csv = [
      "nim,nama,angkatan,peminatan,email,password",
      "12345678,Ayu,2024,DTA,,",
    ].join("\n");
    const file = {
      originalname: "students.csv",
      size: Buffer.byteLength(csv),
      buffer: Buffer.from(csv),
    } as Express.Multer.File;

    const result = await users.importStudents(file, "admin-1");
    expect(result.created).toBe(1);
    expect(result.failed).toBe(0);
    expect(result.credentials).toHaveLength(1);
    expect(result.credentials[0].email).toBe("12345678@spk.test");
    expect(result.credentials[0].temporaryPassword).toHaveLength(24);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({
      nim: "12345678", interest: "DTA", entryYear: 2024, role: "MAHASISWA",
    }), "admin-1");
  });

  it("rejects duplicate NIM rows and invalid academic data", async () => {
    const users = service();
    jest.spyOn(users, "createAccount").mockResolvedValue({ id: "student-1" } as any);
    const csv = [
      "nim,nama,angkatan,peminatan,email,password",
      "12345678,Ayu,2024,DTA,,",
      "12345678,Budi,2024,PSI,,",
      "1234567,Cici,2019,INVALID,,",
    ].join("\n");
    const file = {
      originalname: "students.csv",
      size: Buffer.byteLength(csv),
      buffer: Buffer.from(csv),
    } as Express.Multer.File;

    const result = await users.importStudents(file, "admin-1");
    expect(result.created).toBe(1);
    expect(result.failed).toBe(2);
    expect(result.errors.join(" ")).toContain("NIM duplikat");
    expect(result.errors.join(" ")).toContain("peminatan harus DTA, PSI, atau SIA");
  });

  it("rejects unsupported file extensions", async () => {
    const users = service();
    const file = { originalname: "students.exe", size: 1, buffer: Buffer.from("x") } as Express.Multer.File;
    await expect(users.importStudents(file, "admin-1")).rejects.toThrow("Format berkas harus XLSX, XLS, atau CSV");
  });
});

describe("admin student list filters", () => {
  it("combines search, cohort and missing transcript before pagination", async () => {
    const prisma = { studentProfile: { findMany: jest.fn().mockResolvedValue([]), count: jest.fn().mockResolvedValue(7) }, $transaction: jest.fn((ops: any[]) => Promise.all(ops)) };
    const service = new UsersService(prisma as any, {} as any);
    const result = await service.listStudents(2, 2024, "  Ayu  ", "missing");
    const where = prisma.studentProfile.findMany.mock.calls[0][0].where;
    expect(where).toEqual({ user: { is: { isActive: true } }, entryYear: 2024, AND: [
      { OR: [{ nim: { contains: "Ayu" } }, { interest: { contains: "Ayu" } }, { user: { is: { name: { contains: "Ayu" } } } }, { user: { is: { email: { contains: "Ayu" } } } }] },
      { OR: [{ transcriptPath: null }, { transcriptPath: "" }] },
    ] });
    expect(prisma.studentProfile.findMany).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 20 }));
    expect(prisma.studentProfile.count).toHaveBeenCalledWith({ where });
    expect(result.total).toBe(7);
    await service.listStudents(1, undefined, "", "uploaded");
    expect(prisma.studentProfile.count).toHaveBeenLastCalledWith({ where: { user: { is: { isActive: true } }, AND: [{ transcriptPath: { not: null }, NOT: { transcriptPath: "" } }] } });
  });
});
