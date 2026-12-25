import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, beforeEach, describe, it } from 'node:test';
import { buildEvent, permutations, startApp } from './support.js';

let server: Awaited<ReturnType<typeof startApp>>;
let paymentId: string;

before(async () => {
  server = await startApp();
});

beforeEach(() => {
  paymentId = `pay_${randomUUID()}`;
});

after(() => server.app.close());

const event = (type: string, amount = 15075) => buildEvent(type, { payment_id: paymentId, amount });

async function send(...events: unknown[]) {
  for (const item of events) assert.equal((await server.post(item)).status, 200);
}

async function expectPayment(status: string, refunded_amount = 0, amount: number | null = 15075) {
  const response = await fetch(`${server.url}/payments/${paymentId}`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), {
    payment_id: paymentId,
    status,
    amount,
    refunded_amount,
    currency: 'SAR',
  });
}

describe('payment state', () => {
  it('shows a created payment', async () => {
    await send(event('payment.created'));
    await expectPayment('created');
  });

  it('shows a paid payment', async () => {
    await send(event('payment.created'), event('payment.paid'));
    await expectPayment('paid');
  });

  it('shows a failed payment', async () => {
    await send(event('payment.created'), event('payment.failed'));
    await expectPayment('failed');
  });

  it('shows a partial refund', async () => {
    await send(event('payment.created'), event('payment.paid'), event('payment.refunded', 5000));
    await expectPayment('partially_refunded', 5000);
  });

  it('shows a full refund made in several parts', async () => {
    await send(event('payment.created'), event('payment.paid'));
    await send(event('payment.refunded', 5000), event('payment.refunded', 5000));
    await expectPayment('partially_refunded', 10000);
    await send(event('payment.refunded', 5075));
    await expectPayment('refunded', 15075);
  });

  it('returns 404 for an unknown payment', async () => {
    for (const id of [paymentId, '%00', 'p'.repeat(300)]) {
      assert.equal((await fetch(`${server.url}/payments/${id}`)).status, 404, id);
    }
  });

  it('stores amounts above the 32-bit limit', async () => {
    await send(event('payment.paid', Number.MAX_SAFE_INTEGER));
    await expectPayment('paid', 0, Number.MAX_SAFE_INTEGER);
  });
});

describe('real-life delivery', () => {
  it('keeps the payment unchanged after an unknown event type', async () => {
    await send(event('payment.paid'), event('payment.disputed', 1));
    await expectPayment('paid');
  });

  it('counts a duplicate refund once', async () => {
    const refund = event('payment.refunded', 5000);
    await send(event('payment.paid'), refund, refund);
    await expectPayment('partially_refunded', 5000);
  });

  it('counts the same refund once when 50 copies arrive together', async () => {
    await send(event('payment.paid'));
    const refund = event('payment.refunded', 5000);
    const responses = await Promise.all(Array.from({ length: 50 }, () => server.post(refund)));
    assert.ok(responses.every(({ status }) => status === 200));
    await expectPayment('partially_refunded', 5000);
  });

  it('counts different refunds that arrive together', async () => {
    await send(event('payment.paid'));
    const refunds = Array.from({ length: 50 }, () => event('payment.refunded', 100));
    const responses = await Promise.all(refunds.map((refund) => server.post(refund)));
    assert.ok(responses.every(({ status }) => status === 200));
    await expectPayment('partially_refunded', 5000);
  });

  it('keeps the first event when an id is reused with different content', async () => {
    const refund = event('payment.refunded', 5000);
    await send(event('payment.paid'), refund);
    await send({ ...refund, data: { ...refund.data, amount: 9999 } });
    await expectPayment('partially_refunded', 5000);
  });

  it('gives the same state for every order of arrival', async () => {
    const orders = permutations(['created', 'paid', 'first refund', 'second refund']);
    for (const order of orders) {
      paymentId = `pay_${randomUUID()}`;
      const events: Record<string, unknown> = {
        created: event('payment.created'),
        paid: event('payment.paid'),
        'first refund': event('payment.refunded', 5000),
        'second refund': event('payment.refunded', 10075),
      };
      await send(...order.map((name) => events[name]));
      await expectPayment('refunded', 15075);
    }
  });

  it('counts a refund that arrives before the paid event', async () => {
    await send(event('payment.created'), event('payment.refunded', 5000));
    await expectPayment('partially_refunded', 5000);
  });

  it('shows a null amount when only a refund has arrived', async () => {
    await send(event('payment.refunded', 5000));
    await expectPayment('partially_refunded', 5000, null);
  });

  it('keeps paid when a failed event also exists', async () => {
    await send(event('payment.created'), event('payment.paid'), event('payment.failed'));
    await expectPayment('paid');
  });

  it('never answers 200 when the event was not saved', async () => {
    const databaseUrl = process.env.DATABASE_URL;
    process.env.DATABASE_URL = 'postgresql://nobody@127.0.0.1:1/none';
    const broken = await startApp();
    process.env.DATABASE_URL = databaseUrl;
    const response = await broken.post(event('payment.paid'));
    await broken.app.close();
    assert.equal(response.status, 500);
  });
});
