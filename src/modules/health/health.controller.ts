import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  TypeOrmHealthIndicator,
  MemoryHealthIndicator,
} from '@nestjs/terminus';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RedisService } from '../../infrastructure/redis/redis.service';
import { RabbitMQService } from '../../infrastructure/rabbitmq/rabbitmq.service';

@ApiTags('Health')
@Controller({ path: 'health', version: '1' })
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly typeOrm: TypeOrmHealthIndicator,
    private readonly memory: MemoryHealthIndicator,
    private readonly redis: RedisService,
    private readonly rabbitmq: RabbitMQService,
  ) {}

  @Get()
  @HealthCheck()
  @ApiOperation({ summary: 'Full health check — DB, Redis, RabbitMQ, Memory' })
  check() {
    return this.health.check([
      () => this.typeOrm.pingCheck('database', { timeout: 3000 }),
      () =>
        this.redis.ping().then((ok) => ({
          redis: { status: ok ? 'up' : 'down' },
        })) as any,
      () =>
        this.rabbitmq.ping().then((ok) => ({
          rabbitmq: { status: ok ? 'up' : 'down' },
        })) as any,
      () => this.memory.checkHeap('memory_heap', 512 * 1024 * 1024),
      () => this.memory.checkRSS('memory_rss', 1024 * 1024 * 1024),
    ]);
  }

  @Get('ready')
  @HealthCheck()
  @ApiOperation({ summary: 'Readiness probe — checks all dependencies' })
  ready() {
    return this.health.check([
      () => this.typeOrm.pingCheck('database', { timeout: 3000 }),
      () =>
        this.redis.ping().then((ok) => ({
          redis: { status: ok ? 'up' : 'down' },
        })) as any,
    ]);
  }

  @Get('live')
  @ApiOperation({ summary: 'Liveness probe — lightweight' })
  live(): { status: string; timestamp: string } {
    return { status: 'ok', timestamp: new Date().toISOString() };
  }
}
