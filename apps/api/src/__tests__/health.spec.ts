import "reflect-metadata";
import { describe, it, expect, vi } from "vitest";
import { Test } from "@nestjs/testing";
import {
  healthResponseSchema,
  databaseHealthResponseSchema,
  queueHealthResponseSchema,
  QUEUE_NAMES,
} from "@ternak-akun/contracts";
import { HealthController } from "../modules/health/health.controller";
import { AppConfigService } from "../modules/config/config.service";
import { DatabaseService } from "../modules/database/database.service";
import { QueueService } from "../modules/queue/queue.service";

describe("HealthController (NestJS unit & contract test)", () => {
  const mockConfig = AppConfigService.fromRawEnv({
    NODE_ENV: "test",
    DATABASE_URL: "postgresql://test:test@localhost:5432/ternak_akun",
    REDIS_URL: "redis://localhost:6379",
  });

  const mockDatabase = {
    checkHealth: vi.fn().mockResolvedValue({
      status: "up",
      latencyMs: 1.2,
      engine: "postgresql",
      message: "PostgreSQL connection is healthy",
    }),
  };

  const mockQueue = {
    checkHealth: vi.fn().mockResolvedValue({
      status: "up",
      latencyMs: 0.8,
      broker: "redis-bullmq",
      queues: [
        {
          name: QUEUE_NAMES.AI_GENERATION,
          waiting: 0,
          active: 0,
          completed: 1,
          failed: 0,
          delayed: 0,
        },
      ],
      message: "Redis and BullMQ queues are healthy",
    }),
  };

  it("returns valid health payloads matching @ternak-akun/contracts", async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: AppConfigService, useValue: mockConfig },
        { provide: DatabaseService, useValue: mockDatabase },
        { provide: QueueService, useValue: mockQueue },
      ],
    }).compile();

    const controller = moduleRef.get(HealthController);

    const serviceHealth = healthResponseSchema.parse(controller.getHealth());
    expect(serviceHealth.service).toBe("ternak-akun-api");
    expect(serviceHealth.status).toBe("ok");

    const dbHealth = databaseHealthResponseSchema.parse(await controller.getDatabaseHealth());
    expect(dbHealth.status).toBe("up");

    const qHealth = queueHealthResponseSchema.parse(await controller.getQueueHealth());
    expect(qHealth.status).toBe("up");
    expect(qHealth.queues[0]?.name).toBe(QUEUE_NAMES.AI_GENERATION);

    await moduleRef.close();
  });
});
