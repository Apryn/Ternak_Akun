import {
  foundationTestJobPayloadSchema,
  QUEUE_NAMES,
  type QueueName,
} from "@ternak-akun/contracts";
import type { JobsOptions } from "bullmq";

export const WORKER_QUEUES: QueueName[] = [
  QUEUE_NAMES.AI_GENERATION,
  QUEUE_NAMES.MEDIA_PROCESSING,
  QUEUE_NAMES.CONTENT_SCHEDULING,
  QUEUE_NAMES.PUBLISHING,
  QUEUE_NAMES.ANALYTICS_SYNC,
];

export const DEFAULT_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 2000,
  },
  removeOnComplete: { count: 1000 },
  removeOnFail: { count: 2000 },
};

export interface ProcessedJobResult {
  queue: QueueName;
  jobName: string;
  status: "COMPLETED" | "NOOP_SPRINT0";
  correlationId?: string;
  processedAt: string;
  note: string;
}

export function buildDedupedJobId(queue: QueueName, correlationId: string): string {
  // BullMQ v5 forbids ":" in custom jobId values
  const safeCorrelationId = correlationId.replaceAll(":", "_");
  return `${queue}__${safeCorrelationId}`;
}

/**
 * Pure job handler used by BullMQ workers and unit tests.
 * Sprint 0 intentionally executes NO real AI, FFmpeg, or TikTok publishing calls.
 */
export async function processQueueJob(
  queue: QueueName,
  jobName: string,
  data: unknown,
): Promise<ProcessedJobResult> {
  if (jobName === "sprint0.health-test") {
    const payload = foundationTestJobPayloadSchema.parse(data);
    if (payload.simulateFailure) {
      throw new Error(`Simulated failure for correlationId=${payload.correlationId}`);
    }
    return {
      queue,
      jobName,
      status: "COMPLETED",
      correlationId: payload.correlationId,
      processedAt: new Date().toISOString(),
      note: `Sprint 0 test job processed successfully: ${payload.message}`,
    };
  }

  return {
    queue,
    jobName,
    status: "NOOP_SPRINT0",
    processedAt: new Date().toISOString(),
    note: `Sprint 0 placeholder handler for queue "${queue}" (real processing begins in Sprint 2+).`,
  };
}
