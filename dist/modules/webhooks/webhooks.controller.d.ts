import { Request } from 'express';
import { WebhooksService } from './webhooks.service';
export declare class WebhooksController {
    private readonly webhooksService;
    constructor(webhooksService: WebhooksService);
    receiveWebhook(gateway: string, body: Record<string, unknown>, req: Request): Promise<{
        received: boolean;
        logId: string;
    }>;
}
