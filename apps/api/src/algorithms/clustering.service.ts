import { BadGatewayException, Injectable, UnprocessableEntityException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";
import { AuditService } from "../audit/audit.service";

@Injectable()
export class ClusteringService {
  constructor(private readonly prisma: PrismaService, private readonly audit: AuditService) {}

  async run(clusterCount: number, actorId: string) {
    const partners = await this.prisma.partner.findMany({
      where: { isActive: true, scoreDta: { not: null }, scorePsi: { not: null }, scoreSia: { not: null } },
      orderBy: { id: "asc" },
      select: { id: true, scoreDta: true, scorePsi: true, scoreSia: true },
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
    if (!Array.isArray(result.assignments) || result.assignments.length !== partners.length) {
      throw new BadGatewayException("Hasil K-Means tidak lengkap");
    }
    const run = await this.prisma.clusterRun.create({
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
    await this.prisma.clusterResult.createMany({
      data: result.assignments.map(assignment => ({
        runId: run.id,
        partnerId: assignment.id,
        clusterNo: assignment.cluster,
        clusterLabel: assignment.interest,
      })),
    });
    await this.audit.record(actorId, "KMEANS_RUN_CREATED", "cluster_run", run.id, {
      clusterCount,
      inputVersion,
      partnerCount: partners.length,
    });
    return { run, assignments: result.assignments };
  }
}
