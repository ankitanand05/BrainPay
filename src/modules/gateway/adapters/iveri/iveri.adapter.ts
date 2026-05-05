import { Injectable, Logger } from '@nestjs/common';
import axios, { AxiosInstance } from 'axios';
import * as crypto from 'crypto';
import { XMLParser } from 'fast-xml-parser';
import { ConfigService } from '../../../../config/config.service';
import {
  CreatePaymentLinkRequest,
  CreatePaymentLinkResponse,
  IPaymentGateway,
  ParsedWebhookPayload,
  QueryTransactionRequest,
  QueryTransactionResponse,
} from '../../interfaces/payment-gateway.interface';
import {
  IveriApiResponse,
  IveriEnquiryRequest,
  IveriOobNotification,
  IveriOobTransaction,
  IVERI_SUCCESS_STATUS,
} from './iveri.types';
import { GatewayException } from '../../../../common/exceptions/payment.exception';

@Injectable()
export class IveriAdapter implements IPaymentGateway {
  readonly name = 'iveri';
  private readonly logger = new Logger(IveriAdapter.name);
  private readonly http: AxiosInstance;
  private readonly xmlParser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' });

  private readonly baseUrl: string;
  private readonly applicationId: string;
  private readonly certificateId: string;
  private readonly mode: string;
  private readonly authSecret: string;
  private readonly callbackUrl: string;
  private readonly expiryMinutes: number;

  constructor(private readonly cfg: ConfigService) {
    this.baseUrl = this.cfg.getOrThrow('IVERI_GATEWAY_URL');
    this.applicationId = this.cfg.getOrThrow('IVERI_APPLICATION_ID');
    this.certificateId = this.cfg.getOrThrow('IVERI_CERTIFICATE_ID');
    this.mode = this.cfg.get('IVERI_MODE') ?? 'Test';
    this.authSecret = this.cfg.get('IVERI_AUTH_SECRET') ?? '';
    this.expiryMinutes = this.cfg.get<number>('IVERI_PAYMENT_LINK_EXPIRY_MINUTES') ?? 30;
    // callbackUrl is registered in iVeri backoffice — stored here for reference/logging
    const _callbackUrl = this.cfg.getOrThrow('IVERI_WEBHOOK_CALLBACK_URL');
    void _callbackUrl;

    this.http = axios.create({
      baseURL: this.baseUrl,
      timeout: 30_000,
      headers: { 'Content-Type': 'application/json', 'User-Agent': 'BrainPay/1.0' },
    });
  }

  async createPaymentLink(req: CreatePaymentLinkRequest): Promise<CreatePaymentLinkResponse> {
    // Omit RequestExpiryDate to use iVeri's default 30-minute expiry
    // or set to '0' for no expiry. Passing explicit timestamp caused validation errors.
    const body: IveriEnquiryRequest = {
      Version: '2.0',
      CertificateID: this.certificateId,
      ProductType: 'Enterprise',
      ProductVersion: 'WebAPI',
      Direction: 'Request',
      Enquiry: {
        ApplicationID: this.applicationId,
        Command: 'RequestForDebit',
        Mode: this.mode,
        MerchantReference: req.merchantReference,
        MerchantTrace: req.paymentId.replace(/-/g, '').substring(0, 16),
        Amount: String(req.amount),
        Currency: req.currency,
        CardholderName: req.cardholderName ?? 'Customer',
        CardholderEmail: req.cardholderEmail,
        OrderDescription: req.orderDescription,
        CreateTransactionUrl: 'true',
      },
    };

    this.logger.debug({ paymentId: req.paymentId, merchantRef: req.merchantReference }, 'Sending RequestForDebit to iVeri');

    const response = await this.sendRequest<IveriApiResponse>('/api/transactions', body);

    const data = response.Enquiry ?? response.Transaction;

    if (!data) {
      throw new GatewayException('iVeri response missing transaction data', { response });
    }

    if (data.Result?.Status !== IVERI_SUCCESS_STATUS) {
      throw new GatewayException(
        `iVeri RequestForDebit failed: ${data.Result?.Description ?? 'Unknown error'}`,
        { status: data.Result?.Status, code: data.Result?.Code },
      );
    }

    const paymentUrl = (data.TransactionUrl as string) ?? (data['TransactionURL'] as string);
    if (!paymentUrl) {
      throw new GatewayException('iVeri did not return a payment URL', { data });
    }

    return {
      paymentUrl,
      gatewayTransactionId: (data.TransactionIndex as string) ?? '',
      gatewayRequestId: (data.RequestID as string) ?? '',
      rawResponse: data as Record<string, unknown>,
    };
  }

  async queryTransaction(req: QueryTransactionRequest): Promise<QueryTransactionResponse> {
    const body = {
      Version: '2.0',
      CertificateID: this.certificateId,
      ProductType: 'Enterprise',
      ProductVersion: 'WebAPI',
      Direction: 'Request',
      Transaction: {
        ApplicationID: this.applicationId,
        Command: 'TransactionStatus',
        Mode: this.mode,
        MerchantReference: req.merchantReference,
        TransactionIndex: req.gatewayTransactionId,
      },
    };

    const response = await this.sendRequest<IveriApiResponse>('/api/transactions', body);
    const data = response.Transaction ?? response.Enquiry;

    if (!data) {
      throw new GatewayException('iVeri TransactionStatus response missing data', { response });
    }

    return {
      gatewayStatus: data.Result?.Status ?? '-1',
      gatewayTransactionId: (data.TransactionIndex as string) ?? '',
      gatewayRequestId: (data.RequestID as string) ?? '',
      amount: data.Amount ? parseInt(data.Amount as string, 10) : undefined,
      currency: data.Currency as string,
      authorisationCode: data.AuthorisationCode as string,
      rawResponse: data as Record<string, unknown>,
    };
  }

  parseWebhookPayload(rawPayload: Record<string, unknown>): ParsedWebhookPayload {
    const oob = rawPayload as unknown as IveriOobNotification;

    if (!oob.message) {
      throw new GatewayException('OOB notification missing "message" field');
    }

    // Decode Base64 → VXML string → parse XML
    const vxmlString = Buffer.from(oob.message, 'base64').toString('utf-8');

    let parsed: Record<string, unknown>;
    try {
      parsed = this.xmlParser.parse(vxmlString);
    } catch (err) {
      throw new GatewayException('Failed to parse iVeri VXML response', { err: String(err) });
    }

    const vxml = parsed['V_XML'] as Record<string, unknown>;
    const transaction = (vxml?.['Transaction'] ?? vxml?.['transaction']) as IveriOobTransaction;

    if (!transaction) {
      throw new GatewayException('Could not extract Transaction from iVeri VXML', { vxml });
    }

    const result = transaction.Result as unknown as Record<string, string>;
    const status = result?.['@_Status'] ?? result?.['Status'] ?? '-1';

    // Attributes come with @_ prefix from fast-xml-parser; child elements are direct keys
    const attr = (k: string) =>
      (transaction[`@_${k}`] ?? transaction[k] ?? '') as string;

    return {
      gatewayEventId: attr('RequestID'),
      gatewayStatus: status,
      merchantReference: attr('MerchantReference') || (transaction.MerchantReference as string) || '',
      gatewayTransactionId: (transaction.TransactionIndex as string) ?? '',
      amount: transaction.Amount ? parseInt(transaction.Amount as string, 10) : undefined,
      currency: (transaction.Currency as string) ?? '',
      rawResponse: transaction as Record<string, unknown>,
    };
  }

  verifyWebhookSignature(
    payload: Record<string, unknown>,
    headers: Record<string, unknown>,
  ): boolean {
    // If no auth secret configured, skip verification (legacy mode)
    if (!this.authSecret) {
      this.logger.warn('No IVERI_AUTH_SECRET configured — skipping webhook signature verification');
      return true;
    }

    try {
      const token = headers['authenticationtoken'] as string;
      if (!token) return false;

      const resource = '/webhooks/iveri';
      const data = JSON.stringify(payload);
      const timestamp = headers['timestamp'] as string ?? String(Math.floor(Date.now() / 1000));

      const expected = this.generateHmacSha256(
        this.authSecret,
        `${timestamp}${resource}${data}`,
      );

      return crypto.timingSafeEqual(
        Buffer.from(token, 'hex'),
        Buffer.from(expected, 'hex'),
      );
    } catch {
      return false;
    }
  }

  private generateHmacSha256(secret: string, data: string): string {
    return crypto.createHmac('sha256', secret).update(data, 'utf8').digest('hex');
  }

  private buildDigestHeaders(resource: string, data: string): Record<string, string> {
    if (!this.authSecret) return {};

    const timestamp = String(Math.floor(Date.now() / 1000));
    const token = this.generateHmacSha256(this.authSecret, `${timestamp}${resource}${data}`);
    const keyBase64 = Buffer.from(this.certificateId).toString('base64');

    return {
      AuthenticationToken: token,
      AuthenticationKey: keyBase64,
      AuthenticationKeyType: 'certificateid',
      AuthenticationKeyIdentifier: this.certificateId,
      Timestamp: timestamp,
    };
  }

  private async sendRequest<T>(path: string, body: unknown): Promise<T> {
    const data = JSON.stringify(body);
    const headers = this.buildDigestHeaders(path, data);

    try {
      const res = await this.http.post<T>(path, body, { headers });
      return res.data;
    } catch (err) {
      if (axios.isAxiosError(err)) {
        this.logger.error(
          { status: err.response?.status, data: err.response?.data, path },
          'iVeri HTTP error',
        );
        throw new GatewayException(
          `iVeri gateway HTTP error ${err.response?.status ?? 'unknown'}`,
          { responseData: err.response?.data },
        );
      }
      throw err;
    }
  }
}
