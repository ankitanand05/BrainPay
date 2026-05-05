import { DataSource, Repository } from 'typeorm';
import { PaymentEntity } from '../../database/entities/payment.entity';
import { OutboxEventEntity } from '../../database/entities/outbox-event.entity';
import { PaymentAttemptEntity } from '../../database/entities/payment-attempt.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentResponseDto } from './dto/payment-response.dto';
import { PaymentStatus } from './enums/payment-status.enum';
import { PaymentStateMachine } from './state-machine/payment.state-machine';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { AuditService } from '../audit/audit.service';
import { GatewayFactory } from '../gateway/gateway.factory';
import { ConfigService } from '../../config/config.service';
export declare class PaymentsService {
    private readonly paymentsRepo;
    private readonly outboxRepo;
    private readonly attemptsRepo;
    private readonly dataSource;
    private readonly stateMachine;
    private readonly idempotencyService;
    private readonly auditService;
    private readonly gatewayFactory;
    private readonly cfg;
    private readonly logger;
    constructor(paymentsRepo: Repository<PaymentEntity>, outboxRepo: Repository<OutboxEventEntity>, attemptsRepo: Repository<PaymentAttemptEntity>, dataSource: DataSource, stateMachine: PaymentStateMachine, idempotencyService: IdempotencyService, auditService: AuditService, gatewayFactory: GatewayFactory, cfg: ConfigService);
    createPayment(dto: CreatePaymentDto, correlationId?: string): Promise<PaymentResponseDto>;
    findById(id: string): Promise<PaymentResponseDto>;
    findByReferenceId(referenceId: string): Promise<PaymentResponseDto>;
    updateStatus(paymentId: string, newStatus: PaymentStatus, options?: {
        gatewayTransactionId?: string;
        failureReason?: string;
        correlationId?: string;
        auditMetadata?: Record<string, unknown>;
    }): Promise<PaymentEntity>;
    private resolveEventType;
    private toResponseDto;
}
