import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { PaymentsService } from '../payments/payments.service.js';
import { ParseEventPipe, type ReceivedEvent } from './parse-event.pipe.js';
import { SignatureGuard } from './signature.guard.js';

@Controller('webhooks/payments')
export class WebhooksController {
  constructor(private readonly payments: PaymentsService) {}

  @Post()
  @HttpCode(200)
  @UseGuards(SignatureGuard)
  async receive(@Body(ParseEventPipe) event: ReceivedEvent) {
    await this.payments.record(event);
    return { received: event.id };
  }
}
