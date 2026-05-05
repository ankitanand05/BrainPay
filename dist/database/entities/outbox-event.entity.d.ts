export declare enum OutboxStatus {
    PENDING = "PENDING",
    PUBLISHED = "PUBLISHED",
    FAILED = "FAILED",
    DEAD_LETTERED = "DEAD_LETTERED"
}
export declare class OutboxEventEntity {
    id: string;
    aggregate_id: string;
    aggregate_type: string;
    event_type: string;
    payload: Record<string, unknown>;
    status: OutboxStatus;
    retry_count: number;
    published_at: Date;
    next_retry_at: Date;
    dead_lettered_at: Date;
    last_error: string;
    correlation_id: string;
    created_at: Date;
}
