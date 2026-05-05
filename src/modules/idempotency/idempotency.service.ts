import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { IdempotencyKeyEntity } from '../../database/entities/idempotency-key.entity';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { ConfigService } from '../../config/config.service';
import { IdempotencyConflictException } from '../../common/exceptions/idempotency.exception';

@Injectable()
export class IdempotencyService {
  private readonly ttlSeconds: number;
  private readonly lockTtlMs: number;

  constructor(
    @InjectRepository(IdempotencyKeyEntity)
    private readonly repo: Repository<IdempotencyKeyEntity>,
    private readonly redis: RedisService,
    private readonly cfg: ConfigService,
  ) {
    this.ttlSeconds = this.cfg.get<number>('REDIS_IDEMPOTENCY_TTL') ?? 86400;
    this.lockTtlMs = this.cfg.get<number>('REDIS_LOCK_TTL') ?? 30000;
  }

  private cacheKey(key: string, appId: string): string {
    return `idem:${appId}:${key}`;
  }

  private lockKey(key: string, appId: string): string {
    return `idem-lock:${appId}:${key}`;
  }

  async findCached<T>(key: string, appId: string): Promise<T | null> {
    // 1. Check Redis first (fast path)
    const cached = await this.redis.getJson<T>(this.cacheKey(key, appId));
    if (cached) return cached;

    // 2. Fall back to DB (warm-up after cache miss)
    const record = await this.repo.findOne({ where: { key, app_id: appId } });
    if (record && new Date() < record.expires_at) {
      await this.redis.setJson(this.cacheKey(key, appId), record.response_body, this.ttlSeconds);
      return record.response_body as T;
    }

    return null;
  }

  async lock(key: string): Promise<void> {
    // We use a lightweight Redis lock; this prevents concurrent identical requests
    // from creating duplicate payments. The lock auto-expires.
    const lockKey = this.lockKey(key, 'global');
    const token = await this.redis.acquireLock(lockKey, this.lockTtlMs);
    if (!token) {
      throw new IdempotencyConflictException(key);
    }
    // We intentionally don't release this lock — it expires naturally.
    // The stored response will serve future requests.
  }

  async storeResponse<T extends Record<string, unknown>>(
    key: string,
    appId: string,
    resourceId: string,
    response: T,
  ): Promise<void> {
    const expiresAt = new Date(Date.now() + this.ttlSeconds * 1000);

    // Upsert into DB
    await this.repo.upsert(
      {
        key,
        app_id: appId,
        resource_type: 'Payment',
        resource_id: resourceId,
        response_status: 201,
        response_body: JSON.parse(JSON.stringify(response)) as Record<string, unknown>,
        expires_at: expiresAt,
      },
      ['key'],
    );

    // Cache in Redis
    await this.redis.setJson(this.cacheKey(key, appId), response, this.ttlSeconds);
  }
}
