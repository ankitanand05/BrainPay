import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as amqplib from 'amqplib';
import { ConfigService } from '../../config/config.service';

export interface QueueMessage<T = unknown> {
  data: T;
  correlationId?: string;
  attempt?: number;
}

@Injectable()
export class RabbitMQService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitMQService.name);
  private connection?: amqplib.ChannelModel;
  private channel?: amqplib.Channel;
  private initPromise?: Promise<void>;
  private readonly url: string;

  constructor(private readonly cfg: ConfigService) {
    this.url = this.cfg.getOrThrow('RABBITMQ_URL');
  }

  async onModuleInit() {
    await this.ensureReady();
  }

  async onModuleDestroy() {
    try {
      await this.channel?.close();
      await this.connection?.close();
    } catch (err) {
      this.logger.warn({ err }, 'Error closing RabbitMQ connection');
    }
  }

  private async connect() {
    this.connection = await amqplib.connect(this.url);
    this.channel = await this.connection.createChannel();
    this.channel.prefetch(10);

    this.connection.on('error', (err) => {
      this.logger.error({ err }, 'RabbitMQ connection error');
    });
    this.connection.on('close', () => {
      this.logger.warn('RabbitMQ connection closed');
    });

    this.logger.log('RabbitMQ connected');
  }

  private async ensureReady(): Promise<void> {
    if (this.channel) return;

    this.initPromise ??= (async () => {
      await this.connect();
      await this.setupTopology();
    })().catch((err) => {
      this.initPromise = undefined;
      throw err;
    });

    await this.initPromise;
  }

  private async setupTopology() {
    if (!this.channel) {
      throw new Error('RabbitMQ channel is not initialized');
    }

    const webhookQueue = this.cfg.get('RABBITMQ_WEBHOOK_QUEUE');
    const dlq = this.cfg.get('RABBITMQ_WEBHOOK_DLQ');
    const exchange = this.cfg.get('RABBITMQ_EVENTS_EXCHANGE');
    const recheckQueue = this.cfg.get('RABBITMQ_RECHECK_QUEUE');

    await this.channel.assertExchange('brainpay.dlx', 'direct', { durable: true });
    await this.channel.assertExchange(exchange, 'topic', { durable: true });

    await this.channel.assertQueue(dlq, { durable: true });
    await this.channel.bindQueue(dlq, 'brainpay.dlx', webhookQueue);

    await this.channel.assertQueue(webhookQueue, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': 'brainpay.dlx',
        'x-dead-letter-routing-key': webhookQueue,
      },
    });

    await this.channel.assertQueue(recheckQueue, {
      durable: true,
      arguments: {
        'x-dead-letter-exchange': 'brainpay.dlx',
        'x-dead-letter-routing-key': recheckQueue,
      },
    });

    this.logger.log('RabbitMQ topology established');
  }

  async publish(queue: string, message: QueueMessage): Promise<void> {
    await this.ensureReady();
    const payload = Buffer.from(JSON.stringify(message));
    this.channel!.sendToQueue(queue, payload, {
      persistent: true,
      contentType: 'application/json',
      timestamp: Date.now(),
    });
  }

  async publishToExchange(exchange: string, routingKey: string, message: QueueMessage): Promise<void> {
    await this.ensureReady();
    const payload = Buffer.from(JSON.stringify(message));
    this.channel!.publish(exchange, routingKey, payload, {
      persistent: true,
      contentType: 'application/json',
      timestamp: Date.now(),
    });
  }

  async consume(
    queue: string,
    handler: (msg: amqplib.ConsumeMessage) => Promise<void>,
  ): Promise<void> {
    await this.ensureReady();
    await this.channel!.consume(queue, async (msg) => {
      if (!msg) return;
      try {
        await handler(msg);
        this.channel!.ack(msg);
      } catch (err) {
        this.logger.error({ err, queue }, 'Message processing failed');
        this.channel!.nack(msg, false, false);
      }
    });
  }

  async consumeWithManualAck(
    queue: string,
    handler: (msg: amqplib.ConsumeMessage, ack: () => void, nack: (requeue: boolean) => void) => Promise<void>,
  ): Promise<void> {
    await this.ensureReady();
    await this.channel!.consume(queue, async (msg) => {
      if (!msg) return;
      const ack = () => this.channel!.ack(msg);
      const nack = (requeue = false) => this.channel!.nack(msg, false, requeue);
      await handler(msg, ack, nack);
    });
  }

  parseMessage<T>(msg: amqplib.ConsumeMessage): QueueMessage<T> {
    return JSON.parse(msg.content.toString()) as QueueMessage<T>;
  }

  async ping(): Promise<boolean> {
    try {
      return !!(this.connection && this.channel);
    } catch {
      return false;
    }
  }

  getChannel(): amqplib.Channel {
    if (!this.channel) {
      throw new Error('RabbitMQ channel is not initialized');
    }

    return this.channel;
  }
}
