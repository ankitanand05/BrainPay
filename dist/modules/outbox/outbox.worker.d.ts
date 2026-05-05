import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { OutboxService } from './outbox.service';
export declare class OutboxWorker implements OnModuleInit, OnModuleDestroy {
    private readonly outboxService;
    private readonly cfg;
    private readonly logger;
    private intervalHandle;
    private isProcessing;
    constructor(outboxService: OutboxService, cfg: ConfigService);
    onModuleInit(): void;
    onModuleDestroy(): void;
    private tick;
}
