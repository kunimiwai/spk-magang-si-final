import { BadRequestException, Injectable } from "@nestjs/common";
import { createHash } from "node:crypto";
import { PartnerAvailability } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { calculateSaw, DEFAULT_SAW_CRITERIA, recommendationInputs } from "../algorithms/saw";
import { calculateRelevantGrade } from "../students/student-subjects";

@Injectable()
export class RecommendationsService {
  constructor(private readonly prisma: PrismaService) {}

  async forAllStudents() {
    const profiles = await this.prisma.studentProfile.findMany({
      where: { user: { is: { isActive: true } } },
      select: { userId: true, nim: true, interest: true, relevantGrades: true, updatedAt: true },
      orderBy: { nim: "asc" },
    });
    const graded = profiles.filter(profile =>
      profile.relevantGrades !== null &&
      typeof profile.relevantGrades === "object" &&
      !Array.isArray(profile.relevantGrades) &&
      Object.keys(profile.relevantGrades as Record<string, unknown>).length > 0,
    );
    const results: { nim: string; interest: string; result: Awaited<ReturnType<RecommendationsService["forStudent"]>> }[] = [];
    // Keep database and clustering work bounded when processing an entire cohort.
    for (let offset = 0; offset < graded.length; offset += 10) {
      const batch = await Promise.all(graded.slice(offset, offset + 10).map(async profile => ({
        nim: profile.nim,
        interest: profile.interest,
        updatedAt: profile.updatedAt,
        result: await this.forStudent(profile.userId),
      })));
      results.push(...batch);
    }
    return { total: results.length, results };
  }

  async forStudent(userId: string) {
    const student = await this.prisma.studentProfile.findUnique({ where: { userId } });
    if (!student) throw new BadRequestException("Profil mahasiswa belum lengkap");
    const grades = student.relevantGrades as Record<string, number> | null;
    const relevantGrade = grades ? calculateRelevantGrade(grades) : null;
    if (relevantGrade === null) return { relevantGrade: null, items: [], sensitivity: [] };

    const partners = await this.prisma.partner.findMany({
      where: {
        isActive: true,
        availability: { not: PartnerAvailability.TIDAK_TERSEDIA },
        distanceKm: { gt: 0 },
        minimumGrade: { gt: 0 },
      },
      orderBy: { id: "asc" },
    });
    const fieldKey = student.interest === "DTA" ? "scoreDta" : student.interest === "PSI" ? "scorePsi" : "scoreSia";
    const eligible = partners.filter(partner => partner[fieldKey] !== null);
    if (!eligible.length) return { relevantGrade, items: [], sensitivity: [] };

    const latestWeights = await this.prisma.weightVersion.findFirst({
      orderBy: { version: "desc" },
      include: { weights: { include: { criterion: true } } },
    });
    const criteria = latestWeights?.weights.length
      ? latestWeights.weights.map(weight => ({
          code: weight.criterion.code.toLowerCase(),
          type: weight.criterion.type,
          weight: Number(weight.weight),
        }))
      : DEFAULT_SAW_CRITERIA;
    const requiredCodes = ["bidang", "nilai", "jarak"];
    if (criteria.length !== 3 || requiredCodes.some(code => !criteria.some(c => c.code === code))) {
      throw new BadRequestException("Versi bobot aktif harus memuat kriteria bidang, nilai, dan jarak");
    }

    const alternatives = recommendationInputs(eligible.map(partner => ({
      id: partner.id,
      fieldScore: Number(partner[fieldKey]),
      minimumGrade: Number(partner.minimumGrade),
      distanceKm: Number(partner.distanceKm),
    })), relevantGrade);
    const ranked = calculateSaw(criteria, alternatives);

    const clusterPartners = await this.prisma.partner.findMany({
      where: { isActive: true, scoreDta: { not: null }, scorePsi: { not: null }, scoreSia: { not: null } },
      orderBy: { id: "asc" },
      select: { id: true, scoreDta: true, scorePsi: true, scoreSia: true },
    });
    const currentClusterInput = createHash("sha256").update(JSON.stringify(clusterPartners.map(partner => ({
      id: partner.id,
      values: [Number(partner.scoreDta), Number(partner.scorePsi), Number(partner.scoreSia)],
    })))).digest("hex");
    const latestClusterCandidate = await this.prisma.clusterRun.findFirst({
      where: { status: "SUCCESS" },
      orderBy: { createdAt: "desc" },
      include: { results: true },
    });
    const latestCluster = latestClusterCandidate?.inputVersion === currentClusterInput ? latestClusterCandidate : null;
    const clusterMap = new Map(
      (latestCluster?.results ?? []).map(result => [
        result.partnerId,
        { number: result.clusterNo, label: result.clusterLabel },
      ]),
    );

    const run = await this.prisma.$transaction(async tx => {
      const created = await tx.recommendationRun.create({
        data: {
          studentId: userId,
          weightVersionId: latestWeights?.id ?? null,
          inputSnapshot: {
            interest: student.interest,
            relevantGrade,
            criteria: criteria.map(c => ({ ...c })),
            partnerIds: eligible.map(partner => partner.id),
            alternatives: eligible.map(partner => ({
              id: partner.id,
              name: partner.name,
              availability: partner.availability,
              verification: partner.verification,
              fieldScore: Number(partner[fieldKey]),
              minimumGrade: Number(partner.minimumGrade),
              distanceKm: Number(partner.distanceKm),
              values: alternatives.find(alternative => alternative.id === partner.id)?.values ?? {},
            })),
            clusterRunId: latestCluster?.id ?? null,
          },
        },
      });
      await tx.recommendationResult.createMany({
        data: ranked.map(result => ({
          runId: created.id,
          partnerId: result.id,
          score: result.score,
          rank: result.rank,
          clusterNo: clusterMap.get(result.id)?.number ?? null,
          explanation: { normalized: result.normalized, weighted: result.weighted },
        })),
      });
      return created;
    });

    const partnerMap = new Map(eligible.map(partner => [partner.id, partner]));
    const items = ranked.map(result => {
      const partner = partnerMap.get(result.id)!;
      return {
        ...result,
        partner: {
          id: partner.id,
          name: partner.name,
          category: partner.category,
          address: partner.address,
          availability: partner.availability,
          verification: partner.verification,
          fieldScore: Number(partner[fieldKey]),
          minimumGrade: Number(partner.minimumGrade),
          distanceKm: Number(partner.distanceKm),
        },
        meetsMinimumGrade: relevantGrade >= Number(partner.minimumGrade),
        clusterNo: clusterMap.get(result.id)?.number ?? null,
        clusterLabel: clusterMap.get(result.id)?.label ?? null,
      };
    });

    const sensitivity = criteria.map(criterion => {
      const scenarios = [1.2, 0.8].map(factor => {
        const changed = criteria.map(c => ({
          ...c,
          weight: c.code === criterion.code ? c.weight * factor : c.weight,
        }));
        const sum = changed.reduce((total, c) => total + c.weight, 0);
        const normalized = changed.map(c => ({ ...c, weight: c.weight / sum }));
        const result = calculateSaw(normalized, alternatives);
        return {
          factor,
          topPartnerId: result[0]?.id ?? null,
          matchesBase: result[0]?.id === ranked[0]?.id,
        };
      });
      return { criterion: criterion.code, scenarios };
    });
    return { runId: run.id, relevantGrade, interest: student.interest, items, sensitivity };
  }
}
