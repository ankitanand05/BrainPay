import { ApiProperty } from '@nestjs/swagger';

export class PaymentStatusCountDto {
  @ApiProperty() CREATED: number;
  @ApiProperty() PENDING: number;
  @ApiProperty() SUCCESS: number;
  @ApiProperty() FAILED: number;
  @ApiProperty() EXPIRED: number;
  @ApiProperty() REVERSED: number;
  @ApiProperty() UNKNOWN: number;
}

export class PaymentStatsDto {
  @ApiProperty({ description: 'Total payment count in the period' })
  total: number;

  @ApiProperty({ description: 'Total amount in smallest currency unit (sum of all successful payments)' })
  total_successful_amount: number;

  @ApiProperty({ description: 'Success rate as a percentage (0-100)', example: 87.4 })
  success_rate: number;

  @ApiProperty({ type: PaymentStatusCountDto })
  by_status: PaymentStatusCountDto;

  @ApiProperty({ description: 'Number of unique app_ids in the period' })
  active_tenants: number;
}
