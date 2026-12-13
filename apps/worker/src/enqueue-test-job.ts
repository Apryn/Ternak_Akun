import { loadEnvFiles, validateServerEnv } from "@ternak-akun/config";
import { QUEUE_NAMES, type FoundationTestJobPayload } from "@ternak-akun/contracts";
import { Queue } from "bullmq";
import { Redis } from "ioredis";
import crypto from "node:crypto";
import { logWorker } from "./logger.js";
import { buildDedupedJobId, DEFAULT_JOB_OPTIONS } from "./processor.js";

async function enqueueTestJob(): Promise<void> {
  loadEnvFiles();
  const env = validateServerEnv(process.env);

  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
  });

  const queue = new Queue(QUEUE_NAMES.AI_GENERATION, {
    connection,
    defaultJobOptions: DEFAULT_JOB_OPTIONS,
  });

  const correlationId = crypto.randomUUID();
  const payload: FoundationTestJobPayload = {
    jobType: "sprint0.health-test",
    correlationId,
    requestedBy: "cli-test-script",
    message: "Sprint 0 BullMQ verification job",
    simulateFailure: false,
    createdAt: new Date().toISOString(),
  };

  const jobId = buildDedupedJobId(QUEUE_NAMES.AI_GENERATION, correlationId);
  const job = await queue.add(payload.jobType, payload, {
    ...DEFAULT_JOB_OPTIONS,
    jobId,
  });

  logWorker("info", "Enqueued Sprint 0 verification job", {
    queue: QUEUE_NAMES.AI_GENERATION,
    jobId: job.id,
    correlationId,
  });

  await queue.close();
  await connection.quit().catch(() => connection.disconnect());
}

enqueueTestJob().catch((error) => {
  logWorker("error", "Failed to enqueue Sprint 0 verification job", {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
