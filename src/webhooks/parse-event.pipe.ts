import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common';
import { type ClassConstructor, plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';
import { EventDto, PaymentDataDto } from './event.dto.js';

const PAYMENT_EVENT_TYPES = [
  'payment.created',
  'payment.paid',
  'payment.failed',
  'payment.refunded',
] as const;

export type PaymentEventType = (typeof PAYMENT_EVENT_TYPES)[number];

export interface ReceivedEvent {
  id: string;
  type: string;
  createdAt: Date;
  body: string;
  payment?: { paymentId: string; amount: number; currency: string };
}

@Injectable()
export class ParseEventPipe implements PipeTransform<unknown, ReceivedEvent> {
  transform(rawBody: unknown): ReceivedEvent {
    const body = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : '';
    const event = validate(EventDto, parseJson(body));
    const received = {
      id: event.id,
      type: event.type,
      createdAt: new Date(event.created_at),
      body,
    };
    if (!isPaymentEventType(event.type)) return received;

    const { payment_id: paymentId, amount, currency } = validate(PaymentDataDto, event.data);
    return { ...received, payment: { paymentId, amount, currency } };
  }
}

function isPaymentEventType(type: string): type is PaymentEventType {
  return (PAYMENT_EVENT_TYPES as readonly string[]).includes(type);
}

function parseJson(body: string): unknown {
  try {
    return JSON.parse(body);
  } catch {
    throw new BadRequestException('Body is not valid JSON');
  }
}

function validate<T extends object>(type: ClassConstructor<T>, value: unknown): T {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new BadRequestException('Event must be a JSON object');
  }
  const instance = plainToInstance(type, value);
  const errors = validateSync(instance);
  if (errors.length > 0) {
    throw new BadRequestException(
      errors.flatMap((error) => Object.values(error.constraints ?? {})),
    );
  }
  return instance;
}
