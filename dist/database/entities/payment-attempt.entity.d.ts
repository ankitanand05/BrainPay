import { PaymentEntity } from './payment.entity';
export declare class PaymentAttemptEntity {
    id: string;
    payment: PaymentEntity;
    attempt_type: string;
    status: string;
    request_payload: Record<string, unknown>;
    response_payload: Record<string, unknown>;
    http_status_code: number;
    error_message: string;
    duration_ms: number;
    created_at: Date;
}
