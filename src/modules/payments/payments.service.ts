import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { v4 as uuidv4 } from 'uuid';
import { PaymentEntity } from '../../database/entities/payment.entity';
import { OutboxEventEntity, OutboxStatus } from '../../database/entities/outbox-event.entity';
import { PaymentAttemptEntity } from '../../database/entities/payment-attempt.entity';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentResponseDto } from './dto/payment-response.dto';
import { PaymentStatus, ALLOWED_TRANSITIONS } from './enums/payment-status.enum';
import { PaymentEventType } from './enums/payment-event.enum';
import { PaymentStateMachine } from './state-machine/payment.state-machine';
import { IdempotencyService } from '../idempotency/idempotency.service';
import { AuditService } from '../audit/audit.service';
import { GatewayFactory } from '../gateway/gateway.factory';
import { PaymentNotFoundException } from '../../common/exceptions/payment.exception';
import { ConfigService } from '../../config/config.service';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    @InjectRepository(PaymentEntity)
    private readonly paymentsRepo: Repository<PaymentEntity>,
    @InjectRepository(OutboxEventEntity)
    private readonly outboxRepo: Repository<OutboxEventEntity>,
    @InjectRepository(PaymentAttemptEntity)
    private readonly attemptsRepo: Repository<PaymentAttemptEntity>,
    private readonly dataSource: DataSource,
    private readonly stateMachine: PaymentStateMachine,
    private readonly idempotencyService: IdempotencyService,
    private readonly auditService: AuditService,
    private readonly gatewayFactory: GatewayFactory,
    private readonly cfg: ConfigService,
  ) {}

  async createPayment(dto: CreatePaymentDto, correlationId?: string): Promise<PaymentResponseDto> {
    // 1. Check idempotency — return cached response if key already exists
    const cached = await this.idempotencyService.findCached(dto.idempotency_key, dto.app_id);
    if (cached) {
      this.logger.log({ idempotencyKey: dto.idempotency_key }, 'Returning cached payment response');
      return cached as PaymentResponseDto;
    }

    // 2. Lock on the idempotency key to prevent concurrent duplicate creation
    await this.idempotencyService.lock(dto.idempotency_key);

    const gateway = this.gatewayFactory.getGateway('iveri');
    const expiryHours = this.cfg.get<number>('PAYMENT_EXPIRY_HOURS') ?? 24;

    return this.dataSource.transaction(async (manager) => {
      // 3. Initialize payment record
      const payment = manager.create(PaymentEntity, {
        id: uuidv4(),
        app_id: dto.app_id,
        merchant_id: dto.merchant_id,
        customer_id: dto.customer_id,
        reference_id: dto.reference_id,
        amount: dto.amount,
        currency: dto.currency,
        status: PaymentStatus.CREATED,
        gateway_name: 'iveri',
        idempotency_key: dto.idempotency_key,
        metadata: dto.metadata,
        cardholder_name: dto.cardholder_name,
        cardholder_email: dto.cardholder_email,
        order_description: dto.order_description,
        expires_at: new Date(Date.now() + expiryHours * 60 * 60 * 1000),
      });

      await manager.save(PaymentEntity, payment);

      // 4. Request payment link from gateway
      const startTime = Date.now();
      let gatewayResult: Awaited<ReturnType<typeof gateway.createPaymentLink>>;
      try {
        gatewayResult = await gateway.createPaymentLink({
          paymentId: payment.id,
          merchantReference: payment.reference_id,
          amount: dto.amount,
          currency: dto.currency,
          cardholderName: dto.cardholder_name,
          cardholderEmail: dto.cardholder_email,
          orderDescription: dto.order_description,
          metadata: dto.metadata,
        });
      } catch (err) {
        this.logger.error({ err, paymentId: payment.id }, 'Gateway payment link creation failed');
        // Record the attempt
        await manager.save(PaymentAttemptEntity, manager.create(PaymentAttemptEntity, {
          payment,
          attempt_type: 'create_payment_link',
          status: 'failed',
          error_message: err instanceof Error ? err.message : String(err),
          duration_ms: Date.now() - startTime,
        }));
        throw err;
      }

      // 5. Update payment with gateway data
      payment.gateway_transaction_id = gatewayResult.gatewayTransactionId;
      payment.gateway_request_id = gatewayResult.gatewayRequestId;
      payment.payment_url = gatewayResult.paymentUrl;
      await manager.save(PaymentEntity, payment);

      // 6. Record attempt
      await manager.save(PaymentAttemptEntity, manager.create(PaymentAttemptEntity, {
        payment,
        attempt_type: 'create_payment_link',
        status: 'success',
        response_payload: { gatewayResult },
        duration_ms: Date.now() - startTime,
      }));

      // 7. Write outbox event in the SAME transaction
      const outboxEvent = manager.create(OutboxEventEntity, {
        aggregate_id: payment.id,
        aggregate_type: 'Payment',
        event_type: PaymentEventType.PAYMENT_CREATED,
        payload: {
          paymentId: payment.id,
          appId: payment.app_id,
          merchantId: payment.merchant_id,
          referenceId: payment.reference_id,
          amount: payment.amount,
          currency: payment.currency,
          status: payment.status,
          correlationId,
        },
        status: OutboxStatus.PENDING,
      });
      await manager.save(OutboxEventEntity, outboxEvent);

      this.logger.log({ paymentId: payment.id, correlationId }, 'Payment created successfully');

      const response = this.toResponseDto(payment);

      // 8. Store idempotency response (outside transaction, best-effort)
      this.idempotencyService
        .storeResponse(dto.idempotency_key, dto.app_id, payment.id, response as unknown as Record<string, unknown>)
        .catch((err) => this.logger.warn({ err }, 'Failed to store idempotency response'));

      return response;
    });
  }

  async findById(id: string): Promise<PaymentResponseDto> {
    const payment = await this.paymentsRepo.findOne({ where: { id } });
    if (!payment) throw new PaymentNotFoundException(id);
    return this.toResponseDto(payment);
  }

  async findByReferenceId(referenceId: string): Promise<PaymentResponseDto> {
    const payment = await this.paymentsRepo.findOne({ where: { reference_id: referenceId } });
    if (!payment) throw new PaymentNotFoundException(referenceId);
    return this.toResponseDto(payment);
  }

  async updateStatus(
    paymentId: string,
    newStatus: PaymentStatus,
    options: {
      gatewayTransactionId?: string;
      failureReason?: string;
      correlationId?: string;
      auditMetadata?: Record<string, unknown>;
    } = {},
  ): Promise<PaymentEntity> {
    return this.dataSource.transaction(async (manager) => {
      const payment = await manager.findOne(PaymentEntity, {
        where: { id: paymentId },
        lock: { mode: 'pessimistic_write' },
      });

      if (!payment) throw new PaymentNotFoundException(paymentId);

      this.stateMachine.assertTransition(payment.status, newStatus);

      const fromStatus = payment.status;
      payment.status = newStatus;

      if (options.gatewayTransactionId) {
        payment.gateway_transaction_id = options.gatewayTransactionId;
      }
      if (options.failureReason) {
        payment.failure_reason = options.failureReason;
      }

      await manager.save(PaymentEntity, payment);

      // Write outbox event
      const eventType = this.resolveEventType(newStatus);
      const outboxEvent = manager.create(OutboxEventEntity, {
        aggregate_id: payment.id,
        aggregate_type: 'Payment',
        event_type: eventType,
        payload: {
          paymentId: payment.id,
          appId: payment.app_id,
          merchantId: payment.merchant_id,
          referenceId: payment.reference_id,
          amount: payment.amount,
          currency: payment.currency,
          fromStatus,
          toStatus: newStatus,
          gatewayTransactionId: payment.gateway_transaction_id,
          failureReason: payment.failure_reason,
          correlationId: options.correlationId,
          ...options.auditMetadata,
        },
        status: OutboxStatus.PENDING,
      });
      await manager.save(OutboxEventEntity, outboxEvent);

      // Audit log
      await this.auditService.log(
        {
          paymentId: payment.id,
          eventType: `payment.status.${newStatus.toLowerCase()}`,
          fromStatus,
          toStatus: newStatus,
          metadata: options.auditMetadata,
          correlationId: options.correlationId,
        },
        manager,
      );

      this.logger.log(
        { paymentId, fromStatus, toStatus: newStatus, correlationId: options.correlationId },
        'Payment status updated',
      );

      return payment;
    });
  }

  private resolveEventType(status: PaymentStatus): PaymentEventType {
    const map: Record<PaymentStatus, PaymentEventType> = {
      [PaymentStatus.CREATED]: PaymentEventType.PAYMENT_CREATED,
      [PaymentStatus.SUCCESS]: PaymentEventType.PAYMENT_SUCCESS,
      [PaymentStatus.FAILED]: PaymentEventType.PAYMENT_FAILED,
      [PaymentStatus.PENDING]: PaymentEventType.PAYMENT_PENDING,
      [PaymentStatus.EXPIRED]: PaymentEventType.PAYMENT_EXPIRED,
      [PaymentStatus.REVERSED]: PaymentEventType.PAYMENT_REVERSED,
      [PaymentStatus.UNKNOWN]: PaymentEventType.PAYMENT_PENDING,
    };
    return map[status] ?? PaymentEventType.PAYMENT_PENDING;
  }

  private toResponseDto(payment: PaymentEntity): PaymentResponseDto {
    return {
      id: payment.id,
      app_id: payment.app_id,
      merchant_id: payment.merchant_id,
      customer_id: payment.customer_id,
      reference_id: payment.reference_id,
      amount: Number(payment.amount),
      currency: payment.currency,
      status: payment.status,
      gateway_name: payment.gateway_name,
      gateway_transaction_id: payment.gateway_transaction_id,
      payment_url: payment.payment_url,
      idempotency_key: payment.idempotency_key,
      failure_reason: payment.failure_reason,
      metadata: payment.metadata,
      created_at: payment.created_at,
      updated_at: payment.updated_at,
    };
  }
}
