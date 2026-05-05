import { EntityManager, Repository } from 'typeorm';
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
export declare class AuditService {
    private readonly auditRepo;
    private readonly logger;
    constructor(auditRepo: Repository<AuditLogEntity>);
    log(opts: AuditLogOptions, manager?: EntityManager): Promise<void>;
}
