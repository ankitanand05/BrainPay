import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    const status =
      exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;

    const message =
      exception instanceof HttpException
        ? exception.getResponse()
        : { message: 'Internal server error', error: 'INTERNAL_SERVER_ERROR' };

    const correlationId = request.headers['x-correlation-id'] as string;

    const errorBody = {
      ...(typeof message === 'string' ? { message } : (message as object)),
      path: request.url,
      method: request.method,
      timestamp: new Date().toISOString(),
      correlationId,
    };

    if (status >= 500) {
      this.logger.error(
        { err: exception, correlationId, path: request.url },
        `Unhandled exception: ${status}`,
      );
    }

    response.status(status).json(errorBody);
  }
}
