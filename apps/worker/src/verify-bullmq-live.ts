import { loadEnvFiles, validateServerEnv } from "@ternak-akun/config";
import { QUEUE_NAMES } from "@ternak-akun/contracts";
import { Queue, QueueEvents, Worker } from "bullmq";
import { Redis } from "ioredis";
import crypto from "node:crypto";
import { buildDedupedJobId } from "./processor.js";

function parseRedisInfo(infoText: string): Record<string, string> {
  const result: Record<string, string> = {};
  for (const line of infoText.split(/\r?\n/)) {
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf(":");
    if (idx > 0) {
      result[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
    }
  }
  return result;
}

async function main(): Promise<void> {
  loadEnvFiles();
  const env = validateServerEnv(process.env);

  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
    connectTimeout: 5000,
  });

  const testQueueName = `sprint0-live-verify-${crypto.randomBytes(4).toString("hex")}`;
  const eventsConnection = connection.duplicate();
  const workerConnection = connection.duplicate();
  const queue = new Queue(testQueueName, { connection });
  const queueEvents = new QueueEvents(testQueueName, { connection: eventsConnection });

  let worker: Worker | null = null;

  try {
    // 1. Server compatibility check (Redis / Memurai)
    const pong = await connection.ping();
    if (pong !== "PONG") {
      throw new Error(`Unexpected PING response: ${pong}`);
    }

    const info = parseRedisInfo(await connection.info("server"));
    const evictionPolicyRaw = (await connection.config("GET", "maxmemory-policy")) as string[];
    const evictionPolicy = evictionPolicyRaw[1] ?? "unknown";

    // 2. Start live BullMQ worker covering completion, retry, and deduplication
    const retryAttemptsById = new Map<string, number>();
    let dedupeExecutionCount = 0;

    worker = new Worker(
      testQueueName,
      async (job) => {
        if (job.name === "verify.complete") {
          return { ok: true, correlationId: job.data.correlationId };
        }

        if (job.name === "verify.retry") {
          const prev = retryAttemptsById.get(job.id ?? "retry") ?? 0;
          const current = prev + 1;
          retryAttemptsById.set(job.id ?? "retry", current);
          if (current === 1) {
            throw new Error("Intentional attempt-1 failure to verify BullMQ retry");
          }
          return { recoveredOnAttempt: current };
        }

        if (job.name === "verify.dedupe") {
          dedupeExecutionCount += 1;
          await new Promise((r) => setTimeout(r, 150));
          return { dedupeExecutionCount };
        }

        return { ok: true };
      },
      { connection: workerConnection, concurrency: 2 },
    );

    await queueEvents.waitUntilReady();
    await worker.waitUntilReady();

    // Test A: Enqueue -> Process -> Complete
    const corrId = crypto.randomUUID();
    const completeJob = await queue.add(
      "verify.complete",
      { correlationId: corrId },
      { jobId: buildDedupedJobId(QUEUE_NAMES.AI_GENERATION, corrId) },
    );
    const completeResult = await completeJob.waitUntilFinished(queueEvents, 10_000);

    // Test B: Retry behavior (fails attempt 1, succeeds attempt 2)
    const retryJob = await queue.add(
      "verify.retry",
      { correlationId: `retry-${corrId}` },
      { attempts: 3, backoff: { type: "fixed", delay: 200 } },
    );
    const retryResult = await retryJob.waitUntilFinished(queueEvents, 10_000);

    // Test C: Deduplication (same jobId enqueued twice -> executed once)
    const dedupeId = buildDedupedJobId(QUEUE_NAMES.PUBLISHING, `dedupe-${corrId}`);
    const dedupeFirst = await queue.add("verify.dedupe", { seq: 1 }, { jobId: dedupeId });
    await queue.add("verify.dedupe", { seq: 2 }, { jobId: dedupeId });
    await dedupeFirst.waitUntilFinished(queueEvents, 10_000);
    if (dedupeExecutionCount !== 1) {
      throw new Error(`Expected deduplicated job to run 1 time, ran ${dedupeExecutionCount} times`);
    }

    // Test D: Graceful shutdown
    await worker.close();
    worker = null;

    process.stdout.write(
      `${JSON.stringify(
        {
          status: "PASSED",
          server: {
            redisVersion: info.redis_version ?? "unknown",
            memuraiVersion: info.memurai_version ?? null,
            os: info.os ?? "unknown",
            maxmemoryPolicy: evictionPolicy,
            evictionPolicyRecommended: evictionPolicy === "noeviction",
          },
          checks: {
            enqueueProcessComplete: completeResult,
            retryRecovery: retryResult,
            deduplication: { jobId: dedupeId, executions: dedupeExecutionCount },
            gracefulShutdown: "CLOSED_CLEANLY",
          },
        },
        null,
        2,
      )}\n`,
    );
  } finally {
    if (worker) {
      await worker.close().catch(() => undefined);
    }
    await queueEvents.close().catch(() => undefined);
    await queue.obliterate({ force: true }).catch(() => undefined);
    await queue.close().catch(() => undefined);
    await Promise.allSettled([
      workerConnection.quit().catch(() => workerConnection.disconnect()),
      eventsConnection.quit().catch(() => eventsConnection.disconnect()),
      connection.quit().catch(() => connection.disconnect()),
    ]);
  }
}

main().catch((error) => {
  process.stderr.write(
    `${JSON.stringify({
      status: "FAILED",
      error: error instanceof Error ? error.message : String(error),
    })}\n`,
  );
  process.exit(1);
});
