import { z } from "zod";
import { config as loadDotenv } from "dotenv";
import path from "node:path";

const optionalNonEmpty = z
  .string()
  .optional()
  .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined));

export const nodeEnvSchema = z.enum(["development", "test", "production"]).default("development");

export const logLevelSchema = z.enum(["debug", "info", "warn", "error"]).default("info");

export const serverEnvSchema = z
  .object({
    NODE_ENV: nodeEnvSchema,
    LOG_LEVEL: logLevelSchema,

    // Core local infrastructure
    DATABASE_URL: z
      .string()
      .min(1, "DATABASE_URL is required")
      .refine(
        (val) => val.startsWith("postgresql://") || val.startsWith("postgres://"),
        "DATABASE_URL must be a valid PostgreSQL connection string",
      ),
    REDIS_URL: z
      .string()
      .min(1, "REDIS_URL is required")
      .refine(
        (val) => val.startsWith("redis://") || val.startsWith("rediss://"),
        "REDIS_URL must be a valid Redis connection string",
      ),

    // Application URLs
    APP_URL: z.string().url().default("http://localhost:3000"),
    API_URL: z.string().url().default("http://localhost:4000"),
    API_PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    CORS_ORIGINS: z.string().default("http://localhost:3000"),

    // Security & Cryptography (optional in dev/test Sprint 0, mandatory in production)
    JWT_SECRET: optionalNonEmpty,
    ENCRYPTION_KEY: optionalNonEmpty,

    // External providers (optional during Sprint 0)
    GEMINI_API_KEY: optionalNonEmpty,
    S3_ENDPOINT: optionalNonEmpty,
    S3_BUCKET: optionalNonEmpty,
    S3_ACCESS_KEY: optionalNonEmpty,
    S3_SECRET_KEY: optionalNonEmpty,
    TIKTOK_CLIENT_KEY: optionalNonEmpty,
    TIKTOK_CLIENT_SECRET: optionalNonEmpty,
  })
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === "production") {
      if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["JWT_SECRET"],
          message: "JWT_SECRET must be at least 32 characters in production",
        });
      }
      if (!env.ENCRYPTION_KEY || env.ENCRYPTION_KEY.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["ENCRYPTION_KEY"],
          message: "ENCRYPTION_KEY must be at least 32 characters in production",
        });
      }
    }
  });

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export class EnvValidationError extends Error {
  public readonly issues: Array<{ path: string; message: string }>;

  constructor(issues: Array<{ path: string; message: string }>) {
    const summary = issues.map((i) => `  - ${i.path || "root"}: ${i.message}`).join("\n");
    super(`Environment configuration validation failed:\n${summary}`);
    this.name = "EnvValidationError";
    this.issues = issues;
  }
}

export function loadEnvFiles(cwd: string = process.cwd()): void {
  // Attempt to load root .env as well as current package .env without overriding existing process.env
  loadDotenv({ path: path.resolve(cwd, ".env") });
  loadDotenv({ path: path.resolve(cwd, "../../.env") });
}

export function validateServerEnv(rawEnv: Record<string, string | undefined> = process.env): ServerEnv {
  const result = serverEnvSchema.safeParse(rawEnv);
  if (!result.success) {
    const issues = result.error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
    throw new EnvValidationError(issues);
  }
  return result.data;
}

export function getCorsOrigins(env: Pick<ServerEnv, "CORS_ORIGINS">): string[] {
  return env.CORS_ORIGINS.split(",")
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
}
