import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { OutboxService } from './outbox.service';

@Injectable()
export class OutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(OutboxWorker.name);
  private intervalHandle: ReturnType<typeof setInterval>;
  private isProcessing = false;

  constructor(
    private readonly outboxService: OutboxService,
    private readonly cfg: ConfigService,
  ) {}

  onModuleInit() {
    const intervalMs = this.cfg.get<number>('OUTBOX_POLL_INTERVAL_MS') ?? 5000;
    this.intervalHandle = setInterval(() => this.tick(), intervalMs);
    this.logger.log({ intervalMs }, 'Outbox worker started');
  }

  onModuleDestroy() {
    clearInterval(this.intervalHandle);
    this.logger.log('Outbox worker stopped');
  }

  private async tick(): Promise<void> {
    if (this.isProcessing) return;
    this.isProcessing = true;
    try {
      await this.outboxService.processPendingEvents();
    } catch (err) {
      this.logger.error({ err }, 'Outbox worker tick error');
    } finally {
      this.isProcessing = false;
    }
  }
}
