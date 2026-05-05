import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, Repository } from 'typeorm';
import { OutboxEventEntity, OutboxStatus } from '../../database/entities/outbox-event.entity';
import { RabbitMQService } from '../../infrastructure/rabbitmq/rabbitmq.service';
import { ConfigService } from '../../config/config.service';

@Injectable()
export class OutboxService {
  private readonly logger = new Logger(OutboxService.name);
  private readonly exchange: string;
  private readonly maxRetries: number;
  private readonly batchSize: number;

  constructor(
    @InjectRepository(OutboxEventEntity)
    private readonly outboxRepo: Repository<OutboxEventEntity>,
    private readonly rabbitmq: RabbitMQService,
    private readonly cfg: ConfigService,
  ) {
    this.exchange = this.cfg.get('RABBITMQ_EVENTS_EXCHANGE');
    this.maxRetries = this.cfg.get<number>('OUTBOX_MAX_RETRIES') ?? 5;
    this.batchSize = this.cfg.get<number>('OUTBOX_BATCH_SIZE') ?? 50;
  }

  async processPendingEvents(): Promise<void> {
    const now = new Date();

    const events = await this.outboxRepo.find({
      where: [
        { status: OutboxStatus.PENDING, next_retry_at: IsNull() },
        { status: OutboxStatus.PENDING, next_retry_at: LessThanOrEqual(now) },
        { status: OutboxStatus.FAILED, next_retry_at: LessThanOrEqual(now) },
      ],
      order: { created_at: 'ASC' },
      take: this.batchSize,
    });

    if (events.length === 0) return;

    this.logger.debug({ count: events.length }, 'Processing outbox events');

    for (const event of events) {
      await this.publishEvent(event);
    }
  }

  private async publishEvent(event: OutboxEventEntity): Promise<void> {
    try {
      const routingKey = event.event_type; // e.g., "payment.success"

      await this.rabbitmq.publishToExchange(this.exchange, routingKey, {
        data: {
          eventId: event.id,
          aggregateId: event.aggregate_id,
          aggregateType: event.aggregate_type,
          eventType: event.event_type,
          payload: event.payload,
          createdAt: event.created_at,
        },
      });

      event.status = OutboxStatus.PUBLISHED;
      event.published_at = new Date();
      await this.outboxRepo.save(event);

      this.logger.debug({ eventId: event.id, eventType: event.event_type }, 'Outbox event published');
    } catch (err) {
      event.retry_count += 1;
      event.last_error = err instanceof Error ? err.message : String(err);

      if (event.retry_count >= this.maxRetries) {
        event.status = OutboxStatus.DEAD_LETTERED;
        event.dead_lettered_at = new Date();
        this.logger.error({ eventId: event.id, retries: event.retry_count }, 'Outbox event dead-lettered after max retries');
      } else {
        event.status = OutboxStatus.FAILED;
        // Exponential backoff: 5s, 25s, 125s, ...
        const backoffMs = Math.pow(5, event.retry_count) * 1000;
        event.next_retry_at = new Date(Date.now() + backoffMs);
        this.logger.warn({ eventId: event.id, nextRetry: event.next_retry_at }, 'Outbox event publish failed — will retry');
      }

      await this.outboxRepo.save(event);
    }
  }
}
