import { BadRequestException } from "@nestjs/common";
import { CriteriaService } from "./criteria.service";

describe("CriteriaService weight versions", () => {
  function setup() {
    const criteria = [
      { id: "c-bidang", code: "bidang" },
      { id: "c-nilai", code: "nilai" },
      { id: "c-jarak", code: "jarak" },
    ];
    const prisma = {
      criterion: { findMany: jest.fn().mockResolvedValue(criteria) },
      weightVersion: {
        findFirst: jest.fn().mockResolvedValue({ version: 1 }),
        create: jest.fn().mockResolvedValue({ id: "weights-2", version: 2, weights: [] }),
      },
    };
    const audit = { record: jest.fn().mockResolvedValue(undefined) };
    return { service: new CriteriaService(prisma as any, audit as any), prisma, audit };
  }

  it("normalizes user-entered weights to a total of one", async () => {
    const { service, prisma } = setup();
    await service.createWeightVersion({ weights: [
      { code: "bidang", weight: 5 },
      { code: "nilai", weight: 3 },
      { code: "jarak", weight: 2 },
    ] }, "admin-1");

    const createData = prisma.weightVersion.create.mock.calls[0][0].data;
    const stored = createData.weights.create;
    expect(stored.find((item: any) => item.criterionId === "c-bidang").weight).toBe(0.5);
    expect(stored.find((item: any) => item.criterionId === "c-nilai").weight).toBe(0.3);
    expect(stored.find((item: any) => item.criterionId === "c-jarak").weight).toBe(0.2);
    expect(stored.reduce((sum: number, item: any) => sum + item.weight, 0)).toBeCloseTo(1);
  });

  it("rejects overflowing weight totals", async () => {
    const { service } = setup();
    await expect(service.createWeightVersion({ weights: [
      { code: "bidang", weight: 1e308 },
      { code: "nilai", weight: 1e308 },
      { code: "jarak", weight: 1e308 },
    ] }, "admin-1")).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects an all-zero weight set", async () => {
    const { service } = setup();
    await expect(service.createWeightVersion({ weights: [
      { code: "bidang", weight: 0 },
      { code: "nilai", weight: 0 },
      { code: "jarak", weight: 0 },
    ] }, "admin-1")).rejects.toBeInstanceOf(BadRequestException);
  });
});
