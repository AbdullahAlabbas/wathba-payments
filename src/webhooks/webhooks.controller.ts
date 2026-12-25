import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ParseEventPipe, type ReceivedEvent } from './parse-event.pipe.js';
import { SignatureGuard } from './signature.guard.js';

@Controller('webhooks/payments')
export class WebhooksController {
  @Post()
  @HttpCode(200)
  @UseGuards(SignatureGuard)
  receive(@Body(ParseEventPipe) event: ReceivedEvent) {
    return { received: event.id };
  }
}
