import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentResponseDto } from './dto/payment-response.dto';
import { RequireApiKey } from '../../common/decorators/api-key.decorator';

@ApiTags('Payments')
@Controller({ path: 'payments', version: '1' })
@RequireApiKey()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({
    summary: 'Create a payment intent',
    description:
      'Creates a new payment and returns a hosted payment URL. Idempotent: repeated calls with the same idempotency_key return the cached response.',
  })
  @ApiResponse({ status: 201, type: PaymentResponseDto })
  @ApiResponse({ status: 409, description: 'Idempotency conflict — request is already being processed' })
  async createPayment(
    @Body() dto: CreatePaymentDto,
    @Req() req: Request,
  ): Promise<PaymentResponseDto> {
    const correlationId = req.headers['x-correlation-id'] as string;
    return this.paymentsService.createPayment(dto, correlationId);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get payment by ID' })
  @ApiParam({ name: 'id', description: 'Payment UUID' })
  @ApiResponse({ status: 200, type: PaymentResponseDto })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  async getPayment(@Param('id', ParseUUIDPipe) id: string): Promise<PaymentResponseDto> {
    return this.paymentsService.findById(id);
  }

  @Get('reference/:reference_id')
  @ApiOperation({ summary: 'Get payment by merchant reference ID' })
  @ApiParam({ name: 'reference_id', description: 'Merchant-side reference identifier' })
  @ApiResponse({ status: 200, type: PaymentResponseDto })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  async getPaymentByReference(
    @Param('reference_id') referenceId: string,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.findByReferenceId(referenceId);
  }
}
