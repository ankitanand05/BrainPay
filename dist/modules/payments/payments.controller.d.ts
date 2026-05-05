import { Request } from 'express';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentResponseDto } from './dto/payment-response.dto';
import { PaginatedPaymentsDto } from './dto/paginated-payments.dto';
import { ListPaymentsQueryDto } from './dto/list-payments-query.dto';
import { PaymentStatsDto } from './dto/payment-stats.dto';
import { AuditLogResponseDto } from './dto/audit-log-response.dto';
import { PaymentAttemptResponseDto } from './dto/payment-attempt-response.dto';
export declare class PaymentsController {
    private readonly paymentsService;
    constructor(paymentsService: PaymentsService);
    createPayment(dto: CreatePaymentDto, req: Request): Promise<PaymentResponseDto>;
    listPayments(query: ListPaymentsQueryDto): Promise<PaginatedPaymentsDto>;
    getStats(appId?: string, from?: string, to?: string): Promise<PaymentStatsDto>;
    getPaymentByReference(referenceId: string): Promise<PaymentResponseDto>;
    getPayment(id: string): Promise<PaymentResponseDto>;
    getAuditLogs(id: string): Promise<AuditLogResponseDto[]>;
    getAttempts(id: string): Promise<PaymentAttemptResponseDto[]>;
}
