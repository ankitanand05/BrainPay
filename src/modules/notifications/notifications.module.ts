import { Module } from '@nestjs/common';
import { AppConfigModule } from '../../config/config.module';
import { RabbitMQModule } from '../../infrastructure/rabbitmq/rabbitmq.module';
import { EventPublisherService } from './event-publisher.service';

@Module({
  imports: [AppConfigModule, RabbitMQModule],
  providers: [EventPublisherService],
  exports: [EventPublisherService],
})
export class NotificationsModule {}
