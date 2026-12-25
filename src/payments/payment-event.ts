export const IDENTIFIER = /^[\x21-\x7e]{1,255}$/;

export const PAYMENT_EVENT_TYPES = [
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

export interface PaymentEvent {
  id: string;
  type: PaymentEventType;
  amount: number;
  currency: string;
  createdAt: Date;
}
