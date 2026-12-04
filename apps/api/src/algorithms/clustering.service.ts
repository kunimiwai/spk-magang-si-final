import { BadGatewayException, Injectable, UnprocessableEntityException } from "@nestjs/common";
import { createHash } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class ClusteringService {
  constructor(private readonly prisma: PrismaService) {}

  async run(clusterCount = 3, seed = 42) {
    const partners = await this.prisma.partner.findMany({
      where: { isActive: true, scoreDta: { not: null }, scorePsi: { not: null }, scoreSia: { not: null } },
      orderBy: { id: "asc" },
      select: { id: true, scoreDta: true, scorePsi: true, scoreSia: true },
    });
    if (partners.length < 2 || clusterCount >= partners.length) {
      throw new UnprocessableEntityException("Jumlah mitra berskor tidak mencukupi untuk jumlah klaster yang diminta");
    }
    const snapshot = partners.map(p => ({
      id: p.id,
      values: [Number(p.scoreDta), Number(p.scorePsi), Number(p.scoreSia)],
    }));
    const inputVersion = createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
    const baseUrl = process.env.CLUSTERING_URL ?? "http://localhost:8000";
    let result: {
      inertia: number; silhouette: number | null;
      assignments: { id: string; cluster: number; interest: string }[];
      parameters: Record<string, unknown>;
    };
    try {
      const response = await fetch(baseUrl + "/cluster", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ids: snapshot.map(x => x.id),
          records: snapshot.map(x => x.values),
          clusters: clusterCount,
          seed,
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
        clusterCount, seed, sse: result.inertia, silhouette: result.silhouette,
        inputVersion, status: "SUCCESS", parameters: result.parameters as object,
      },
    });
    await this.prisma.clusterResult.createMany({
      data: result.assignments.map(a => ({
        runId: run.id, partnerId: a.id, clusterNo: a.cluster,
        clusterLabel: a.interest,
      })),
    });
    return { run, assignments: result.assignments };
  }
}
