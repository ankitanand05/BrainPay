import { HttpException, HttpStatus } from '@nestjs/common';

export class IdempotencyConflictException extends HttpException {
  constructor(key: string) {
    super(
      {
        statusCode: HttpStatus.CONFLICT,
        message: `A request with idempotency key '${key}' is already being processed.`,
        error: 'IDEMPOTENCY_CONFLICT',
      },
      HttpStatus.CONFLICT,
    );
  }
}
