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
