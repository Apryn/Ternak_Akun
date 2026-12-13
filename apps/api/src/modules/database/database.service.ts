import { Inject, Injectable, Logger, type OnModuleDestroy } from "@nestjs/common";
import type { DatabaseHealthResponse } from "@ternak-akun/contracts";
import { createPrismaClient, type PrismaClient } from "@ternak-akun/database";
import { AppConfigService } from "../config/config.service";

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  public readonly client: PrismaClient;

  constructor(@Inject(AppConfigService) private readonly config: AppConfigService) {
    this.client = createPrismaClient(this.config.env.DATABASE_URL);
  }

  async checkHealth(): Promise<DatabaseHealthResponse> {
    const start = performance.now();
    try {
      await this.client.$queryRaw`SELECT 1`;
      const latencyMs = Math.round((performance.now() - start) * 100) / 100;
      return {
        status: "up",
        latencyMs,
        engine: "postgresql",
        message: "PostgreSQL connection is healthy",
      };
    } catch (error) {
      this.logger.warn(
        `PostgreSQL health check failed: ${error instanceof Error ? error.message : "unknown error"}`,
      );
      return {
        status: "down",
        latencyMs: null,
        engine: "postgresql",
        message: "PostgreSQL is unreachable",
      };
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.client.$disconnect().catch(() => undefined);
  }
}
