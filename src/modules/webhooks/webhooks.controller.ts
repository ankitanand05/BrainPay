import { Body, Controller, HttpCode, HttpStatus, Param, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiParam, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { WebhooksService } from './webhooks.service';

@ApiTags('Webhooks')
@Controller({ path: 'webhooks', version: '1' })
export class WebhooksController {
  constructor(private readonly webhooksService: WebhooksService) {}

  @Post(':gateway')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Receive payment gateway webhook (OOB notification)',
    description:
      'Accepts Out-of-Band transaction notifications from payment gateways. ' +
      'Signature is verified, payload is logged, then enqueued for async processing.',
  })
  @ApiParam({ name: 'gateway', enum: ['iveri'], description: 'Payment gateway identifier' })
  @ApiResponse({ status: 200, description: 'Webhook acknowledged' })
  @ApiResponse({ status: 400, description: 'Invalid payload' })
  async receiveWebhook(
    @Param('gateway') gateway: string,
    @Body() body: Record<string, unknown>,
    @Req() req: Request,
  ): Promise<{ received: boolean; logId: string }> {
    const correlationId = req.headers['x-correlation-id'] as string;

    const headers: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(req.headers)) {
      headers[key] = value;
    }

    return this.webhooksService.ingest({
      gatewayName: gateway,
      rawPayload: body,
      rawHeaders: headers,
      correlationId,
    });
  }
}
