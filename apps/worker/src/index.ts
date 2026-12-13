import { loadEnvFiles, validateServerEnv } from "@ternak-akun/config";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import { logWorker } from "./logger.js";
import { processQueueJob, WORKER_QUEUES } from "./processor.js";

async function startWorkerRuntime(): Promise<void> {
  loadEnvFiles();
  const env = validateServerEnv(process.env);

  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
  });

  connection.on("connect", () => {
    logWorker("info", "Connected to Redis broker");
  });

  connection.on("error", (err: Error) => {
    logWorker("warn", `Redis connection error: ${err.message}`);
  });

  const workers: Worker[] = WORKER_QUEUES.map((queueName) => {
    const worker = new Worker(
      queueName,
      async (job) => {
        logWorker("info", "Processing job", {
          queue: queueName,
          jobId: job.id,
          jobName: job.name,
          attemptsMade: job.attemptsMade,
        });

        const result = await processQueueJob(queueName, job.name, job.data);
        return result;
      },
      {
        connection,
        concurrency: 2,
      },
    );

    worker.on("completed", (job, result) => {
      logWorker("info", "Job completed", {
        queue: queueName,
        jobId: job.id,
        jobName: job.name,
        result,
      });
    });

    worker.on("failed", (job, err) => {
      logWorker("error", "Job failed", {
        queue: queueName,
        jobId: job?.id,
        jobName: job?.name,
        attemptsMade: job?.attemptsMade,
        error: err.message,
      });
    });

    return worker;
  });

  logWorker("info", "TERNAK AKUN worker runtime started", {
    environment: env.NODE_ENV,
    queues: WORKER_QUEUES,
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logWorker("info", `Received ${signal}; shutting down workers gracefully...`);

    await Promise.allSettled(workers.map((w) => w.close()));
    await connection.quit().catch(() => connection.disconnect());

    logWorker("info", "Worker runtime stopped cleanly");
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

startWorkerRuntime().catch((error) => {
  logWorker("error", "Fatal worker startup error", {
    error: error instanceof Error ? error.message : String(error),
  });
  process.exit(1);
});
