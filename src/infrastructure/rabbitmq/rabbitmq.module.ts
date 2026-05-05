import { Global, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { RabbitMQService } from './rabbitmq.service';
import { AppConfigModule } from '../../config/config.module';

@Global()
@Module({
  imports: [AppConfigModule],
  providers: [RabbitMQService],
  exports: [RabbitMQService],
})
export class RabbitMQModule {}
