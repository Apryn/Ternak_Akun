import { Module } from "@nestjs/common";
import { APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";
import { GlobalExceptionFilter } from "./common/global-exception.filter";
import { ResponseEnvelopeInterceptor } from "./common/response-envelope.interceptor";
import { AuditModule } from "./modules/audit/audit.module";
import { ConfigModule } from "./modules/config/config.module";
import { DatabaseModule } from "./modules/database/database.module";
import { HealthModule } from "./modules/health/health.module";
import { QueueModule } from "./modules/queue/queue.module";

@Module({
  imports: [ConfigModule, DatabaseModule, QueueModule, AuditModule, HealthModule],
  providers: [
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseEnvelopeInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule {}
