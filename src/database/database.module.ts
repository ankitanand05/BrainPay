import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppConfigModule } from '../config/config.module';
import { ConfigService } from '../config/config.service';
import { PaymentEntity } from './entities/payment.entity';
import { PaymentAttemptEntity } from './entities/payment-attempt.entity';
import { WebhookLogEntity } from './entities/webhook-log.entity';
import { IdempotencyKeyEntity } from './entities/idempotency-key.entity';
import { OutboxEventEntity } from './entities/outbox-event.entity';
import { AuditLogEntity } from './entities/audit-log.entity';
import { AppConfigEntity } from './entities/app-config.entity';

export const ALL_ENTITIES = [
  PaymentEntity,
  PaymentAttemptEntity,
  WebhookLogEntity,
  IdempotencyKeyEntity,
  OutboxEventEntity,
  AuditLogEntity,
  AppConfigEntity,
];

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [AppConfigModule],
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'postgres',
        host: cfg.getOrThrow('DB_HOST'),
        port: cfg.get<number>('DB_PORT') ?? 5432,
        username: cfg.getOrThrow('DB_USERNAME'),
        password: cfg.getOrThrow('DB_PASSWORD'),
        database: cfg.getOrThrow('DB_DATABASE'),
        ssl: cfg.get<boolean>('DB_SSL') ? { rejectUnauthorized: false } : false,
        entities: ALL_ENTITIES,
        migrations: ['dist/database/migrations/*.js'],
        migrationsRun: false,
        synchronize: cfg.get<boolean>('DB_SYNCHRONIZE') ?? false,
        logging: cfg.get<boolean>('DB_LOGGING') ?? false,
        extra: {
          max: 20,
          idleTimeoutMillis: 30000,
          connectionTimeoutMillis: 5000,
        },
      }),
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
