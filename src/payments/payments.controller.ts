import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { IDENTIFIER } from '../webhooks/event.dto.js';
import { PaymentsService } from './payments.service.js';

@Controller('payments')
export class PaymentsController {
  constructor(private readonly payments: PaymentsService) {}

  @Get(':payment_id')
  async find(@Param('payment_id') paymentId: string) {
    const state = IDENTIFIER.test(paymentId) ? await this.payments.findState(paymentId) : null;
    if (!state) throw new NotFoundException('Payment not found');
    return state;
  }
}
