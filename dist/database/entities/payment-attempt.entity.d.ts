import { PaymentEntity } from './payment.entity';
export declare class PaymentAttemptEntity {
    id: string;
    payment: PaymentEntity;
    gateway_name: string;
    attempt_type: string;
    status: string;
    request_payload: Record<string, unknown>;
    response_payload: Record<string, unknown>;
    http_status_code: number;
    error_message: string;
    duration_ms: number;
    correlation_id: string;
    created_at: Date;
}
