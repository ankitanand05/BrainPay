export declare class AuditLogEntity {
    id: string;
    payment_id: string;
    event_type: string;
    from_status: string;
    to_status: string;
    metadata: Record<string, unknown>;
    actor: string;
    correlation_id: string;
    created_at: Date;
}
