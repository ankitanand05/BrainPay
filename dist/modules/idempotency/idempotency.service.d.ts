import { Repository } from 'typeorm';
import { IdempotencyKeyEntity } from '../../database/entities/idempotency-key.entity';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { ConfigService } from '../../config/config.service';
export declare class IdempotencyService {
    private readonly repo;
    private readonly redis;
    private readonly cfg;
    private readonly ttlSeconds;
    private readonly lockTtlMs;
    constructor(repo: Repository<IdempotencyKeyEntity>, redis: RedisService, cfg: ConfigService);
    private cacheKey;
    private lockKey;
    findCached<T>(key: string, appId: string): Promise<T | null>;
    lock(key: string): Promise<void>;
    storeResponse<T extends Record<string, unknown>>(key: string, appId: string, resourceId: string, response: T): Promise<void>;
}
