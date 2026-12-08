import { BadRequestException, ForbiddenException, NotFoundException } from "@nestjs/common";
import { UserRole } from "@prisma/client";
import { PartnersController } from "./partners.controller";
import { PartnersService } from "./partners.service";

describe("Partner archive management", () => {
  function setup() {
    const prisma = {
      partner: {
        findMany: jest.fn().mockResolvedValue([{id:"archived",isActive:false}]),
        count: jest.fn().mockImplementation(({where}:any)=>Promise.resolve(where.isActive?30:1)),
        findUnique: jest.fn().mockResolvedValue({id:"archived",isActive:false,availability:"PERLU_KONFIRMASI"}),
        updateMany: jest.fn().mockResolvedValue({count:1}),
      },
      clusterRun: {updateMany:jest.fn().mockResolvedValue({count:1})},
      $transaction: jest.fn().mockImplementation((ops:any[])=>Promise.all(ops)),
    };
    const audit={record:jest.fn().mockResolvedValue(undefined)};
    const clustering={run:jest.fn().mockResolvedValue(undefined)};
    const service=new PartnersService(prisma as any,audit as any,clustering as any);
    return {service,prisma,audit,clustering};
  }
  it("filters archived records and returns database-wide counts",async()=>{
    const {service,prisma}=setup();
    const result=await service.list(2,"archived",true);
    expect(prisma.partner.findMany).toHaveBeenCalledWith(expect.objectContaining({where:{isActive:false},skip:50,take:50}));
    expect(result.total).toBe(1);
    expect(result.counts).toEqual({active:30,archived:1,all:31});
  });
  it("shows all records only when requested and preserves the active default",async()=>{
    const {service,prisma}=setup();
    const all=await service.list(1,"all",true);
    expect(prisma.partner.findMany).toHaveBeenLastCalledWith(expect.objectContaining({where:{}}));
    expect(all.total).toBe(31);
    const active=await service.list();
    expect(prisma.partner.findMany).toHaveBeenLastCalledWith(expect.objectContaining({where:{isActive:true}}));
    expect(active.total).toBe(30);
    expect(active.counts).toBeUndefined();
  });
  it("searches all matching records before pagination, keeping global archive counts", async () => {
    const {service,prisma}=setup();
    prisma.partner.count.mockResolvedValueOnce(30).mockResolvedValueOnce(1).mockResolvedValueOnce(4);
    const result=await service.list(2,"active",true,"  Bank ");
    const where={isActive:true,AND:[{OR:[{name:{contains:"Bank"}},{category:{contains:"Bank"}},{address:{contains:"Bank"}}]}]};
    expect(prisma.partner.findMany).toHaveBeenCalledWith(expect.objectContaining({where,skip:50,take:50}));
    expect(prisma.partner.count).toHaveBeenLastCalledWith({where});
    expect(result.total).toBe(4);
    expect(result.counts).toEqual({active:30,archived:1,all:31});
  });
  it("restores the same partner ID, leaves availability unchanged and refreshes clusters",async()=>{
    const {service,prisma,clustering,audit}=setup();
    await expect(service.restore("archived","admin")).resolves.toEqual({id:"archived",isActive:true,availability:"PERLU_KONFIRMASI"});
    expect(prisma.partner.updateMany).toHaveBeenCalledWith({where:{id:"archived",isActive:false},data:{isActive:true}});
    expect(prisma.clusterRun.updateMany).toHaveBeenCalledWith({where:{status:"SUCCESS"},data:{status:"STALE"}});
    expect(clustering.run).toHaveBeenCalledWith(3,"admin");
    expect(audit.record).toHaveBeenCalledWith("admin","PARTNER_RESTORED","partner","archived");
  });
  it("rejects unknown partners, active partners and conflicting restore requests",async()=>{
    const {service,prisma}=setup();
    prisma.partner.findUnique.mockResolvedValueOnce(null as any);
    await expect(service.restore("missing","admin")).rejects.toBeInstanceOf(NotFoundException);
    prisma.partner.findUnique.mockResolvedValueOnce({id:"active",isActive:true,availability:"TERSEDIA"});
    await expect(service.restore("active","admin")).rejects.toBeInstanceOf(BadRequestException);
    prisma.partner.updateMany.mockResolvedValueOnce({count:0});
    await expect(service.restore("archived","admin")).rejects.toBeInstanceOf(BadRequestException);
  });
  it("does not expose the archive list to students or DPM",()=>{
    const {service}=setup();
    const controller=new PartnersController(service);
    for(const role of [UserRole.MAHASISWA,UserRole.DPM]){
      expect(()=>controller.list({user:{role}} as any,1,"archived")).toThrow(ForbiddenException);
      expect(()=>controller.list({user:{role}} as any,1,"all")).toThrow(ForbiddenException);
    }
  });
});
