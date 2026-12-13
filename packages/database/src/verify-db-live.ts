import { createPrismaClient } from "./index.js";

const REQUIRED_TABLES = [
  "users",
  "roles",
  "user_roles",
  "niches",
  "content_pillars",
  "social_accounts",
  "content_posts",
  "media_assets",
  "publishing_jobs",
  "publishing_logs",
  "audit_logs",
] as const;

async function main(): Promise<void> {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error("DATABASE_URL environment variable is required");
  }

  const prisma = createPrismaClient(databaseUrl);

  try {
    const versionRows = await prisma.$queryRaw<Array<{ version: string }>>`SELECT version()`;
    const pgVersion = versionRows[0]?.version ?? "unknown";

    const tableRows = await prisma.$queryRaw<Array<{ table_name: string }>>`
      SELECT table_name
      FROM information_schema.tables
      WHERE table_schema = 'public'
      ORDER BY table_name
    `;

    const existingTables = new Set(tableRows.map((row) => row.table_name));
    const missingTables = REQUIRED_TABLES.filter((table) => !existingTables.has(table));

    if (missingTables.length > 0) {
      throw new Error(`Missing required tables: ${missingTables.join(", ")}`);
    }

    const [userCount, accountCount, postCount, jobCount] = await Promise.all([
      prisma.user.count(),
      prisma.socialAccount.count(),
      prisma.contentPost.count(),
      prisma.publishingJob.count(),
    ]);

    process.stdout.write(
      `${JSON.stringify(
        {
          status: "PASSED",
          postgresqlVersion: pgVersion,
          verifiedTablesCount: REQUIRED_TABLES.length,
          tables: REQUIRED_TABLES,
          sampleCounts: {
            users: userCount,
            socialAccounts: accountCount,
            contentPosts: postCount,
            publishingJobs: jobCount,
          },
        },
        null,
        2,
      )}\n`,
    );
  } finally {
    await prisma.$disconnect();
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
