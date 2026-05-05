import { CanActivate, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '../../../config/config.service';
export declare class ApiKeyGuard implements CanActivate {
    private readonly cfg;
    private readonly validKeys;
    private readonly headerName;
    constructor(cfg: ConfigService);
    canActivate(context: ExecutionContext): boolean;
}
