import { ConfigService as NestConfigService } from '@nestjs/config';
export declare class ConfigService {
    private readonly nestConfig;
    constructor(nestConfig: NestConfigService);
    get<T = string>(key: string): T;
    getOrThrow<T = string>(key: string): T;
    get isProduction(): boolean;
    get isDevelopment(): boolean;
    get isTest(): boolean;
}
