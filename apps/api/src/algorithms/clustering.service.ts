import { BadGatewayException, Injectable, UnprocessableEntityException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class ClusteringService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async latest() {
    const run = await this.prisma.clusterRun.findFirst({
      where: { status: "SUCCESS" },
      orderBy: { createdAt: "desc" },
      include: { results: { include: { partner: { select: { name: true } } }, orderBy: { clusterNo: "asc" } } },
    });
    if (!run) return null;
    const partners = await this.prisma.partner.findMany({
      where: { isActive: true, scoreDta: { not: null }, scorePsi: { not: null }, scoreSia: { not: null } },
      orderBy: { id: "asc" },
      select: { id: true, scoreDta: true, scorePsi: true, scoreSia: true },
    });
    const inputVersion = createHash("sha256").update(JSON.stringify(partners.map(partner => ({
      id: partner.id,
      values: [Number(partner.scoreDta), Number(partner.scorePsi), Number(partner.scoreSia)],
    })))).digest("hex");
    if (run.inputVersion !== inputVersion) return null;
    const scores = new Map(partners.map(p=>[p.id,[Number(p.scoreDta),Number(p.scorePsi),Number(p.scoreSia)]]));
    return {
      run,
      assignments: run.results.map(result => ({
        id: result.partnerId,
        name: result.partner.name,
        cluster: result.clusterNo,
        interest: result.clusterLabel ?? "BELUM_DIPETAKAN",
        scores: scores.get(result.partnerId),
      })),
    };
  }

  async run(clusterCount: number, actorId: string) {
    const partners = await this.prisma.partner.findMany({
      where: { isActive: true, scoreDta: { not: null }, scorePsi: { not: null }, scoreSia: { not: null } },
      orderBy: { id: "asc" },
      select: { id: true, name: true, scoreDta: true, scorePsi: true, scoreSia: true },
    });
    if (partners.length < 5 || clusterCount >= partners.length) {
      throw new UnprocessableEntityException("Minimal lima mitra aktif dengan skor DTA, PSI, dan SIA lengkap diperlukan untuk analisis K-Means");
    }
    const snapshot = partners.map(partner => ({
      id: partner.id,
      values: [Number(partner.scoreDta), Number(partner.scorePsi), Number(partner.scoreSia)],
    }));
    const inputVersion = createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
    const baseUrl = process.env.CLUSTERING_URL ?? "http://localhost:8000";
    let result: {
      inertia: number;
      silhouette: number | null;
      assignments: { id: string; cluster: number; interest: string }[];
      parameters: Record<string, unknown>;
      evaluation: { clusters: number; sse: number; silhouette: number; iterations: number }[];
    };
    try {
      const response = await fetch(baseUrl + "/cluster", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ids: snapshot.map(item => item.id),
          records: snapshot.map(item => item.values),
          clusters: clusterCount,
          seed: 42,
        }),
        signal: AbortSignal.timeout(15000),
      });
      if (!response.ok) throw new Error("Clustering service returned " + response.status);
      result = await response.json() as typeof result;
    } catch {
      throw new BadGatewayException("Layanan K-Means tidak dapat memproses data saat ini");
    }
    const expectedIds = new Set(partners.map(partner => partner.id));
    const returnedIds = new Set<string>();
    const assignmentsValid = Array.isArray(result.assignments) &&
      result.assignments.length === partners.length &&
      result.assignments.every(assignment => {
        const valid = expectedIds.has(assignment.id) && !returnedIds.has(assignment.id) &&
          Number.isInteger(assignment.cluster) && assignment.cluster >= 0 && assignment.cluster < clusterCount &&
          typeof assignment.interest === "string";
        returnedIds.add(assignment.id);
        return valid;
      });
    if (!assignmentsValid || returnedIds.size !== expectedIds.size ||
        !Number.isFinite(result.inertia) || !Number.isFinite(result.silhouette) ||
        !Array.isArray(result.evaluation)) {
      throw new BadGatewayException("Hasil K-Means tidak lengkap atau tidak valid");
    }
    const partnerNames = new Map(partners.map(partner => [partner.id, partner.name]));
    const scores = new Map(snapshot.map(p=>[p.id,p.values]));
    const assignments = result.assignments.map(assignment => ({ ...assignment, name: partnerNames.get(assignment.id) ?? assignment.id, scores: scores.get(assignment.id) }));
    const run = await this.prisma.$transaction(async tx => {
      const created = await tx.clusterRun.create({
        data: {
          clusterCount,
          seed: 42,
          sse: result.inertia,
          silhouette: result.silhouette,
          inputVersion,
          status: "SUCCESS",
          parameters: { ...result.parameters, evaluation: result.evaluation } as unknown as Prisma.InputJsonValue,
        },
      });
      await tx.clusterResult.createMany({
        data: assignments.map(assignment => ({
          runId: created.id,
          partnerId: assignment.id,
          clusterNo: assignment.cluster,
          clusterLabel: assignment.interest,
        })),
      });
      return created;
    });
    await this.audit.record(actorId, "KMEANS_RUN_CREATED", "cluster_run", run.id, {
      clusterCount,
      inputVersion,
      partnerCount: partners.length,
    });
    return { run, assignments };
  }
}
