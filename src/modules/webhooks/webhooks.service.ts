import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WebhookLogEntity } from '../../database/entities/webhook-log.entity';
import { GatewayFactory } from '../gateway/gateway.factory';
import { WebhookProducer } from '../queue/producers/webhook.producer';

export interface IngestWebhookOptions {
  gatewayName: string;
  rawPayload: Record<string, unknown>;
  rawHeaders: Record<string, unknown>;
  correlationId?: string;
}

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    @InjectRepository(WebhookLogEntity)
    private readonly webhookLogRepo: Repository<WebhookLogEntity>,
    private readonly gatewayFactory: GatewayFactory,
    private readonly webhookProducer: WebhookProducer,
  ) {}

  async ingest(opts: IngestWebhookOptions): Promise<{ received: boolean; logId: string }> {
    const { gatewayName, rawPayload, rawHeaders, correlationId } = opts;

    const gateway = this.gatewayFactory.getGateway(gatewayName);

    // 1. Verify signature
    const signatureVerified = gateway.verifyWebhookSignature(rawPayload, rawHeaders);
    if (!signatureVerified) {
      this.logger.warn({ gatewayName, correlationId }, 'Webhook signature verification failed');
    }

    // 2. Parse to extract event ID for deduplication
    let gatewayEventId: string | undefined;
    try {
      const parsed = gateway.parseWebhookPayload(rawPayload);
      gatewayEventId = parsed.gatewayEventId;
    } catch (err) {
      this.logger.error({ err, gatewayName }, 'Failed to parse webhook payload for dedup check');
    }

    // 3. Check for duplicate webhook (by gateway event ID)
    if (gatewayEventId) {
      const existing = await this.webhookLogRepo.findOne({
        where: { gateway_event_id: gatewayEventId, gateway_name: gatewayName },
      });
      if (existing) {
        this.logger.warn({ gatewayEventId, gatewayName }, 'Duplicate webhook received — ignoring');
        return { received: true, logId: existing.id };
      }
    }

    // 4. Persist the raw webhook log
    const log = this.webhookLogRepo.create({
      gateway_name: gatewayName,
      gateway_event_id: gatewayEventId,
      raw_payload: rawPayload,
      raw_headers: rawHeaders,
      processed: false,
      signature_verified: signatureVerified,
    });
    const saved = await this.webhookLogRepo.save(log);

    // 5. Enqueue for async processing
    await this.webhookProducer.enqueueWebhook({
      webhookLogId: saved.id,
      gatewayName,
      rawPayload,
      correlationId,
    });

    this.logger.log({ logId: saved.id, gatewayName, correlationId }, 'Webhook ingested and enqueued');
    return { received: true, logId: saved.id };
  }
}
