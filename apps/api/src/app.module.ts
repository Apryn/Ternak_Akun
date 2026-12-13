import { Module, type MiddlewareConsumer, type NestModule } from "@nestjs/common";
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from "@nestjs/core";
import { GlobalExceptionFilter } from "./common/global-exception.filter";
import { RateLimitMiddleware } from "./common/rate-limit.middleware";
import { ResponseEnvelopeInterceptor } from "./common/response-envelope.interceptor";
import { AccountsModule } from "./modules/accounts/accounts.module";
import { AiModule } from "./modules/ai/ai.module";
import { AnalyticsModule } from "./modules/analytics/analytics.module";
import { AuditModule } from "./modules/audit/audit.module";
import { JwtAuthGuard } from "./modules/auth/auth.guard";
import { AuthModule } from "./modules/auth/auth.module";
import { ConfigModule } from "./modules/config/config.module";
import { ContentModule } from "./modules/content/content.module";
import { DashboardModule } from "./modules/dashboard/dashboard.module";
import { DatabaseModule } from "./modules/database/database.module";
import { GovernanceModule } from "./modules/governance/governance.module";
import { HealthModule } from "./modules/health/health.module";
import { MediaModule } from "./modules/media/media.module";
import { PublishingModule } from "./modules/publishing/publishing.module";
import { QueueModule } from "./modules/queue/queue.module";
import { StrategyModule } from "./modules/strategy/strategy.module";
import { UsersModule } from "./modules/users/users.module";

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    QueueModule,
    AuditModule,
    AuthModule,
    HealthModule,
    UsersModule,
    DashboardModule,
    AccountsModule,
    StrategyModule,
    AiModule,
    ContentModule,
    MediaModule,
    PublishingModule,
    AnalyticsModule,
    GovernanceModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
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
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RateLimitMiddleware).forRoutes("*");
  }
}
