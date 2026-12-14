import crypto from "node:crypto";
import { createPrismaClient } from "./index.js";

const CANONICAL_ROLES = [
  {
    name: "SUPER_ADMIN",
    description: "Full administrative access across all users, roles, accounts, settings, and audit logs.",
  },
  {
    name: "ADMIN",
    description: "Manages accounts, niches, strategies, content approvals, publishing workflows, and team operators.",
  },
  {
    name: "OPERATOR",
    description: "Creates and edits content, runs AI generation, uploads media, and manages assigned schedules.",
  },
  {
    name: "VIEWER",
    description: "Read-only access to dashboard, content library, calendar, analytics, and account health.",
  },
] as const;

async function hashScryptPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString("hex");
  const derivedKey = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(password, salt, 64, { N: 16384, r: 8, p: 1 }, (err, key) => {
      if (err) reject(err);
      else resolve(key);
    });
  });
  return `scrypt$16384$8$1$${salt}$${derivedKey.toString("hex")}`;
}

export async function runSeed(): Promise<{
  rolesSeeded: number;
  adminEmail: string;
  settingsSeeded: number;
}> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is required to seed database");
  }

  const prisma = createPrismaClient(databaseUrl);

  try {
    // 1. Seed canonical roles idempotently
    for (const role of CANONICAL_ROLES) {
      await prisma.role.upsert({
        where: { name: role.name },
        update: { description: role.description },
        create: { name: role.name, description: role.description },
      });
    }

    // 2. Seed initial Super Admin account (dev-only default password if SEED_ADMIN_PASSWORD not set)
    const adminEmail = (process.env.SEED_ADMIN_EMAIL || "admin@aargroup.local").toLowerCase();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || "AdminTernak2026!";

    const superAdminRole = await prisma.role.findUniqueOrThrow({
      where: { name: "SUPER_ADMIN" },
    });

    let adminUser = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (!adminUser) {
      const passwordHash = await hashScryptPassword(adminPassword);
      adminUser = await prisma.user.create({
        data: {
          email: adminEmail,
          fullName: "AAR Super Admin",
          organizationName: "AAR Group",
          passwordHash,
          isActive: true,
        },
      });
    }

    await prisma.userRole.upsert({
      where: {
        userId_roleId: {
          userId: adminUser.id,
          roleId: superAdminRole.id,
        },
      },
      update: {},
      create: {
        userId: adminUser.id,
        roleId: superAdminRole.id,
      },
    });

    await prisma.notificationPreference.upsert({
      where: { userId: adminUser.id },
      update: {},
      create: {
        userId: adminUser.id,
        inAppEnabled: true,
        publishingAlerts: true,
        approvalAlerts: true,
        authExpiryAlerts: true,
        aiCompletionAlerts: true,
      },
    });

    // 3. Seed default system settings idempotently
    const defaultSettings = [
      {
        key: "general.timezone",
        category: "general",
        value: { timezone: "Asia/Jakarta", organization: "AAR Group" },
      },
      {
        key: "ai.provider",
        category: "ai",
        value: {
          activeProvider: process.env.GEMINI_API_KEY ? "gemini" : "mock-ai-provider",
          defaultModel: "gemini-2.5-flash",
          timeoutMs: 25000,
          maxRetries: 2,
          rateLimitPerMinute: 30,
        },
      },
      {
        key: "storage.config",
        category: "storage",
        value: {
          driver: process.env.S3_ENDPOINT ? "s3" : "local-disk",
          maxUploadMb: 250,
          allowedVideoMimeTypes: ["video/mp4", "video/quicktime", "video/webm"],
          allowedImageMimeTypes: ["image/jpeg", "image/png", "image/webp"],
        },
      },
      {
        key: "platform.tiktok",
        category: "platform",
        value: {
          publishingMode: "MANUAL_WORKFLOW",
          officialApiAuditApproved: false,
          note: "Real TikTok publishing remains disabled until official TikTok for Developers Content Posting API audit & OAuth consent are approved.",
        },
      },
      {
        key: "queue.concurrency",
        category: "queue",
        value: {
          aiGeneration: 2,
          mediaProcessing: 1,
          contentScheduling: 2,
          publishing: 2,
          analyticsSync: 2,
        },
      },
    ];

    for (const setting of defaultSettings) {
      await prisma.systemSetting.upsert({
        where: { key: setting.key },
        update: {},
        create: {
          key: setting.key,
          category: setting.category,
          value: setting.value,
          isSensitive: false,
          updatedById: adminUser.id,
        },
      });
    }

    return {
      rolesSeeded: CANONICAL_ROLES.length,
      adminEmail,
      settingsSeeded: defaultSettings.length,
    };
  } finally {
    await prisma.$disconnect();
  }
}

if (process.argv[1]?.endsWith("seed.js") || process.argv[1]?.endsWith("seed.ts")) {
  runSeed()
    .then((result) => {
      process.stdout.write(`${JSON.stringify({ status: "SEEDED", ...result }, null, 2)}\n`);
    })
    .catch((err) => {
      process.stderr.write(
        `${JSON.stringify({ status: "FAILED", error: err instanceof Error ? err.message : String(err) })}\n`,
      );
      process.exit(1);
    });
}
