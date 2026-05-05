import { ConfigService } from '../../../../config/config.service';
import { CreatePaymentLinkRequest, CreatePaymentLinkResponse, IPaymentGateway, ParsedWebhookPayload, QueryTransactionRequest, QueryTransactionResponse } from '../../interfaces/payment-gateway.interface';
export declare class IveriAdapter implements IPaymentGateway {
    private readonly cfg;
    readonly name = "iveri";
    private readonly logger;
    private readonly http;
    private readonly xmlParser;
    private readonly baseUrl;
    private readonly applicationId;
    private readonly certificateId;
    private readonly mode;
    private readonly authSecret;
    private readonly callbackUrl;
    private readonly expiryMinutes;
    constructor(cfg: ConfigService);
    createPaymentLink(req: CreatePaymentLinkRequest): Promise<CreatePaymentLinkResponse>;
    queryTransaction(req: QueryTransactionRequest): Promise<QueryTransactionResponse>;
    parseWebhookPayload(rawPayload: Record<string, unknown>): ParsedWebhookPayload;
    verifyWebhookSignature(payload: Record<string, unknown>, headers: Record<string, unknown>): boolean;
    private generateHmacSha256;
    private buildDigestHeaders;
    private sendRequest;
}
