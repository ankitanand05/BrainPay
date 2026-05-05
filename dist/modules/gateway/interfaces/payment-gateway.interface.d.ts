export interface CreatePaymentLinkRequest {
    paymentId: string;
    merchantReference: string;
    amount: number;
    currency: string;
    cardholderName?: string;
    cardholderEmail?: string;
    orderDescription?: string;
    metadata?: Record<string, unknown>;
}
export interface CreatePaymentLinkResponse {
    paymentUrl: string;
    gatewayTransactionId: string;
    gatewayRequestId: string;
    rawResponse: Record<string, unknown>;
}
export interface QueryTransactionRequest {
    merchantReference?: string;
    gatewayTransactionId?: string;
}
export interface QueryTransactionResponse {
    gatewayStatus: string;
    gatewayTransactionId: string;
    gatewayRequestId: string;
    amount?: number;
    currency?: string;
    authorisationCode?: string;
    rawResponse: Record<string, unknown>;
}
export interface ParsedWebhookPayload {
    gatewayEventId: string;
    gatewayStatus: string;
    merchantReference: string;
    gatewayTransactionId: string;
    amount?: number;
    currency?: string;
    rawResponse: Record<string, unknown>;
}
export interface IPaymentGateway {
    readonly name: string;
    createPaymentLink(request: CreatePaymentLinkRequest): Promise<CreatePaymentLinkResponse>;
    queryTransaction(request: QueryTransactionRequest): Promise<QueryTransactionResponse>;
    parseWebhookPayload(rawPayload: Record<string, unknown>): ParsedWebhookPayload;
    verifyWebhookSignature(payload: Record<string, unknown>, headers: Record<string, unknown>): boolean;
}
