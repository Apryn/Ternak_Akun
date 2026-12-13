import { redactSecrets } from "@ternak-akun/config";

export type WorkerLogLevel = "debug" | "info" | "warn" | "error";

export function logWorker(
  level: WorkerLogLevel,
  message: string,
  meta?: Record<string, unknown>,
): void {
  const entry = redactSecrets({
    timestamp: new Date().toISOString(),
    level,
    service: "ternak-akun-worker",
    message,
    ...(meta ? { meta } : {}),
  });
  const line = `${JSON.stringify(entry)}\n`;
  if (level === "error") {
    process.stderr.write(line);
  } else {
    process.stdout.write(line);
  }
}
