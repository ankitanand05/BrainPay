import { PaymentEntity } from './entities/payment.entity';
import { PaymentAttemptEntity } from './entities/payment-attempt.entity';
import { WebhookLogEntity } from './entities/webhook-log.entity';
import { IdempotencyKeyEntity } from './entities/idempotency-key.entity';
import { OutboxEventEntity } from './entities/outbox-event.entity';
import { AuditLogEntity } from './entities/audit-log.entity';
import { AppConfigEntity } from './entities/app-config.entity';
export declare const ALL_ENTITIES: (typeof PaymentAttemptEntity | typeof PaymentEntity | typeof WebhookLogEntity | typeof IdempotencyKeyEntity | typeof OutboxEventEntity | typeof AuditLogEntity | typeof AppConfigEntity)[];
export declare class DatabaseModule {
}
