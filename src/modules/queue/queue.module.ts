import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { WebhookProducer } from './producers/webhook.producer';
import { WebhookConsumer } from './consumers/webhook.consumer';
import { WebhookLogEntity } from '../../database/entities/webhook-log.entity';
import { PaymentEntity } from '../../database/entities/payment.entity';
import { OutboxEventEntity } from '../../database/entities/outbox-event.entity';
import { PaymentAttemptEntity } from '../../database/entities/payment-attempt.entity';
import { GatewayModule } from '../gateway/gateway.module';
import { PaymentsModule } from '../payments/payments.module';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([WebhookLogEntity, PaymentEntity, OutboxEventEntity, PaymentAttemptEntity]),
    GatewayModule,
    forwardRef(() => PaymentsModule),
    AuditModule,
  ],
  providers: [WebhookProducer, WebhookConsumer],
  exports: [WebhookProducer],
})
export class QueueModule {}
