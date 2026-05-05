import { PaymentEntity } from './payment.entity';
export declare class WebhookLogEntity {
    id: string;
    payment: PaymentEntity;
    gateway_name: string;
    gateway_event_id: string;
    raw_payload: Record<string, unknown>;
    raw_headers: Record<string, unknown>;
    processed: boolean;
    processing_result: string;
    processing_error: string;
    signature_verified: boolean;
    processing_attempts: number;
    correlation_id: string;
    received_at: Date;
    processed_at: Date;
}
