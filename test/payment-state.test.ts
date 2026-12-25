import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { PaymentEvent } from '../src/payments/payment-event.js';
import { derivePaymentState } from '../src/payments/payment-state.js';
import { permutations } from './support.js';

let sequence = 0;

function event(type: PaymentEvent['type'], amount = 15075): PaymentEvent {
  sequence += 1;
  return {
    id: `evt_${sequence}`,
    type,
    amount,
    currency: 'SAR',
    createdAt: new Date(1_800_000_000_000 + sequence),
  };
}

function expectState(events: PaymentEvent[], status: string, amount: number | null, refunded = 0) {
  assert.deepEqual(derivePaymentState('pay_1', events), {
    payment_id: 'pay_1',
    status,
    amount,
    refunded_amount: refunded,
    currency: 'SAR',
  });
}

describe('payment rules', () => {
  it('has no state without events', () => {
    assert.equal(derivePaymentState('pay_1', []), null);
  });

  it('follows created, paid and failed', () => {
    expectState([event('payment.created')], 'created', 15075);
    expectState([event('payment.created'), event('payment.paid')], 'paid', 15075);
    expectState([event('payment.created'), event('payment.failed')], 'failed', 15075);
  });

  it('is refunded only once the refunds add up to the amount', () => {
    const paid = [event('payment.created'), event('payment.paid')];
    const first = event('payment.refunded', 15074);
    expectState([...paid, first], 'partially_refunded', 15075, 15074);
    expectState([...paid, first, event('payment.refunded', 1)], 'refunded', 15075, 15075);
  });

  it('reports refunds above the amount as they happened', () => {
    expectState(
      [event('payment.paid'), event('payment.refunded', 20000)],
      'refunded',
      15075,
      20000,
    );
  });

  it('counts a refund that arrives before the paid event', () => {
    expectState(
      [event('payment.created'), event('payment.refunded', 5000)],
      'partially_refunded',
      15075,
      5000,
    );
  });

  it('shows a null amount when only a refund has arrived', () => {
    expectState([event('payment.refunded', 5000)], 'partially_refunded', null, 5000);
  });

  it('keeps paid when a failed event also exists', () => {
    expectState([event('payment.failed'), event('payment.paid')], 'paid', 15075);
    expectState([event('payment.paid'), event('payment.failed')], 'paid', 15075);
  });

  it('gives the same state for every order of six events', () => {
    const events = [
      event('payment.created', 15000),
      event('payment.failed', 15000),
      event('payment.paid', 15075),
      event('payment.paid', 15075),
      event('payment.refunded', 5000),
      event('payment.refunded', 10075),
    ];
    for (const order of permutations(events)) expectState(order, 'refunded', 15075, 15075);
  });
});
