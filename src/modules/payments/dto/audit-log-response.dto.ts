import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class AuditLogResponseDto {
  @ApiProperty() id: string;
  @ApiPropertyOptional() payment_id: string;
  @ApiProperty() event_type: string;
  @ApiPropertyOptional() from_status: string;
  @ApiPropertyOptional() to_status: string;
  @ApiPropertyOptional() metadata: Record<string, unknown>;
  @ApiPropertyOptional() actor: string;
  @ApiPropertyOptional() correlation_id: string;
  @ApiProperty() created_at: Date;
}
