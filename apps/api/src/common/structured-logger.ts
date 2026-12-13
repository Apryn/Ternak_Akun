import { LoggerService } from "@nestjs/common";
import { redactSecrets } from "@ternak-akun/config";

type LogLevel = "debug" | "info" | "warn" | "error";

const LEVEL_PRIORITY: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

export class StructuredLogger implements LoggerService {
  private readonly minLevel: LogLevel;

  constructor(minLevel: LogLevel = "info") {
    this.minLevel = minLevel;
  }

  private emit(level: LogLevel, message: unknown, context?: string, meta?: unknown): void {
    if (LEVEL_PRIORITY[level] < LEVEL_PRIORITY[this.minLevel]) {
      return;
    }

    const formattedMessage =
      typeof message === "string"
        ? message
        : message instanceof Error
          ? message.message
          : JSON.stringify(message);

    const entry = redactSecrets({
      timestamp: new Date().toISOString(),
      level,
      service: "ternak-akun-api",
      context: context ?? "Application",
      message: formattedMessage,
      ...(meta !== undefined ? { meta } : {}),
    });

    const line = JSON.stringify(entry);
    if (level === "error") {
      process.stderr.write(`${line}\n`);
    } else {
      process.stdout.write(`${line}\n`);
    }
  }

  log(message: unknown, context?: string): void {
    this.emit("info", message, context);
  }

  error(message: unknown, trace?: string, context?: string): void {
    this.emit("error", message, context, trace ? { trace } : undefined);
  }

  warn(message: unknown, context?: string): void {
    this.emit("warn", message, context);
  }

  debug(message: unknown, context?: string): void {
    this.emit("debug", message, context);
  }

  verbose(message: unknown, context?: string): void {
    this.emit("debug", message, context);
  }
}
