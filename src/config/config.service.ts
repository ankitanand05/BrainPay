import { Injectable } from '@nestjs/common';
import { ConfigService as NestConfigService } from '@nestjs/config';

@Injectable()
export class ConfigService {
  constructor(private readonly nestConfig: NestConfigService) {}

  get<T = string>(key: string): T {
    return this.nestConfig.get<T>(key);
  }

  getOrThrow<T = string>(key: string): T {
    const value = this.nestConfig.get<T>(key);
    if (value === undefined || value === null || value === '') {
      throw new Error(`Missing required configuration: ${key}`);
    }
    return value;
  }

  get isProduction(): boolean {
    return this.get('NODE_ENV') === 'production';
  }

  get isDevelopment(): boolean {
    return this.get('NODE_ENV') === 'development';
  }

  get isTest(): boolean {
    return this.get('NODE_ENV') === 'test';
  }
}
