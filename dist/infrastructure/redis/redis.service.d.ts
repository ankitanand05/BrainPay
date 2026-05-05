import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import Redis from 'ioredis';
import { ConfigService } from '../../config/config.service';
export declare class RedisService implements OnModuleInit, OnModuleDestroy {
    private readonly cfg;
    private readonly logger;
    private client;
    constructor(cfg: ConfigService);
    onModuleInit(): Promise<void>;
    onModuleDestroy(): Promise<void>;
    getClient(): Redis;
    set(key: string, value: string, ttlSeconds?: number): Promise<void>;
    get(key: string): Promise<string | null>;
    del(key: string): Promise<void>;
    exists(key: string): Promise<boolean>;
    setJson<T>(key: string, value: T, ttlSeconds?: number): Promise<void>;
    getJson<T>(key: string): Promise<T | null>;
    acquireLock(lockKey: string, ttlMs: number): Promise<string | null>;
    releaseLock(lockKey: string, token: string): Promise<void>;
    ping(): Promise<boolean>;
}
