import { Inject, Injectable, Logger, type OnModuleDestroy } from "@nestjs/common";
import {
  QUEUE_NAMES,
  type FoundationTestJobPayload,
  type QueueHealthItem,
  type QueueHealthResponse,
  type QueueName,
} from "@ternak-akun/contracts";
import { Queue } from "bullmq";
import IORedis from "ioredis";
import { AppConfigService } from "../config/config.service";

const ALL_QUEUE_NAMES: QueueName[] = [
  QUEUE_NAMES.AI_GENERATION,
  QUEUE_NAMES.MEDIA_PROCESSING,
  QUEUE_NAMES.CONTENT_SCHEDULING,
  QUEUE_NAMES.PUBLISHING,
  QUEUE_NAMES.ANALYTICS_SYNC,
];

@Injectable()
export class QueueService implements OnModuleDestroy {
  private readonly logger = new Logger(QueueService.name);
  private readonly connection: IORedis;
  private readonly queues = new Map<QueueName, Queue>();

  constructor(@Inject(AppConfigService) private readonly config: AppConfigService) {
    this.connection = new IORedis(this.config.env.REDIS_URL, {
      maxRetriesPerRequest: null,
      lazyConnect: true,
      enableOfflineQueue: false,
      connectTimeout: 2000,
    });

    this.connection.on("error", (err) => {
      this.logger.warn(`Redis connection warning: ${err.message}`);
    });

    for (const queueName of ALL_QUEUE_NAMES) {
      const queue = new Queue(queueName, {
        connection: this.connection,
        defaultJobOptions: {
          attempts: 3,
          backoff: {
            type: "exponential",
            delay: 2000,
          },
          removeOnComplete: { count: 1000 },
          removeOnFail: { count: 2000 },
        },
      });
      this.queues.set(queueName, queue);
    }
  }

  getQueue(name: QueueName): Queue {
    const queue = this.queues.get(name);
    if (!queue) {
      throw new Error(`Queue "${name}" is not registered`);
    }
    return queue;
  }

  async enqueueFoundationTestJob(payload: FoundationTestJobPayload): Promise<{ jobId: string }> {
    const queue = this.getQueue(QUEUE_NAMES.AI_GENERATION);
    const job = await queue.add(payload.jobType, payload, {
      jobId: `sprint0-test-${payload.correlationId}`,
    });
    return { jobId: job.id ?? payload.correlationId };
  }

  async checkHealth(): Promise<QueueHealthResponse> {
    const start = performance.now();
    try {
      if (this.connection.status === "wait") {
        await this.connection.connect();
      }
      const pong = await this.connection.ping();
      if (pong !== "PONG") {
        throw new Error(`Unexpected Redis ping response: ${pong}`);
      }

      const queues: QueueHealthItem[] = await Promise.all(
        ALL_QUEUE_NAMES.map(async (name) => {
          const queue = this.getQueue(name);
          const counts = await queue.getJobCounts(
            "waiting",
            "active",
            "completed",
            "failed",
            "delayed",
          );
          return {
            name,
            waiting: counts.waiting ?? 0,
            active: counts.active ?? 0,
            completed: counts.completed ?? 0,
            failed: counts.failed ?? 0,
            delayed: counts.delayed ?? 0,
          };
        }),
      );

      const latencyMs = Math.round((performance.now() - start) * 100) / 100;
      return {
        status: "up",
        latencyMs,
        broker: "redis-bullmq",
        queues,
        message: "Redis and BullMQ queues are healthy",
      };
    } catch (error) {
      this.logger.warn(
        `Queue health check failed: ${error instanceof Error ? error.message : "unknown error"}`,
      );
      return {
        status: "down",
        latencyMs: null,
        broker: "redis-bullmq",
        queues: ALL_QUEUE_NAMES.map((name) => ({
          name,
          waiting: 0,
          active: 0,
          completed: 0,
          failed: 0,
          delayed: 0,
        })),
        message: "Redis/BullMQ broker is unreachable",
      };
    }
  }

  async onModuleDestroy(): Promise<void> {
    for (const queue of this.queues.values()) {
      await queue.close().catch(() => undefined);
    }
    this.connection.disconnect();
  }
}
