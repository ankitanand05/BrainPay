import { Module } from '@nestjs/common';
import { ApiKeyGuard } from './guards/api-key.guard';
import { AppConfigModule } from '../../config/config.module';

@Module({
  imports: [AppConfigModule],
  providers: [ApiKeyGuard],
  exports: [ApiKeyGuard],
})
export class AuthModule {}
