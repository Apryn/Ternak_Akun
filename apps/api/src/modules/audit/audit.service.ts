import { Inject, Injectable, Logger } from "@nestjs/common";
import { redactSecrets } from "@ternak-akun/config";
import type { Prisma } from "@ternak-akun/database";
import { DatabaseService } from "../database/database.service";

export interface RecordAuditInput {
  actorUserId?: string;
  action: string;
  resourceType: string;
  resourceId?: string;
  ipAddress?: string;
  userAgent?: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  /**
   * Records an immutable audit entry with automatic secret redaction.
   * Safe to call in Sprint 0; degrades cleanly to structured log if DB is offline.
   */
  async record(input: RecordAuditInput): Promise<void> {
    const sanitizedMetadata = input.metadata
      ? (redactSecrets(input.metadata) as Prisma.InputJsonValue)
      : undefined;

    try {
      await this.database.client.auditLog.create({
        data: {
          actorUserId: input.actorUserId ?? null,
          action: input.action,
          resourceType: input.resourceType,
          resourceId: input.resourceId ?? null,
          ipAddress: input.ipAddress ?? null,
          userAgent: input.userAgent ?? null,
          metadata: sanitizedMetadata,
        },
      });
    } catch (error) {
      this.logger.warn(
        `Audit log DB write skipped (${input.action}): ${error instanceof Error ? error.message : "unknown error"}`,
      );
    }
  }
}
