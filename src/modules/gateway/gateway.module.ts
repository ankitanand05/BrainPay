import { Module } from '@nestjs/common';
import { GatewayFactory } from './gateway.factory';
import { IveriAdapter } from './adapters/iveri/iveri.adapter';
import { AppConfigModule } from '../../config/config.module';

@Module({
  imports: [AppConfigModule],
  providers: [IveriAdapter, GatewayFactory],
  exports: [GatewayFactory, IveriAdapter],
})
export class GatewayModule {}
