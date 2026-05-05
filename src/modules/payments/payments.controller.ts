import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import {
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { PaymentsService } from './payments.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { PaymentResponseDto } from './dto/payment-response.dto';
import { PaginatedPaymentsDto } from './dto/paginated-payments.dto';
import { ListPaymentsQueryDto } from './dto/list-payments-query.dto';
import { PaymentStatsDto } from './dto/payment-stats.dto';
import { AuditLogResponseDto } from './dto/audit-log-response.dto';
import { PaymentAttemptResponseDto } from './dto/payment-attempt-response.dto';
import { RequireApiKey } from '../../common/decorators/api-key.decorator';

@ApiTags('Payments')
@Controller({ path: 'payments', version: '1' })
@RequireApiKey()
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  // ── POST /v1/payments ──────────────────────────────────────────────────────
  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create a payment intent' })
  @ApiResponse({ status: 201, type: PaymentResponseDto })
  @ApiResponse({ status: 409, description: 'Idempotency conflict' })
  async createPayment(
    @Body() dto: CreatePaymentDto,
    @Req() req: Request,
  ): Promise<PaymentResponseDto> {
    const correlationId = req.headers['x-correlation-id'] as string;
    return this.paymentsService.createPayment(dto, correlationId);
  }

  // ── GET /v1/payments ───────────────────────────────────────────────────────
  @Get()
  @ApiOperation({ summary: 'List payments with filters and pagination' })
  @ApiResponse({ status: 200, type: PaginatedPaymentsDto })
  async listPayments(@Query() query: ListPaymentsQueryDto): Promise<PaginatedPaymentsDto> {
    return this.paymentsService.listPayments(query);
  }

  // ── GET /v1/payments/stats ─────────────────────────────────────────────────
  // Must be BEFORE :id to avoid route conflict
  @Get('stats')
  @ApiOperation({ summary: 'Payment statistics for dashboard' })
  @ApiQuery({ name: 'app_id', required: false })
  @ApiQuery({ name: 'from', required: false })
  @ApiQuery({ name: 'to', required: false })
  @ApiResponse({ status: 200, type: PaymentStatsDto })
  async getStats(
    @Query('app_id') appId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ): Promise<PaymentStatsDto> {
    return this.paymentsService.getStats(appId, from, to);
  }

  // ── GET /v1/payments/reference/:reference_id ───────────────────────────────
  // Must be BEFORE :id to avoid ParseUUIDPipe rejecting "reference" as non-UUID
  @Get('reference/:reference_id')
  @ApiOperation({ summary: 'Get payment by merchant reference ID' })
  @ApiParam({ name: 'reference_id' })
  @ApiResponse({ status: 200, type: PaymentResponseDto })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  async getPaymentByReference(
    @Param('reference_id') referenceId: string,
  ): Promise<PaymentResponseDto> {
    return this.paymentsService.findByReferenceId(referenceId);
  }

  // ── GET /v1/payments/:id ───────────────────────────────────────────────────
  @Get(':id')
  @ApiOperation({ summary: 'Get payment by ID' })
  @ApiParam({ name: 'id', description: 'Payment UUID' })
  @ApiResponse({ status: 200, type: PaymentResponseDto })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  async getPayment(@Param('id', ParseUUIDPipe) id: string): Promise<PaymentResponseDto> {
    return this.paymentsService.findById(id);
  }

  // ── GET /v1/payments/:id/audit ─────────────────────────────────────────────
  @Get(':id/audit')
  @ApiOperation({ summary: 'Get audit trail for a payment' })
  @ApiParam({ name: 'id', description: 'Payment UUID' })
  @ApiResponse({ status: 200, type: [AuditLogResponseDto] })
  async getAuditLogs(@Param('id', ParseUUIDPipe) id: string): Promise<AuditLogResponseDto[]> {
    return this.paymentsService.getAuditLogs(id);
  }

  // ── GET /v1/payments/:id/attempts ──────────────────────────────────────────
  @Get(':id/attempts')
  @ApiOperation({ summary: 'Get gateway attempt logs for a payment' })
  @ApiParam({ name: 'id', description: 'Payment UUID' })
  @ApiResponse({ status: 200, type: [PaymentAttemptResponseDto] })
  async getAttempts(@Param('id', ParseUUIDPipe) id: string): Promise<PaymentAttemptResponseDto[]> {
    return this.paymentsService.getAttempts(id);
  }
}
