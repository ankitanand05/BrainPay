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
export declare class WebhooksService {
    private readonly webhookLogRepo;
    private readonly gatewayFactory;
    private readonly webhookProducer;
    private readonly logger;
    constructor(webhookLogRepo: Repository<WebhookLogEntity>, gatewayFactory: GatewayFactory, webhookProducer: WebhookProducer);
    ingest(opts: IngestWebhookOptions): Promise<{
        received: boolean;
        logId: string;
    }>;
}
