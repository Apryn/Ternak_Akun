import { describe, it, expect } from "vitest";
import { QUEUE_NAMES } from "@ternak-akun/contracts";
import {
  buildDedupedJobId,
  DEFAULT_JOB_OPTIONS,
  processQueueJob,
  WORKER_QUEUES,
} from "../processor.js";

describe("@ternak-akun/worker processor", () => {
  it("registers all 5 Sprint 0 queues with explicit retry policy", () => {
    expect(WORKER_QUEUES).toEqual([
      QUEUE_NAMES.AI_GENERATION,
      QUEUE_NAMES.MEDIA_PROCESSING,
      QUEUE_NAMES.CONTENT_SCHEDULING,
      QUEUE_NAMES.PUBLISHING,
      QUEUE_NAMES.ANALYTICS_SYNC,
    ]);
    expect(DEFAULT_JOB_OPTIONS.attempts).toBe(3);
  });

  it("processes valid sprint0.health-test jobs", async () => {
    const result = await processQueueJob(QUEUE_NAMES.AI_GENERATION, "sprint0.health-test", {
      jobType: "sprint0.health-test",
      correlationId: "corr-123",
      requestedBy: "vitest",
      message: "Test run",
      simulateFailure: false,
      createdAt: "2026-12-10T10:00:00.000Z",
    });

    expect(result.status).toBe("COMPLETED");
    expect(result.correlationId).toBe("corr-123");
    expect(buildDedupedJobId(QUEUE_NAMES.AI_GENERATION, "corr-123")).toBe(
      "ai-generation__corr-123",
    );
    expect(buildDedupedJobId(QUEUE_NAMES.AI_GENERATION, "corr:123")).toBe(
      "ai-generation__corr_123",
    );
  });

  it("throws on simulated failure so BullMQ retry/failure tracking triggers", async () => {
    await expect(
      processQueueJob(QUEUE_NAMES.AI_GENERATION, "sprint0.health-test", {
        jobType: "sprint0.health-test",
        correlationId: "corr-fail",
        requestedBy: "vitest",
        message: "Should fail",
        simulateFailure: true,
        createdAt: "2026-12-10T10:00:00.000Z",
      }),
    ).rejects.toThrow("Simulated failure");
  });
});
