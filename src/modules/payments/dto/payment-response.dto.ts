import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { PaymentStatus } from '../enums/payment-status.enum';

export class PaymentResponseDto {
  @ApiProperty({ example: 'a1b2c3d4-...' })
  id: string;

  @ApiProperty({ example: 'amai' })
  app_id: string;

  @ApiProperty({ example: 'merchant_001' })
  merchant_id: string;

  @ApiPropertyOptional()
  customer_id: string;

  @ApiProperty({ example: 'ORDER-20240429-001' })
  reference_id: string;

  @ApiProperty({ example: 5000 })
  amount: number;

  @ApiProperty({ example: 'ZAR' })
  currency: string;

  @ApiProperty({ enum: PaymentStatus, example: PaymentStatus.CREATED })
  status: PaymentStatus;

  @ApiProperty({ example: 'iveri' })
  gateway_name: string;

  @ApiPropertyOptional()
  gateway_transaction_id: string;

  @ApiPropertyOptional({ description: 'Hosted payment page URL for the customer to complete payment' })
  payment_url: string;

  @ApiProperty()
  idempotency_key: string;

  @ApiPropertyOptional()
  failure_reason: string;

  @ApiPropertyOptional()
  metadata: Record<string, unknown>;

  @ApiProperty()
  created_at: Date;

  @ApiProperty()
  updated_at: Date;
}
