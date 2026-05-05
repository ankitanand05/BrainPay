import { HttpException } from '@nestjs/common';
export declare class PaymentNotFoundException extends HttpException {
    constructor(id: string);
}
export declare class PaymentAlreadyExistsException extends HttpException {
    constructor(idempotencyKey: string);
}
export declare class InvalidStateTransitionException extends HttpException {
    constructor(from: string, to: string);
}
export declare class GatewayException extends HttpException {
    constructor(message: string, details?: Record<string, unknown>);
}
