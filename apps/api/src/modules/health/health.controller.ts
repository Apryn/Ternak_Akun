import { Controller, Get, Inject } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import type {
  DatabaseHealthResponse,
  HealthResponse,
  QueueHealthResponse,
} from "@ternak-akun/contracts";
import { AppConfigService } from "../config/config.service";
import { Public } from "../auth/rbac.boundary";
import { DatabaseService } from "../database/database.service";
import { QueueService } from "../queue/queue.service";

@ApiTags("Health")
@Public()
@Controller("health")
export class HealthController {
  constructor(
    @Inject(AppConfigService) private readonly config: AppConfigService,
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(QueueService) private readonly queue: QueueService,
  ) {}

  @Get()
  @ApiOperation({ summary: "Service liveness and basic metadata" })
  @ApiOkResponse({ description: "API service is running" })
  getHealth(): HealthResponse {
    return {
      service: "ternak-akun-api",
      status: "ok",
      version: "0.1.0",
      environment: this.config.env.NODE_ENV,
      uptimeSeconds: Math.round(process.uptime() * 100) / 100,
      timestamp: new Date().toISOString(),
    };
  }

  @Get("database")
  @ApiOperation({ summary: "PostgreSQL database connectivity check" })
  @ApiOkResponse({ description: "Database health status" })
  async getDatabaseHealth(): Promise<DatabaseHealthResponse> {
    return this.database.checkHealth();
  }

  @Get("queue")
  @ApiOperation({ summary: "Redis and BullMQ queue broker health check" })
  @ApiOkResponse({ description: "Queue broker health and job counts" })
  async getQueueHealth(): Promise<QueueHealthResponse> {
    return this.queue.checkHealth();
  }
}
