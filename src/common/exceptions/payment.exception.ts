import { HttpException, HttpStatus } from '@nestjs/common';

export class PaymentNotFoundException extends HttpException {
  constructor(id: string) {
    super({ statusCode: HttpStatus.NOT_FOUND, message: `Payment not found: ${id}`, error: 'NOT_FOUND' }, HttpStatus.NOT_FOUND);
  }
}

export class PaymentAlreadyExistsException extends HttpException {
  constructor(idempotencyKey: string) {
    super(
      { statusCode: HttpStatus.CONFLICT, message: `Payment already exists for idempotency key: ${idempotencyKey}`, error: 'CONFLICT' },
      HttpStatus.CONFLICT,
    );
  }
}

export class InvalidStateTransitionException extends HttpException {
  constructor(from: string, to: string) {
    super(
      {
        statusCode: HttpStatus.UNPROCESSABLE_ENTITY,
        message: `Invalid payment state transition: ${from} → ${to}`,
        error: 'INVALID_STATE_TRANSITION',
      },
      HttpStatus.UNPROCESSABLE_ENTITY,
    );
  }
}

export class GatewayException extends HttpException {
  constructor(message: string, details?: Record<string, unknown>) {
    super(
      { statusCode: HttpStatus.BAD_GATEWAY, message, error: 'GATEWAY_ERROR', details },
      HttpStatus.BAD_GATEWAY,
    );
  }
}
