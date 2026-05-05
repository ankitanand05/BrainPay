import { RabbitMQService } from '../../infrastructure/rabbitmq/rabbitmq.service';
import { ConfigService } from '../../config/config.service';
export interface DomainEvent<T = Record<string, unknown>> {
    eventId: string;
    eventType: string;
    aggregateId: string;
    aggregateType: string;
    payload: T;
    occurredAt: Date;
    correlationId?: string;
}
export declare class EventPublisherService {
    private readonly rabbitmq;
    private readonly cfg;
    private readonly logger;
    private readonly exchange;
    constructor(rabbitmq: RabbitMQService, cfg: ConfigService);
    publish<T>(event: DomainEvent<T>): Promise<void>;
}
