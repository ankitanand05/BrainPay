export declare class IdempotencyKeyEntity {
    id: string;
    key: string;
    resource_type: string;
    resource_id: string;
    response_status: number;
    response_body: Record<string, unknown>;
    app_id: string;
    created_at: Date;
    expires_at: Date;
}
