import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { StructuredLogger } from "./common/structured-logger";
import { AppConfigService } from "./modules/config/config.service";

async function bootstrap(): Promise<void> {
  const logger = new StructuredLogger(
    (process.env.LOG_LEVEL as "debug" | "info" | "warn" | "error") ?? "info",
  );

  const app = await NestFactory.create(AppModule, {
    logger,
  });

  const config = app.get(AppConfigService);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );
  app.enableCors({
    origin: config.corsOrigins,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "x-request-id"],
  });

  app.enableShutdownHooks();

  const swaggerConfig = new DocumentBuilder()
    .setTitle("TERNAK AKUN API")
    .setDescription(
      "AAR Group Internal Multi-Account TikTok Content Automation Platform — Sprint 0 Foundation API",
    )
    .setVersion("0.1.0")
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup("docs", app, document);

  const port = config.env.API_PORT;
  await app.listen(port);
  logger.log(`TERNAK AKUN API listening on http://localhost:${port} (Swagger: /docs)`, "Bootstrap");
}

bootstrap().catch((error) => {
  process.stderr.write(
    `${JSON.stringify({
      timestamp: new Date().toISOString(),
      level: "error",
      service: "ternak-akun-api",
      message: error instanceof Error ? error.message : String(error),
    })}\n`,
  );
  process.exit(1);
});
