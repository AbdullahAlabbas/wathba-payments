import { Module } from '@nestjs/common';
import { PrismaService } from './database/prisma.service.js';
import { PaymentsController } from './payments/payments.controller.js';
import { PaymentsService } from './payments/payments.service.js';
import { WebhooksController } from './webhooks/webhooks.controller.js';

@Module({
  controllers: [WebhooksController, PaymentsController],
  providers: [PrismaService, PaymentsService],
})
export class AppModule {}
