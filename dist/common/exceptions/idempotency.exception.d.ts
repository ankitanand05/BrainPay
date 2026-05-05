import { HttpException } from '@nestjs/common';
export declare class IdempotencyConflictException extends HttpException {
    constructor(key: string);
}
