import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import type { ReceivedEvent } from '../webhooks/parse-event.pipe.js';
import { derivePaymentState, PAYMENT_EVENT_TYPES, type PaymentEventType } from './payment-state.js';

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(private readonly prisma: PrismaService) {}

  async record({ payment, ...event }: ReceivedEvent) {
    const { count } = await this.prisma.paymentEvent.createMany({
      data: [{ ...event, ...payment }],
      skipDuplicates: true,
    });
    if (count === 0) await this.warnIfContentChanged(event);
  }

  async findState(paymentId: string) {
    const rows = await this.prisma.paymentEvent.findMany({
      where: { paymentId, type: { in: [...PAYMENT_EVENT_TYPES] } },
    });
    return derivePaymentState(
      paymentId,
      rows.map(({ id, type, amount, currency, createdAt }) => ({
        id,
        type: type as PaymentEventType,
        amount: Number(amount),
        currency: String(currency),
        createdAt,
      })),
    );
  }

  private async warnIfContentChanged({ id, body }: Pick<ReceivedEvent, 'id' | 'body'>) {
    const saved = await this.prisma.paymentEvent.findUnique({ where: { id } });
    if (saved?.body !== body) this.logger.warn(`Event ${id} was sent again with different content`);
  }
}
