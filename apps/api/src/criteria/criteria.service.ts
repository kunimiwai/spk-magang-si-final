import { BadRequestException, Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class CriteriaService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async list() {
    const [criteria, active] = await Promise.all([
      this.prisma.criterion.findMany({ where: { isActive: true }, orderBy: { code: "asc" } }),
      this.prisma.weightVersion.findFirst({
        orderBy: { version: "desc" },
        include: { weights: { include: { criterion: true } } },
      }),
    ]);
    return {
      criteria,
      weightVersion: active ? {
        id: active.id, version: active.version, description: active.description,
        weights: active.weights.map(w => ({ code: w.criterion.code, weight: Number(w.weight), type: w.criterion.type })),
      } : null,
    };
  }

  async createWeightVersion(input: { description?: string; weights: { code: string; weight: number }[] }, actorId: string) {
    const requiredCodes = ["bidang", "nilai", "jarak"];
    if (new Set(input.weights.map(w => w.code)).size !== input.weights.length) {
      throw new BadRequestException("Kode kriteria tidak boleh duplikat");
    }
    if (input.weights.length !== requiredCodes.length || requiredCodes.some(code => !input.weights.some(weight => weight.code === code))) {
      throw new BadRequestException("Bobot harus mencakup kriteria bidang, nilai, dan jarak");
    }
    if (input.weights.some(w => !Number.isFinite(w.weight) || w.weight < 0)) {
      throw new BadRequestException("Bobot harus bernilai non-negatif");
    }
    const total = input.weights.reduce((sum, w) => sum + w.weight, 0);
    if (!Number.isFinite(total) || total <= 0) throw new BadRequestException("Total bobot harus lebih besar dari 0 dan bernilai hingga");
    const normalizedWeights = input.weights.map(weight => ({ ...weight, weight: weight.weight / total }));
    const criteria = await this.prisma.criterion.findMany({
      where: { code: { in: input.weights.map(w => w.code) }, isActive: true },
    });
    if (criteria.length !== input.weights.length) throw new BadRequestException("Seluruh kriteria harus terdaftar dan aktif");
    const latest = await this.prisma.weightVersion.findFirst({ orderBy: { version: "desc" } });
    const created = await this.prisma.weightVersion.create({
      data: {
        version: (latest?.version ?? 0) + 1,
        description: input.description?.trim() || "Pembaruan bobot",
        createdById: actorId,
        weights: {
          create: normalizedWeights.map(weight => ({
            criterionId: criteria.find(c => c.code === weight.code)!.id,
            weight: weight.weight,
          })),
        },
      },
      include: { weights: { include: { criterion: true } } },
    });
    await this.audit.record(actorId, "WEIGHT_VERSION_CREATED", "weight_version", created.id, { version: created.version });
    return created;
  }
}
