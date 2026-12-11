import { BadRequestException, ConflictException, Injectable, Logger } from "@nestjs/common";
import { createHash } from "node:crypto";
import { PartnerAvailability } from "@prisma/client";
import { PrismaService } from "../prisma/prisma.service";
import { calculateSaw, DEFAULT_SAW_CRITERIA, recommendationInputs } from "../algorithms/saw";
import { calculateRelevantGrade } from "../students/student-subjects";

type SawJob = { state: "idle" | "running" | "done" | "failed"; processed: number; total: number; message?: string };

@Injectable()
export class RecommendationsService {
  private readonly logger = new Logger(RecommendationsService.name);
  private allInProgress = false;
  private allJob: SawJob = { state: "idle", processed: 0, total: 0 };
  constructor(private readonly prisma: PrismaService) {}

  getAllStatus(): SawJob { return { ...this.allJob }; }

  startAll(): SawJob {
    if (this.allJob.state === "running") return this.getAllStatus();
    if (this.allInProgress) throw new ConflictException("Perhitungan SAW sedang berlangsung.");
    this.allJob = { state: "running", processed: 0, total: 0 };
    // Run in the API process; polling requests stay short. A restart interrupts the job.
    void this.forAllStudents((processed, total) => {
      this.allJob = { state: "running", processed, total };
    }, false).then(({ total }) => {
      this.allJob = { state: "done", processed: total, total };
    }).catch((error: unknown) => {
      this.logger.error("Perhitungan SAW massal gagal", error instanceof Error ? error.stack : undefined);
      this.allJob = { ...this.allJob, state: "failed", message: "Perhitungan terhenti. Hasil yang sudah tersimpan tetap ada. Coba lagi setelah memeriksa server." };
    });
    return this.getAllStatus();
  }

  async forAllStudents(onProgress?: (processed: number, total: number) => void, collectResults = true) {
    if (this.allInProgress) throw new ConflictException("Perhitungan SAW sedang berlangsung.");
    this.allInProgress = true;
    try {
      const profiles = await this.prisma.studentProfile.findMany({
        where: { user: { is: { isActive: true } } },
        select: { userId: true, nim: true, interest: true, entryYear: true, user: { select: { name: true } }, relevantGrades: true, updatedAt: true },
        orderBy: { nim: "asc" },
      });
      const graded = profiles.filter(profile =>
        profile.relevantGrades !== null &&
        typeof profile.relevantGrades === "object" &&
        !Array.isArray(profile.relevantGrades) &&
        Object.keys(profile.relevantGrades as Record<string, unknown>).length > 0,
      );
      const results: { nim: string; interest: string; name: string; entryYear: number; updatedAt: Date; result: Awaited<ReturnType<RecommendationsService["forStudent"]>> }[] = [];
      let processed = 0;
      onProgress?.(processed, graded.length);
      // Sequential writes leave room for other requests in a three-connection pool.
      for (const profile of graded) {
        const result = await this.forStudent(profile.userId);
        if (collectResults) results.push({ nim: profile.nim, name: profile.user.name, entryYear: profile.entryYear, interest: profile.interest, updatedAt: profile.updatedAt, result });
        onProgress?.(++processed, graded.length);
      }
      return { total: processed, results };
    } finally {
      this.allInProgress = false;
    }
  }

  // Restore stored results without generating another calculation or mixing historical weights.
  async latestAll(offset = 0, limit?: number) {
    const profiles = await this.prisma.studentProfile.findMany({where:{user:{is:{isActive:true}}},orderBy:{nim:"asc"},...(limit===undefined?{}:{skip:offset,take:limit}),select:{userId:true,nim:true,interest:true,entryYear:true,updatedAt:true,user:{select:{name:true}}}});
    const latestWeight=await this.prisma.weightVersion.findFirst({orderBy:{version:"desc"},select:{id:true}});
    const currentPartners=await this.prisma.partner.findMany({where:{isActive:true,availability:{not:PartnerAvailability.TIDAK_TERSEDIA},distanceKm:{gt:0},minimumGrade:{gt:0}},select:{id:true,scoreDta:true,scorePsi:true,scoreSia:true,updatedAt:true}});
    const labelCache = new Map<string, {partnerId:string; clusterLabel:string|null}[]>();
    const results = [];
    for (const p of profiles) {
      const run=await this.prisma.recommendationRun.findFirst({where:{studentId:p.userId},orderBy:[{createdAt:"desc"},{id:"desc"}],include:{results:{orderBy:{rank:"asc"},include:{partner:{select:{name:true,category:true,address:true,updatedAt:true}}}}}});
      if(!run)continue;
      const snapshot=run.inputSnapshot as any;
      const alternatives=Array.isArray(snapshot.alternatives)?snapshot.alternatives:[];
      const clusterRunId = typeof snapshot.clusterRunId === "string" ? snapshot.clusterRunId : null;
      if (clusterRunId && !labelCache.has(clusterRunId)) {
        labelCache.set(clusterRunId, await this.prisma.clusterResult.findMany({where:{runId:clusterRunId},select:{partnerId:true,clusterLabel:true}}));
      }
      const labels = clusterRunId ? labelCache.get(clusterRunId) ?? [] : [];
      const items=run.results.map(row=>{
        const a=alternatives.find((x:any)=>x.id===row.partnerId)||{};
        const e=(row.explanation??{}) as any;
        return {id:row.partnerId,rank:row.rank,score:Number(row.score),normalized:e.normalized??{},weighted:e.weighted??{},partner:{...a,id:row.partnerId,name:a.name??row.partner.name,category:row.partner.category,address:row.partner.address},clusterLabel:labels.find(l=>l.partnerId===row.partnerId)?.clusterLabel??null};
      });
      const field=p.interest==="DTA"?"scoreDta":p.interest==="PSI"?"scorePsi":"scoreSia";
      const eligible=currentPartners.filter(x=>x[field]!==null);
      const partnerChanged=eligible.length!==alternatives.length||eligible.some(x=>x.updatedAt>run.createdAt||!alternatives.some((a:any)=>a.id===x.id));
      results.push({nim:p.nim,name:p.user.name,entryYear:p.entryYear,interest:snapshot.interest??p.interest,updatedAt:run.createdAt,stale:partnerChanged||p.updatedAt>run.createdAt||run.weightVersionId!==(latestWeight?.id??null)||run.results.some(r=>r.partner.updatedAt>run.createdAt),result:{runId:run.id,relevantGrade:snapshot.relevantGrade,criteria:snapshot.criteria??[],items,sensitivity:[]}});
    }
    return {total:results.length,results,...(limit===undefined?{}:{nextOffset:profiles.length===limit?offset+limit:null})};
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
    }, { maxWait: 10000, timeout: 20000 });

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
          topPartnerName: eligible.find(p=>p.id===result[0]?.id)?.name??null,
          matchesBase: result[0]?.id === ranked[0]?.id,
        };
      });
      return { criterion: criterion.code, scenarios };
    });
    return { runId: run.id, relevantGrade, interest: student.interest, items, sensitivity, criteria };
  }
}
