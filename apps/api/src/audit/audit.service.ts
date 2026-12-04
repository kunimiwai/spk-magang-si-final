import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  record(actorId: string | null, action: string, entityType: string, entityId?: string, metadata?: Record<string, unknown>) {
    return this.prisma.auditLog.create({
      data: {
        actorId, action, entityType, entityId,
        metadata: metadata as object | undefined,
      },
    });
  }
}
