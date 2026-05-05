import { Module, forwardRef } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { PaymentStateMachine } from './state-machine/payment.state-machine';
import { PaymentEntity } from '../../database/entities/payment.entity';
import { OutboxEventEntity } from '../../database/entities/outbox-event.entity';
import { PaymentAttemptEntity } from '../../database/entities/payment-attempt.entity';
import { AuditLogEntity } from '../../database/entities/audit-log.entity';
import { IdempotencyModule } from '../idempotency/idempotency.module';
import { AuditModule } from '../audit/audit.module';
import { GatewayModule } from '../gateway/gateway.module';
import { AuthModule } from '../auth/auth.module';
import { QueueModule } from '../queue/queue.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([PaymentEntity, OutboxEventEntity, PaymentAttemptEntity, AuditLogEntity]),
    IdempotencyModule,
    AuditModule,
    GatewayModule,
    AuthModule,
    forwardRef(() => QueueModule),
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService, PaymentStateMachine],
  exports: [PaymentsService, PaymentStateMachine],
})
export class PaymentsModule {}
