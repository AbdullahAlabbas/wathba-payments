import type { PaymentEvent, PaymentEventType } from './payment-event.js';

export interface PaymentState {
  payment_id: string;
  status: 'created' | 'paid' | 'failed' | 'partially_refunded' | 'refunded';
  amount: number | null;
  refunded_amount: number;
  currency: string;
}

export function derivePaymentState(paymentId: string, events: PaymentEvent[]): PaymentState | null {
  const ordered = events.toSorted(byCreationThenId);
  const first = (type: PaymentEventType) => ordered.find((event) => event.type === type);

  const paid = first('payment.paid');
  const failed = first('payment.failed');
  const charge = paid ?? first('payment.created') ?? failed;
  const currency = (charge ?? ordered[0])?.currency;
  if (!currency) return null;

  const amount = charge?.amount ?? null;
  const refundedAmount = ordered
    .filter((event) => event.type === 'payment.refunded')
    .reduce((total, refund) => total + refund.amount, 0);

  return {
    payment_id: paymentId,
    status: refundStatus(amount, refundedAmount) ?? (paid ? 'paid' : failed ? 'failed' : 'created'),
    amount,
    refunded_amount: refundedAmount,
    currency,
  };
}

function refundStatus(amount: number | null, refundedAmount: number) {
  if (refundedAmount === 0) return null;
  return amount !== null && refundedAmount >= amount ? 'refunded' : 'partially_refunded';
}

function byCreationThenId(a: PaymentEvent, b: PaymentEvent) {
  return a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : 1);
}
