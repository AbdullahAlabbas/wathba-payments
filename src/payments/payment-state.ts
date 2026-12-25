export const PAYMENT_EVENT_TYPES = [
  'payment.created',
  'payment.paid',
  'payment.failed',
  'payment.refunded',
] as const;

export type PaymentEventType = (typeof PAYMENT_EVENT_TYPES)[number];

export interface PaymentEvent {
  id: string;
  type: PaymentEventType;
  amount: number;
  currency: string;
  createdAt: Date;
}

export type PaymentStatus = 'created' | 'paid' | 'failed' | 'partially_refunded' | 'refunded';

export interface PaymentState {
  payment_id: string;
  status: PaymentStatus;
  amount: number | null;
  refunded_amount: number;
  currency: string;
}

export function derivePaymentState(paymentId: string, events: PaymentEvent[]): PaymentState | null {
  const ordered = events.toSorted(
    (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : 1),
  );
  const first = (type: PaymentEventType) => ordered.find((event) => event.type === type);

  const paid = first('payment.paid');
  const failed = first('payment.failed');
  const original = paid ?? first('payment.created') ?? failed;
  const source = original ?? ordered[0];
  if (!source) return null;

  const amount = original?.amount ?? null;
  const refundedAmount = ordered
    .filter((event) => event.type === 'payment.refunded')
    .reduce((total, refund) => total + refund.amount, 0);

  const status = (): PaymentStatus => {
    if (refundedAmount > 0) {
      return amount !== null && refundedAmount >= amount ? 'refunded' : 'partially_refunded';
    }
    if (paid) return 'paid';
    return failed ? 'failed' : 'created';
  };

  return {
    payment_id: paymentId,
    status: status(),
    amount,
    refunded_amount: refundedAmount,
    currency: source.currency,
  };
}
