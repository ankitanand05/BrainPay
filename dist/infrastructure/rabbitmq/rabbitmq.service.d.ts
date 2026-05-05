import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as amqplib from 'amqplib';
import { ConfigService } from '../../config/config.service';
export interface QueueMessage<T = unknown> {
    data: T;
    correlationId?: string;
    attempt?: number;
}
export declare class RabbitMQService implements OnModuleInit, OnModuleDestroy {
    private readonly cfg;
    private readonly logger;
    private connection?;
    private channel?;
    private initPromise?;
    private readonly url;
    constructor(cfg: ConfigService);
    onModuleInit(): Promise<void>;
    onModuleDestroy(): Promise<void>;
    private connect;
    private ensureReady;
    private setupTopology;
    publish(queue: string, message: QueueMessage): Promise<void>;
    publishToExchange(exchange: string, routingKey: string, message: QueueMessage): Promise<void>;
    consume(queue: string, handler: (msg: amqplib.ConsumeMessage) => Promise<void>): Promise<void>;
    consumeWithManualAck(queue: string, handler: (msg: amqplib.ConsumeMessage, ack: () => void, nack: (requeue: boolean) => void) => Promise<void>): Promise<void>;
    parseMessage<T>(msg: amqplib.ConsumeMessage): QueueMessage<T>;
    ping(): Promise<boolean>;
    getChannel(): amqplib.Channel;
}
