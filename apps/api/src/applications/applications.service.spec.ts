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


describe("ApplicationsService document requirements", () => {
  it("rejects declaring a proposal complete without a transcript", async () => {
    const prisma = { application: { findUnique: jest.fn().mockResolvedValue({ status: ApplicationStatus.MENUNGGU_PEMERIKSAAN, proposalPath: "proposal.pdf", student: { studentProfile: { transcriptPath: null } } }), updateMany: jest.fn() } };
    const service = new ApplicationsService(prisma as any, {} as any, {} as any);
    await expect(service.review("app", ApplicationStatus.LENGKAP, "admin")).rejects.toThrow("Transkrip wajib");
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });
  it("rejects forwarding without a transcript even for a previously complete application", async () => {
    const prisma = { application: { findUnique: jest.fn().mockResolvedValue({ status: ApplicationStatus.LENGKAP, proposalPath: "proposal.pdf", student: { studentProfile: { transcriptPath: null } } }), updateMany: jest.fn() } };
    const service = new ApplicationsService(prisma as any, {} as any, {} as any);
    await expect(service.forward("app", "admin")).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });
});


describe("Resubmission rules",()=>{
  it("requires the student to resubmit returned documents before admin review",async()=>{
    const prisma={application:{findUnique:jest.fn().mockResolvedValue({status:ApplicationStatus.PERLU_PERBAIKAN,proposalPath:"proposal.pdf",student:{studentProfile:{transcriptPath:"transcript.pdf"}}}),updateMany:jest.fn()}};
    const service=new ApplicationsService(prisma as any,{} as any,{} as any);
    await expect(service.review("app",ApplicationStatus.LENGKAP,"admin")).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });
  it("rejects resubmission without both documents",async()=>{
    const prisma={application:{findUnique:jest.fn().mockResolvedValue({studentId:"student",status:ApplicationStatus.PERLU_PERBAIKAN,proposalPath:null,student:{studentProfile:{transcriptPath:"transcript.pdf"}}}),updateMany:jest.fn()}};
    const service=new ApplicationsService(prisma as any,{} as any,{} as any);
    await expect(service.resubmit({sub:"student",email:"student@example.test",role:UserRole.MAHASISWA},"app")).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.application.updateMany).not.toHaveBeenCalled();
  });
});
