import { HealthCheckService, TypeOrmHealthIndicator, MemoryHealthIndicator } from '@nestjs/terminus';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { RabbitMQService } from '../../infrastructure/rabbitmq/rabbitmq.service';
export declare class HealthController {
    private readonly health;
    private readonly typeOrm;
    private readonly memory;
    private readonly redis;
    private readonly rabbitmq;
    constructor(health: HealthCheckService, typeOrm: TypeOrmHealthIndicator, memory: MemoryHealthIndicator, redis: RedisService, rabbitmq: RabbitMQService);
    check(): Promise<import("@nestjs/terminus").HealthCheckResult>;
    ready(): Promise<import("@nestjs/terminus").HealthCheckResult>;
    live(): {
        status: string;
        timestamp: string;
    };
}
