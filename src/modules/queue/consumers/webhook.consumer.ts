import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as amqplib from 'amqplib';
import { RabbitMQService, QueueMessage } from '../../../infrastructure/rabbitmq/rabbitmq.service';
import { RedisService } from '../../../infrastructure/redis/redis.service';
import { ConfigService } from '../../../config/config.service';
import { WebhookLogEntity } from '../../../database/entities/webhook-log.entity';
import { PaymentEntity } from '../../../database/entities/payment.entity';
import { GatewayFactory } from '../../gateway/gateway.factory';
import { PaymentsService } from '../../payments/payments.service';
import { PaymentStateMachine } from '../../payments/state-machine/payment.state-machine';
import { WebhookJobPayload } from '../producers/webhook.producer';
import { PaymentStatus } from '../../payments/enums/payment-status.enum';

@Injectable()
export class WebhookConsumer implements OnModuleInit {
  private readonly logger = new Logger(WebhookConsumer.name);
  private readonly maxRetries: number;
  private readonly retryDelays: number[];
  private readonly lockTtlMs: number;

  constructor(
    private readonly rabbitmq: RabbitMQService,
    private readonly redis: RedisService,
    private readonly cfg: ConfigService,
    @InjectRepository(WebhookLogEntity)
    private readonly webhookLogRepo: Repository<WebhookLogEntity>,
    @InjectRepository(PaymentEntity)
    private readonly paymentsRepo: Repository<PaymentEntity>,
    private readonly gatewayFactory: GatewayFactory,
    private readonly paymentsService: PaymentsService,
    private readonly stateMachine: PaymentStateMachine,
  ) {
    this.maxRetries = this.cfg.get<number>('RABBITMQ_MAX_RETRIES') ?? 3;
    this.retryDelays = (this.cfg.get('RABBITMQ_RETRY_DELAYS') ?? '5000,15000,60000')
      .split(',')
      .map(Number);
    this.lockTtlMs = this.cfg.get<number>('REDIS_LOCK_TTL') ?? 30000;
  }

  async onModuleInit() {
    const queue = this.cfg.get('RABBITMQ_WEBHOOK_QUEUE');
    const recheckQueue = this.cfg.get('RABBITMQ_RECHECK_QUEUE');

    await this.rabbitmq.consumeWithManualAck(queue, this.handleWebhookMessage.bind(this));
    await this.rabbitmq.consumeWithManualAck(recheckQueue, this.handleRecheckMessage.bind(this));

    this.logger.log({ queue, recheckQueue }, 'Webhook consumers started');
  }

  private async handleWebhookMessage(
    msg: amqplib.ConsumeMessage,
    ack: () => void,
    nack: (requeue: boolean) => void,
  ): Promise<void> {
    const envelope = this.rabbitmq.parseMessage<WebhookJobPayload>(msg);
    const { data, attempt = 1, correlationId } = envelope;
    const { webhookLogId, gatewayName, rawPayload } = data;

    this.logger.debug({ webhookLogId, attempt, correlationId }, 'Processing webhook message');

    // Acquire distributed lock to prevent concurrent processing of same webhook
    const lockToken = await this.redis.acquireLock(`webhook:${webhookLogId}`, this.lockTtlMs);
    if (!lockToken) {
      this.logger.warn({ webhookLogId }, 'Could not acquire lock — skipping (already processing)');
      ack(); // Not an error — just concurrent processing
      return;
    }

    try {
      await this.processWebhook(webhookLogId, gatewayName, rawPayload, correlationId);
      ack();
    } catch (err) {
      this.logger.error({ err, webhookLogId, attempt }, 'Webhook processing failed');

      if (attempt < this.maxRetries) {
        // Republish with incremented attempt — in production use a delay queue or TTL
        const delay = this.retryDelays[attempt - 1] ?? 60000;
        this.logger.warn({ webhookLogId, nextAttempt: attempt + 1, delayMs: delay }, 'Retrying webhook');

        setTimeout(() => {
          this.rabbitmq
            .publish(this.cfg.get('RABBITMQ_WEBHOOK_QUEUE'), {
              data,
              correlationId,
              attempt: attempt + 1,
            })
            .catch((e) => this.logger.error({ e }, 'Failed to re-enqueue webhook'));
        }, delay);

        ack(); // Ack original so it's not requeued automatically
      } else {
        this.logger.error({ webhookLogId, attempt }, 'Max retries exceeded — moving to DLQ');
        await this.markWebhookFailed(webhookLogId, err instanceof Error ? err.message : String(err));
        nack(false); // nack without requeue → DLQ via DLX
      }
    } finally {
      await this.redis.releaseLock(`webhook:${webhookLogId}`, lockToken);
    }
  }

  private async processWebhook(
    webhookLogId: string,
    gatewayName: string,
    rawPayload: Record<string, unknown>,
    correlationId?: string,
  ): Promise<void> {
    // 1. Fetch the webhook log
    const log = await this.webhookLogRepo.findOne({ where: { id: webhookLogId } });
    if (!log) {
      this.logger.warn({ webhookLogId }, 'Webhook log not found');
      return;
    }

    if (log.processed) {
      this.logger.warn({ webhookLogId }, 'Webhook already processed — skipping');
      return;
    }

    log.processing_attempts += 1;
    await this.webhookLogRepo.save(log);

    // 2. Parse the gateway payload
    const gateway = this.gatewayFactory.getGateway(gatewayName);
    const parsed = gateway.parseWebhookPayload(rawPayload);

    // 3. Find the payment by merchant reference
    const payment = await this.paymentsRepo.findOne({
      where: { reference_id: parsed.merchantReference },
    });

    if (!payment) {
      this.logger.warn({ merchantRef: parsed.merchantReference }, 'Payment not found for webhook');
      await this.markWebhookProcessed(log, 'payment_not_found');
      return;
    }

    // 4. Associate log with payment
    log.payment = payment;

    // 5. Check if payment is already in terminal state
    if (this.stateMachine.isTerminal(payment.status)) {
      this.logger.warn({ paymentId: payment.id, status: payment.status }, 'Payment already terminal — ignoring webhook');
      await this.markWebhookProcessed(log, 'already_terminal');
      return;
    }

    // 6. Map gateway status → payment status
    const newStatus = this.stateMachine.resolveFromGatewayStatus(parsed.gatewayStatus);

    if (newStatus === PaymentStatus.UNKNOWN) {
      // Schedule recheck job for uncertain state
      await this.handleUnknownStatus(payment.id, payment.reference_id, parsed, log, correlationId);
      await this.markWebhookProcessed(log, 'pending_recheck');
      return;
    }

    // 7. Update payment status
    await this.paymentsService.updateStatus(payment.id, newStatus, {
      gatewayTransactionId: parsed.gatewayTransactionId,
      failureReason: newStatus === PaymentStatus.FAILED ? String(parsed.rawResponse['Description'] ?? 'Gateway declined') : undefined,
      correlationId,
      auditMetadata: { gatewayEventId: parsed.gatewayEventId, webhookLogId },
    });

    // 8. Mark webhook as processed
    await this.markWebhookProcessed(log, newStatus.toLowerCase(), payment);

    this.logger.log({ paymentId: payment.id, newStatus, correlationId }, 'Webhook processed successfully');
  }

  private async handleUnknownStatus(
    paymentId: string,
    merchantReference: string,
    parsed: ReturnType<ReturnType<GatewayFactory['getGateway']>['parseWebhookPayload']>,
    log: WebhookLogEntity,
    correlationId?: string,
  ): Promise<void> {
    // Mark as PENDING in payments
    await this.paymentsService.updateStatus(paymentId, PaymentStatus.PENDING, {
      gatewayTransactionId: parsed.gatewayTransactionId,
      correlationId,
      auditMetadata: { reason: 'gateway_status_unknown', webhookLogId: log.id },
    });

    // Enqueue recheck job
    const recheckDelay = (this.cfg.get<number>('PAYMENT_RECHECK_DELAY_MINUTES') ?? 10) * 60 * 1000;
    await this.rabbitmq.publish(this.cfg.get('RABBITMQ_RECHECK_QUEUE'), {
      data: {
        paymentId,
        merchantReference,
        gatewayTransactionId: parsed.gatewayTransactionId,
        correlationId,
        attempt: 1,
      },
      correlationId,
    });

    this.logger.warn({ paymentId, correlationId }, 'Payment status unknown — scheduled recheck');
  }

  private async handleRecheckMessage(
    msg: amqplib.ConsumeMessage,
    ack: () => void,
    nack: (requeue: boolean) => void,
  ): Promise<void> {
    const envelope = this.rabbitmq.parseMessage<{
      paymentId: string;
      merchantReference: string;
      gatewayTransactionId?: string;
      correlationId?: string;
      attempt?: number;
    }>(msg);

    const { data, attempt = 1, correlationId } = envelope;
    const { paymentId, merchantReference, gatewayTransactionId } = data;

    try {
      const gateway = this.gatewayFactory.getGateway('iveri');
      const result = await gateway.queryTransaction({
        merchantReference,
        gatewayTransactionId,
      });

      const newStatus = this.stateMachine.resolveFromGatewayStatus(result.gatewayStatus);

      if (newStatus === PaymentStatus.UNKNOWN || newStatus === PaymentStatus.PENDING) {
        if (attempt < this.maxRetries) {
          this.logger.warn({ paymentId, attempt }, 'Recheck still uncertain — rescheduling');
          setTimeout(() => {
            this.rabbitmq.publish(this.cfg.get('RABBITMQ_RECHECK_QUEUE'), {
              data: { ...data, attempt: attempt + 1 },
              correlationId,
            });
          }, this.retryDelays[attempt - 1] ?? 60000);
          ack();
        } else {
          this.logger.error({ paymentId }, 'Recheck max retries exceeded — marking UNKNOWN');
          await this.paymentsService.updateStatus(paymentId, PaymentStatus.UNKNOWN, { correlationId });
          nack(false);
        }
        return;
      }

      await this.paymentsService.updateStatus(paymentId, newStatus, {
        gatewayTransactionId: result.gatewayTransactionId,
        correlationId,
        auditMetadata: { source: 'recheck' },
      });

      this.logger.log({ paymentId, newStatus }, 'Recheck resolved payment status');
      ack();
    } catch (err) {
      this.logger.error({ err, paymentId, attempt }, 'Recheck failed');
      nack(false);
    }
  }

  private async markWebhookProcessed(
    log: WebhookLogEntity,
    result: string,
    payment?: PaymentEntity,
  ): Promise<void> {
    log.processed = true;
    log.processing_result = result;
    log.processed_at = new Date();
    if (payment) log.payment = payment;
    await this.webhookLogRepo.save(log);
  }

  private async markWebhookFailed(logId: string, error: string): Promise<void> {
    await this.webhookLogRepo.update(logId, {
      processing_error: error,
      processing_result: 'dlq',
    });
  }
}
