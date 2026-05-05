import { Injectable, Logger } from '@nestjs/common';
import { RabbitMQService } from '../../../infrastructure/rabbitmq/rabbitmq.service';
import { ConfigService } from '../../../config/config.service';

export interface WebhookJobPayload {
  webhookLogId: string;
  gatewayName: string;
  rawPayload: Record<string, unknown>;
  correlationId?: string;
}

export interface RecheckJobPayload {
  paymentId: string;
  merchantReference: string;
  gatewayTransactionId?: string;
  correlationId?: string;
  attempt?: number;
}

@Injectable()
export class WebhookProducer {
  private readonly logger = new Logger(WebhookProducer.name);
  private readonly webhookQueue: string;
  private readonly recheckQueue: string;

  constructor(
    private readonly rabbitmq: RabbitMQService,
    private readonly cfg: ConfigService,
  ) {
    this.webhookQueue = this.cfg.get('RABBITMQ_WEBHOOK_QUEUE');
    this.recheckQueue = this.cfg.get('RABBITMQ_RECHECK_QUEUE');
  }

  async enqueueWebhook(payload: WebhookJobPayload): Promise<void> {
    await this.rabbitmq.publish(this.webhookQueue, {
      data: payload,
      correlationId: payload.correlationId,
      attempt: 1,
    });
    this.logger.debug({ webhookLogId: payload.webhookLogId }, 'Webhook enqueued');
  }

  async enqueueRecheck(payload: RecheckJobPayload, delayMs?: number): Promise<void> {
    // For delayed recheck we publish with a delay. In production use a RabbitMQ
    // delayed message plugin or a separate scheduler. Here we use a simple publish.
    await this.rabbitmq.publish(this.recheckQueue, {
      data: payload,
      correlationId: payload.correlationId,
      attempt: payload.attempt ?? 1,
    });
    this.logger.debug({ paymentId: payload.paymentId }, 'Recheck job enqueued');
  }
}
