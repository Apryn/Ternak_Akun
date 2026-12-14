import { createAiContentProvider, type AiContextInput } from "@ternak-akun/ai-engine";
import { loadEnvFiles, validateServerEnv } from "@ternak-akun/config";
import { QUEUE_NAMES, type QueueName } from "@ternak-akun/contracts";
import { createPrismaClient, type Prisma } from "@ternak-akun/database";
import { FfmpegMediaEngine } from "@ternak-akun/media-engine";
import { TikTokOfficialPlatformAdapter } from "@ternak-akun/platform-adapters";
import { Worker } from "bullmq";
import { Redis } from "ioredis";
import path from "node:path";
import { logWorker } from "./logger.js";
import { processQueueJob, WORKER_QUEUES } from "./processor.js";

const QUEUE_CONCURRENCY: Record<QueueName, number> = {
  [QUEUE_NAMES.AI_GENERATION]: 2,
  [QUEUE_NAMES.MEDIA_PROCESSING]: 1, // Strict concurrency cap for local dev FFmpeg safety
  [QUEUE_NAMES.CONTENT_SCHEDULING]: 2,
  [QUEUE_NAMES.PUBLISHING]: 2,
  [QUEUE_NAMES.ANALYTICS_SYNC]: 2,
};

async function startWorkerRuntime(): Promise<void> {
  loadEnvFiles();
  const env = validateServerEnv(process.env);

  const prisma = createPrismaClient(env.DATABASE_URL);
  const aiProvider = createAiContentProvider(env.GEMINI_API_KEY);
  const mediaEngine = new FfmpegMediaEngine();
  const tiktokAdapter = new TikTokOfficialPlatformAdapter({
    clientKey: env.TIKTOK_CLIENT_KEY,
    clientSecret: env.TIKTOK_CLIENT_SECRET,
    auditApproved: false,
  });

  const connection = new Redis(env.REDIS_URL, {
    maxRetriesPerRequest: null,
  });

  connection.on("connect", () => {
    logWorker("info", "Connected to Redis/Memurai broker");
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

        // Sprint 0 health test job remains 100% supported
        if (job.name === "sprint0.health-test") {
          return processQueueJob(queueName, job.name, job.data);
        }

        // Phase E: Async AI Generation
        if (queueName === QUEUE_NAMES.AI_GENERATION && job.name === "ai.generate") {
          const data = job.data as { generationId: string; context: AiContextInput };
          await prisma.aiGeneration.update({
            where: { id: data.generationId },
            data: { status: "PROCESSING" },
          });
          try {
            const result = await aiProvider.executeTask(data.context);
            const updated = await prisma.aiGeneration.update({
              where: { id: data.generationId },
              data: {
                status: "COMPLETED",
                provider: result.provider,
                model: result.model,
                promptVersion: result.promptVersion,
                isMock: result.isMock,
                outputData: result.output as unknown as Prisma.InputJsonValue,
                promptTokens: result.promptTokens,
                completionTokens: result.completionTokens,
                estimatedCostUsd: result.estimatedCostUsd,
                latencyMs: result.latencyMs,
              },
            });
            if (updated.createdById) {
              await prisma.notification.create({
                data: {
                  userId: updated.createdById,
                  type: "INFO",
                  title: "AI Generation Completed",
                  message: `AI task ${updated.type} completed (${updated.isMock ? "MOCK" : updated.provider}).`,
                  entityType: "ai_generation",
                  entityId: updated.id,
                },
              });
            }
            return { status: "COMPLETED", generationId: updated.id, isMock: updated.isMock };
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            await prisma.aiGeneration.update({
              where: { id: data.generationId },
              data: { status: "FAILED", errorMessage: msg },
            });
            throw error;
          }
        }

        // Phase G: Render 9:16 MP4 video from AI/Content text via FFmpeg
        if (queueName === QUEUE_NAMES.MEDIA_PROCESSING && job.name === "media.render") {
          const data = job.data as {
            mediaAssetId: string;
            localFilePath: string;
            title: string;
            hook?: string;
            scriptText?: string;
            cta?: string;
            durationSeconds?: number;
            backgroundFilePath?: string;
            videoStyle?: "story" | "infographic";
            voiceGender?: "male" | "female";
            enableBgm?: boolean;
          };
          try {
            const rendered = await mediaEngine.renderTextCardVideo({
              title: data.title,
              hook: data.hook,
              scriptText: data.scriptText,
              cta: data.cta,
              durationSeconds: data.durationSeconds ?? 12,
              outputPath: data.localFilePath,
              geminiApiKey: env.GEMINI_API_KEY,
              backgroundFilePath: data.backgroundFilePath,
              videoStyle: data.videoStyle ?? "story",
              voiceGender: data.voiceGender ?? "male",
              enableBgm: data.enableBgm ?? true,
            });
            await prisma.mediaAsset.update({
              where: { id: data.mediaAssetId },
              data: {
                processingStatus: "READY",
                sizeBytes: BigInt(rendered.sizeBytes),
                durationSeconds: rendered.durationSeconds,
                width: rendered.width,
                height: rendered.height,
                checksumSha256: rendered.checksumSha256,
                processingError: null,
                metadata: {
                  renderSource: "ffmpeg-tiktok-voiceover",
                  codec: "h264",
                  aspectRatio: "9:16",
                  hasVoiceover: rendered.hasVoiceover,
                },
              },
            });
            return {
              status: "READY",
              mediaAssetId: data.mediaAssetId,
              sizeBytes: rendered.sizeBytes,
            };
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            await prisma.mediaAsset.update({
              where: { id: data.mediaAssetId },
              data: {
                processingStatus: "FAILED",
                processingError: msg,
              },
            });
            throw error;
          }
        }

        // Phase G: Media Processing (FFmpeg / ffprobe with transparent fallback)
        if (queueName === QUEUE_NAMES.MEDIA_PROCESSING && job.name === "media.inspect") {
          const data = job.data as {
            mediaAssetId: string;
            storageKey: string;
            localFilePath: string;
          };
          await prisma.mediaAsset.update({
            where: { id: data.mediaAssetId },
            data: { processingStatus: "PROCESSING" },
          });
          const thumbKey = `thumbnails/${data.mediaAssetId}.jpg`;
          const thumbPath = path.resolve(path.dirname(data.localFilePath), "..", thumbKey);
          const inspection = await mediaEngine.inspectVideoFile(data.localFilePath, thumbPath);

          const status = inspection.ffmpegAvailable ? "READY" : "FALLBACK_METADATA_ONLY";
          await prisma.mediaAsset.update({
            where: { id: data.mediaAssetId },
            data: {
              processingStatus: status,
              durationSeconds: inspection.durationSeconds,
              width: inspection.width,
              height: inspection.height,
              thumbnailKey: inspection.thumbnailPath ? thumbKey : null,
              processingError: inspection.warnings.length > 0 ? inspection.warnings.join(" ") : null,
              metadata: {
                ffmpegAvailable: inspection.ffmpegAvailable,
                codec: inspection.codec,
                warnings: inspection.warnings,
              },
            },
          });
          return { status, mediaAssetId: data.mediaAssetId, ffmpegAvailable: inspection.ffmpegAvailable };
        }

        // Phase I: Publishing Dispatch (Idempotent, never fakes real TikTok publish)
        if (queueName === QUEUE_NAMES.PUBLISHING && job.name === "publishing.dispatch") {
          const data = job.data as { publishingJobId: string; idempotencyKey: string };
          const pubJob = await prisma.publishingJob.findUnique({
            where: { id: data.publishingJobId },
            include: { contentPost: true, socialAccount: true },
          });
          if (!pubJob) {
            return { skipped: true, reason: "PublishingJob not found" };
          }
          if (pubJob.status === "PUBLISHED" || pubJob.status === "CANCELLED") {
            return { skipped: true, reason: `Already in terminal status ${pubJob.status}` };
          }

          await prisma.publishingJob.update({
            where: { id: pubJob.id },
            data: {
              status: "PROCESSING",
              startedAt: new Date(),
              attemptCount: { increment: 1 },
            },
          });

          const eligibility = await tiktokAdapter.validatePublishingEligibility(pubJob.socialAccountId);
          if (!eligibility.eligible) {
            // Honest MANUAL_WORKFLOW handoff: never fabricate PUBLISHED status!
            await prisma.$transaction([
              prisma.publishingJob.update({
                where: { id: pubJob.id },
                data: {
                  status: "SUBMITTED",
                  mode: "MANUAL_WORKFLOW",
                  lastError: null,
                },
              }),
              prisma.publishingLog.create({
                data: {
                  publishingJobId: pubJob.id,
                  level: "INFO",
                  message:
                    "Ready for manual TikTok publication. Official Content Posting API is disabled pending audit; operator must publish using export package and confirm.",
                  metadata: { reasons: eligibility.reasons },
                },
              }),
            ]);
            return {
              status: "SUBMITTED",
              mode: "MANUAL_WORKFLOW",
              publishingJobId: pubJob.id,
            };
          }

          const publishOut = await tiktokAdapter.publish({
            internalAccountId: pubJob.socialAccountId,
            contentPostId: pubJob.contentPostId,
            mediaStorageKey: "",
            caption: pubJob.contentPost.caption ?? pubJob.contentPost.title,
            privacyLevel: (pubJob.privacyLevel as "SELF_ONLY") ?? "SELF_ONLY",
            userConsentRecorded: pubJob.userConsentRecorded,
          });

          await prisma.$transaction([
            prisma.publishingJob.update({
              where: { id: pubJob.id },
              data: {
                status: publishOut.status,
                externalPublishId: publishOut.externalPublishId,
                lastError: publishOut.status === "FAILED" ? publishOut.message : null,
              },
            }),
            prisma.publishingLog.create({
              data: {
                publishingJobId: pubJob.id,
                level: publishOut.status === "FAILED" ? "ERROR" : "INFO",
                message: publishOut.message,
              },
            }),
          ]);
          return { status: publishOut.status, publishingJobId: pubJob.id };
        }

        return processQueueJob(queueName, job.name, job.data);
      },
      {
        connection,
        concurrency: QUEUE_CONCURRENCY[queueName],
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
    concurrency: QUEUE_CONCURRENCY,
  });

  let shuttingDown = false;
  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    logWorker("info", `Received ${signal}; shutting down workers gracefully...`);

    await Promise.allSettled(workers.map((w) => w.close()));
    await prisma.$disconnect().catch(() => undefined);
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
