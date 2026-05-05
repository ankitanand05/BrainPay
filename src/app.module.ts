import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { ConfigModule as NestConfigModule } from '@nestjs/config';
import { AppConfigModule } from './config/config.module';
import { ConfigService } from './config/config.service';
import { DatabaseModule } from './database/database.module';
import { RedisModule } from './infrastructure/redis/redis.module';
import { RabbitMQModule } from './infrastructure/rabbitmq/rabbitmq.module';
import { AuthModule } from './modules/auth/auth.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { WebhooksModule } from './modules/webhooks/webhooks.module';
import { GatewayModule } from './modules/gateway/gateway.module';
import { IdempotencyModule } from './modules/idempotency/idempotency.module';
import { OutboxModule } from './modules/outbox/outbox.module';
import { QueueModule } from './modules/queue/queue.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { AuditModule } from './modules/audit/audit.module';
import { HealthModule } from './modules/health/health.module';

@Module({
  imports: [
    LoggerModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        pinoHttp: {
          level: cfg.get('LOG_LEVEL') ?? 'info',
          transport:
            cfg.get('NODE_ENV') !== 'production'
              ? { target: 'pino-pretty', options: { colorize: true, singleLine: true } }
              : undefined,
          redact: ['req.headers["x-api-key"]', 'req.headers.authorization'],
          customProps: () => ({ service: 'brainpay-collection' }),
          autoLogging: { ignore: (req) => req.url === '/health/live' },
        },
      }),
    }),
    AppConfigModule,
    DatabaseModule,
    RedisModule,
    RabbitMQModule,
    AuthModule,
    IdempotencyModule,
    AuditModule,
    GatewayModule,
    QueueModule,
    OutboxModule,
    NotificationsModule,
    PaymentsModule,
    WebhooksModule,
    HealthModule,
  ],
})
export class AppModule {}
