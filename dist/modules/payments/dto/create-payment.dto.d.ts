export declare class CreatePaymentDto {
    app_id: string;
    merchant_id: string;
    customer_id?: string;
    reference_id: string;
    amount: number;
    currency: string;
    cardholder_name?: string;
    cardholder_email?: string;
    order_description?: string;
    metadata?: Record<string, unknown>;
    idempotency_key: string;
}
