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
export declare class WebhookProducer {
    private readonly rabbitmq;
    private readonly cfg;
    private readonly logger;
    private readonly webhookQueue;
    private readonly recheckQueue;
    constructor(rabbitmq: RabbitMQService, cfg: ConfigService);
    enqueueWebhook(payload: WebhookJobPayload): Promise<void>;
    enqueueRecheck(payload: RecheckJobPayload, delayMs?: number): Promise<void>;
}
