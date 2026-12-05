import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { ApplicationStatus, UserRole } from "@prisma/client";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ProposalStorageService } from "./proposal-storage.service";

describe("ProposalStorageService upload validation", () => {
  const student = { sub: "student-1", email: "student@example.test", role: UserRole.MAHASISWA };
  const application = {
    id: "application-1",
    studentId: "student-1",
    dpmUserId: null,
    proposalPath: null,
    status: ApplicationStatus.MENUNGGU_PEMERIKSAAN,
  };
  let uploadRoot: string;
  let prisma: {
    application: {
      findUnique: jest.Mock;
      updateMany: jest.Mock;
    };
  };
  let service: ProposalStorageService;

  const pdfBuffer = Buffer.from("%PDF-1.7\nvalid test document");

  function pdfFile(overrides: Partial<Express.Multer.File> = {}): Express.Multer.File {
    return {
      fieldname: "file",
      originalname: "proposal.pdf",
      encoding: "7bit",
      mimetype: "application/pdf",
      size: pdfBuffer.length,
      buffer: pdfBuffer,
      destination: "",
      filename: "",
      path: "",
      stream: undefined as never,
      ...overrides,
    };
  }

  beforeEach(async () => {
    uploadRoot = await mkdtemp(join(tmpdir(), "spk-proposal-test-"));
    process.env.PRIVATE_UPLOAD_DIR = uploadRoot;
    prisma = {
      application: {
        findUnique: jest.fn().mockResolvedValue(application),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    service = new ProposalStorageService(prisma as any);
  });

  afterEach(async () => {
    delete process.env.PRIVATE_UPLOAD_DIR;
    await rm(uploadRoot, { recursive: true, force: true });
  });

  it("rejects files larger than 10 MB before accessing the application", async () => {
    const oversized = Buffer.alloc(10 * 1024 * 1024 + 1);
    await expect(service.upload(student as any, "application-1", pdfFile({
      size: oversized.length,
      buffer: oversized,
    }))).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.findUnique).not.toHaveBeenCalled();
  });

  it("rejects unsupported MIME types", async () => {
    await expect(service.upload(student as any, "application-1", pdfFile({
      mimetype: "text/plain",
    }))).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.findUnique).not.toHaveBeenCalled();
  });

  it("rejects a PDF MIME type with a non-PDF signature", async () => {
    await expect(service.upload(student as any, "application-1", pdfFile({
      buffer: Buffer.from("<html>not a PDF</html>"),
      size: 24,
    }))).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.findUnique).not.toHaveBeenCalled();
  });

  it("rejects an upload from a different student", async () => {
    await expect(service.upload(
      { ...student, sub: "student-2" } as any,
      "application-1",
      pdfFile(),
    )).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });

  it("rejects proposal replacement after the examination stage", async () => {
    prisma.application.findUnique.mockResolvedValue({
      ...application,
      status: ApplicationStatus.DITERUSKAN,
    });
    await expect(service.upload(student as any, "application-1", pdfFile()))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });

  it("stores a valid PDF under a generated private filename", async () => {
    prisma.application.findUnique
      .mockResolvedValueOnce(application)
      .mockResolvedValueOnce({ ...application, proposalPath: expect.any(String) });
    await service.upload(student as any, "application-1", pdfFile());
    expect(prisma.application.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: "application-1",
        studentId: "student-1",
        status: { in: [ApplicationStatus.MENUNGGU_PEMERIKSAAN, ApplicationStatus.PERLU_PERBAIKAN] },
      },
      data: { proposalPath: expect.stringMatching(/^proposal-[a-f0-9-]+\.pdf$/) },
    }));
    const key = prisma.application.updateMany.mock.calls[0][0].data.proposalPath;
    expect(await readFile(join(uploadRoot, key))).toEqual(pdfBuffer);
  });

  it("removes the newly written file if the conditional database update loses a race", async () => {
    prisma.application.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.upload(student as any, "application-1", pdfFile()))
      .rejects.toBeInstanceOf(BadRequestException);
    const { readdir } = await import("node:fs/promises");
    expect(await readdir(uploadRoot)).toEqual([]);
  });
});
