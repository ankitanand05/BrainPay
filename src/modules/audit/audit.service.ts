import { Injectable, Logger } from '@nestjs/common';
import { EntityManager, Repository } from 'typeorm';
import { InjectRepository } from '@nestjs/typeorm';
import { AuditLogEntity } from '../../database/entities/audit-log.entity';

export interface AuditLogOptions {
  paymentId?: string;
  eventType: string;
  fromStatus?: string;
  toStatus?: string;
  metadata?: Record<string, unknown>;
  actor?: string;
  correlationId?: string;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLogEntity)
    private readonly auditRepo: Repository<AuditLogEntity>,
  ) {}

  async log(opts: AuditLogOptions, manager?: EntityManager): Promise<void> {
    const repo = manager ? manager.getRepository(AuditLogEntity) : this.auditRepo;
    const entry = repo.create({
      payment_id: opts.paymentId,
      event_type: opts.eventType,
      from_status: opts.fromStatus,
      to_status: opts.toStatus,
      metadata: opts.metadata,
      actor: opts.actor ?? 'system',
      correlation_id: opts.correlationId,
    });

    try {
      await repo.save(entry);
    } catch (err) {
      // Audit logging must never break business flow
      this.logger.error({ err, opts }, 'Failed to write audit log');
    }
  }
}
