import { Request } from 'express';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentResponseDto } from './dto/payment-response.dto';
export declare class PaymentsController {
    private readonly paymentsService;
    constructor(paymentsService: PaymentsService);
    createPayment(dto: CreatePaymentDto, req: Request): Promise<PaymentResponseDto>;
    getPayment(id: string): Promise<PaymentResponseDto>;
    getPaymentByReference(referenceId: string): Promise<PaymentResponseDto>;
}
