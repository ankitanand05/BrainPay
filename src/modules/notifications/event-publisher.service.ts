import { Injectable, Logger } from '@nestjs/common';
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

@Injectable()
export class EventPublisherService {
  private readonly logger = new Logger(EventPublisherService.name);
  private readonly exchange: string;

  constructor(
    private readonly rabbitmq: RabbitMQService,
    private readonly cfg: ConfigService,
  ) {
    this.exchange = this.cfg.get('RABBITMQ_EVENTS_EXCHANGE');
  }

  async publish<T>(event: DomainEvent<T>): Promise<void> {
    try {
      await this.rabbitmq.publishToExchange(this.exchange, event.eventType, {
        data: event,
        correlationId: event.correlationId,
      });
      this.logger.debug({ eventId: event.eventId, eventType: event.eventType }, 'Event published');
    } catch (err) {
      this.logger.error({ err, eventId: event.eventId }, 'Failed to publish event');
      throw err;
    }
  }
}
