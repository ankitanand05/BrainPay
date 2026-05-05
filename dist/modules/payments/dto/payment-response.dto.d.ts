import { PaymentStatus } from '../enums/payment-status.enum';
export declare class PaymentResponseDto {
    id: string;
    app_id: string;
    merchant_id: string;
    customer_id: string;
    reference_id: string;
    amount: number;
    currency: string;
    status: PaymentStatus;
    gateway_name: string;
    gateway_transaction_id: string;
    payment_url: string;
    idempotency_key: string;
    failure_reason: string;
    metadata: Record<string, unknown>;
    created_at: Date;
    updated_at: Date;
}
