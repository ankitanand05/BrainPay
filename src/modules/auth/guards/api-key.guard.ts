import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '../../../config/config.service';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  private readonly validKeys: Set<string>;
  private readonly headerName: string;

  constructor(private readonly cfg: ConfigService) {
    const keys = (this.cfg.get('VALID_API_KEYS') ?? '').split(',').map((k) => k.trim()).filter(Boolean);
    this.validKeys = new Set(keys);
    this.headerName = this.cfg.get('API_KEY_HEADER') ?? 'x-api-key';
  }

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const apiKey = request.headers[this.headerName] as string;

    if (!apiKey || !this.validKeys.has(apiKey)) {
      throw new UnauthorizedException('Invalid or missing API key');
    }

    return true;
  }
}
