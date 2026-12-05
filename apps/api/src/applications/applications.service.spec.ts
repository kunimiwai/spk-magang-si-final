import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { ApplicationStatus, UserRole } from "@prisma/client";
import { ApplicationsService } from "./applications.service";

describe("ApplicationsService guidance notes", () => {
  const application = {
    id: "application-1",
    studentId: "student-1",
    dpmUserId: "dpm-1",
    status: ApplicationStatus.DITERIMA,
  };

  function setup() {
    const prisma = {
      application: { findUnique: jest.fn().mockResolvedValue(application) },
      guidanceNote: { create: jest.fn().mockResolvedValue({ id: "note-1", note: "Catatan valid" }) },
    };
    const notifications = { notifyUser: jest.fn().mockResolvedValue(undefined) };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new ApplicationsService(prisma as any, notifications as any, audit as any);
    return { service, prisma, notifications, audit };
  }

  it("trims and stores a valid note for the assigned DPM", async () => {
    const { service, prisma, notifications, audit } = setup();
    await service.addGuidanceNote(
      { sub: "dpm-1", email: "dpm@example.test", role: UserRole.DPM },
      "application-1",
      "  Catatan valid  ",
    );
    expect(prisma.guidanceNote.create).toHaveBeenCalledWith({
      data: { applicationId: "application-1", authorId: "dpm-1", note: "Catatan valid" },
    });
    expect(notifications.notifyUser).toHaveBeenCalledWith("student-1", expect.any(String), "guidance");
    expect(audit.record).toHaveBeenCalled();
  });

  it("rejects whitespace-only or too-short notes after trimming", async () => {
    const { service, prisma } = setup();
    await expect(service.addGuidanceNote(
      { sub: "dpm-1", email: "dpm@example.test", role: UserRole.DPM },
      "application-1",
      "   a   ",
    )).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.guidanceNote.create).not.toHaveBeenCalled();
  });

  it("does not allow a different DPM to write a note", async () => {
    const { service, prisma } = setup();
    await expect(service.addGuidanceNote(
      { sub: "dpm-2", email: "other@example.test", role: UserRole.DPM },
      "application-1",
      "Catatan valid",
    )).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.guidanceNote.create).not.toHaveBeenCalled();
  });

  it("does not allow notes before the partner accepts the application", async () => {
    const { service, prisma } = setup();
    prisma.application.findUnique.mockResolvedValue({ ...application, status: ApplicationStatus.DITERUSKAN });
    await expect(service.addGuidanceNote(
      { sub: "dpm-1", email: "dpm@example.test", role: UserRole.DPM },
      "application-1",
      "Catatan valid",
    )).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.guidanceNote.create).not.toHaveBeenCalled();
  });
});

describe("ApplicationsService application workflow transitions", () => {
  const base: {
    id: string;
    studentId: string;
    dpmUserId: string | null;
    proposalPath: string | null;
    status: ApplicationStatus;
    partner: { name: string };
    student: { name: string };
  } = {
    id: "application-2",
    studentId: "student-2",
    dpmUserId: null,
    proposalPath: "proposal-12345678-1234-1234-1234-123456789abc.pdf",
    status: ApplicationStatus.MENUNGGU_PEMERIKSAAN,
    partner: { name: "Mitra Uji" },
    student: { name: "Mahasiswa Uji" },
  };

  function setup(current = base) {
    const prisma = {
      application: {
        findUnique: jest.fn().mockResolvedValue(current),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: jest.fn().mockResolvedValue({ ...current, status: ApplicationStatus.DITERUSKAN }),
      },
      user: { findUnique: jest.fn(), findFirst: jest.fn() },
    };
    const notifications = { notifyUser: jest.fn().mockResolvedValue(undefined) };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    const service = new ApplicationsService(prisma as any, notifications as any, audit as any);
    return { service, prisma, notifications, audit };
  }

  it("rejects review after the application has left the examination stage", async () => {
    const { service, prisma, notifications } = setup({ ...base, status: ApplicationStatus.DITERIMA });
    await expect(service.review("application-2", ApplicationStatus.LENGKAP, "admin-1"))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
    expect(notifications.notifyUser).not.toHaveBeenCalled();
  });

  it("does not mark an application complete when its proposal is missing", async () => {
    const { service, prisma } = setup({ ...base, proposalPath: null });
    await expect(service.review("application-2", ApplicationStatus.LENGKAP, "admin-1"))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });

  it("rejects review outcomes outside the two examination results", async () => {
    const { service, prisma } = setup();
    await expect(service.review("application-2", ApplicationStatus.DITOLAK, "admin-1"))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });

  it("does not forward an application that is not complete", async () => {
    const { service, prisma } = setup({ ...base, status: ApplicationStatus.PERLU_PERBAIKAN });
    await expect(service.forward("application-2", "admin-1"))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });

  it("does not record a partner decision before forwarding", async () => {
    const { service, prisma } = setup({ ...base, status: ApplicationStatus.LENGKAP });
    await expect(service.partnerDecision("application-2", "DITERIMA", "admin-1"))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });

  it("uses a conditional update when forwarding a complete application", async () => {
    const current = { ...base, status: ApplicationStatus.LENGKAP };
    const { service, prisma, notifications, audit } = setup(current);
    await service.forward("application-2", "admin-1");
    expect(prisma.application.updateMany).toHaveBeenCalledWith({
      where: { id: "application-2", status: ApplicationStatus.LENGKAP, proposalPath: { not: null } },
      data: { status: ApplicationStatus.DITERUSKAN, forwardedAt: expect.any(Date) },
    });
    expect(notifications.notifyUser).toHaveBeenCalledWith("student-2", expect.any(String), "applications");
    expect(audit.record).toHaveBeenCalledWith("admin-1", "APPLICATION_FORWARDED", "application", "application-2");
  });

  it("does not notify or audit when a concurrent transition wins first", async () => {
    const current = { ...base, status: ApplicationStatus.LENGKAP };
    const { service, prisma, notifications, audit } = setup(current);
    prisma.application.updateMany.mockResolvedValue({ count: 0 });
    await expect(service.forward("application-2", "admin-1"))
      .rejects.toBeInstanceOf(BadRequestException);
    expect(notifications.notifyUser).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });
});

