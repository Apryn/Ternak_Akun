import { PrismaClient, type Prisma } from "@prisma/client";

export { PrismaClient, type Prisma };

const globalForPrisma = globalThis as unknown as {
  __ternakAkunPrisma?: PrismaClient;
};

export function createPrismaClient(databaseUrl?: string): PrismaClient {
  return new PrismaClient({
    datasources: databaseUrl ? { db: { url: databaseUrl } } : undefined,
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });
}

export function getPrismaClient(databaseUrl?: string): PrismaClient {
  if (!globalForPrisma.__ternakAkunPrisma) {
    globalForPrisma.__ternakAkunPrisma = createPrismaClient(databaseUrl);
  }
  return globalForPrisma.__ternakAkunPrisma;
}
