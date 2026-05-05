import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsInt,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsPositive,
  IsString,
  Length,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';

export class CreatePaymentDto {
  @ApiProperty({ description: 'Client application identifier', example: 'amai' })
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  app_id: string;

  @ApiProperty({ description: 'Merchant identifier', example: 'merchant_001' })
  @IsString()
  @IsNotEmpty()
  @Length(1, 100)
  merchant_id: string;

  @ApiPropertyOptional({ description: 'Customer identifier within the app', example: 'customer_42' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  customer_id?: string;

  @ApiProperty({ description: 'Client-side reference ID (unique per merchant)', example: 'ORDER-20240429-001' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(255)
  reference_id: string;

  @ApiProperty({ description: 'Amount in smallest currency unit (e.g., cents)', example: 5000 })
  @IsInt()
  @IsPositive()
  @Min(1)
  amount: number;

  @ApiProperty({ description: 'ISO 4217 currency code', example: 'ZAR' })
  @IsString()
  @Matches(/^[A-Z]{3}$/, { message: 'Currency must be a 3-letter ISO code (e.g., ZAR)' })
  currency: string;

  @ApiPropertyOptional({ description: 'Cardholder/payer full name', example: 'John Doe' })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  cardholder_name?: string;

  @ApiPropertyOptional({ description: 'Cardholder email for payment link delivery', example: 'john@example.com' })
  @IsOptional()
  @IsEmail()
  cardholder_email?: string;

  @ApiPropertyOptional({ description: 'Short order description displayed to customer', example: 'School fees 2024' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  order_description?: string;

  @ApiPropertyOptional({ description: 'Arbitrary metadata (stored as JSONB)', example: { grade: '10', term: 'Q1' } })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;

  @ApiProperty({
    description: 'Client-generated idempotency key — prevents duplicate payments for same operation',
    example: 'idem_amai_order_001_20240429',
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  idempotency_key: string;
}
