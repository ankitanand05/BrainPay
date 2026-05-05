import { Repository } from 'typeorm';
import { OutboxEventEntity } from '../../database/entities/outbox-event.entity';
import { RabbitMQService } from '../../infrastructure/rabbitmq/rabbitmq.service';
import { ConfigService } from '../../config/config.service';
export declare class OutboxService {
    private readonly outboxRepo;
    private readonly rabbitmq;
    private readonly cfg;
    private readonly logger;
    private readonly exchange;
    private readonly maxRetries;
    private readonly batchSize;
    constructor(outboxRepo: Repository<OutboxEventEntity>, rabbitmq: RabbitMQService, cfg: ConfigService);
    processPendingEvents(): Promise<void>;
    private publishEvent;
}
