import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class PaymentAttemptResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() payment_id: string;
  @ApiPropertyOptional() gateway_name: string;
  @ApiProperty() attempt_type: string;
  @ApiPropertyOptional() status: string;
  @ApiPropertyOptional() request_payload: Record<string, unknown>;
  @ApiPropertyOptional() response_payload: Record<string, unknown>;
  @ApiPropertyOptional() http_status_code: number;
  @ApiPropertyOptional() error_message: string;
  @ApiProperty() duration_ms: number;
  @ApiPropertyOptional() correlation_id: string;
  @ApiProperty() created_at: Date;
}
