import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { buildEvent, sign, startApp } from './support.js';

const EXAMPLE_BODY =
  '{"id":"evt_0001","type":"payment.created","created_at":"2026-12-22T10:15:30.000Z","data":{"payment_id":"pay_1042","amount":15075,"currency":"SAR"}}';
const EXAMPLE_SIGNATURE = '0142d8b8810ca47918050fe4f98fcac7c5bf19ba7722431408350aa0f80f19c2';

let server: Awaited<ReturnType<typeof startApp>>;

before(async () => {
  server = await startApp();
});

after(() => server.app.close());

describe('signature', () => {
  it('accepts the signed example from the task', async () => {
    const response = await server.postRaw(EXAMPLE_BODY, EXAMPLE_SIGNATURE);
    assert.equal(response.status, 200);
  });

  it('rejects a wrong signature with 401', async () => {
    for (const signature of ['0'.repeat(64), 'short', '', EXAMPLE_SIGNATURE.toUpperCase()]) {
      const response = await server.postRaw(EXAMPLE_BODY, signature);
      assert.equal(response.status, 401, signature);
    }
  });

  it('rejects a missing signature with 401', async () => {
    const response = await server.postRaw(EXAMPLE_BODY);
    assert.equal(response.status, 401);
  });

  it('rejects a body changed after signing with 401', async () => {
    const response = await server.postRaw(EXAMPLE_BODY.replace('15075', '1'), EXAMPLE_SIGNATURE);
    assert.equal(response.status, 401);
  });

  it('checks the signature before the JSON', async () => {
    const response = await server.postRaw('{broken', EXAMPLE_SIGNATURE);
    assert.equal(response.status, 401);
  });

  it('verifies the raw bytes, not the parsed JSON', async () => {
    const spaced = JSON.stringify(JSON.parse(EXAMPLE_BODY), null, 2);
    assert.equal((await server.postRaw(spaced, sign(spaced))).status, 200);
    assert.equal((await server.postRaw(spaced, EXAMPLE_SIGNATURE)).status, 401);
  });
});

describe('event validation', () => {
  const expectStatus = async (event: unknown, status: number) => {
    const response = await server.post(event);
    assert.equal(response.status, status, JSON.stringify(event));
  };

  it('rejects invalid JSON with 400', async () => {
    for (const body of ['{broken', '', 'null', '[]', '"text"', '42']) {
      const response = await server.postRaw(body, sign(body));
      assert.equal(response.status, 400, body);
    }
  });

  it('rejects a missing field with 400', async () => {
    for (const field of ['id', 'type', 'created_at', 'data']) {
      await expectStatus(buildEvent('payment.created', {}, { [field]: undefined }), 400);
    }
    for (const field of ['payment_id', 'amount', 'currency']) {
      await expectStatus(buildEvent('payment.created', { [field]: undefined }), 400);
    }
  });

  it('rejects an amount that is not a positive whole number with 400', async () => {
    for (const amount of [0, -1, 150.75, '15075', null, Number.MAX_SAFE_INTEGER + 1]) {
      await expectStatus(buildEvent('payment.paid', { amount }), 400);
    }
  });

  it('rejects an invalid date with 400', async () => {
    for (const created_at of ['yesterday', '2026-02-30T00:00:00Z', '2026-12-22T10:15:30', 1]) {
      await expectStatus(buildEvent('payment.created', {}, { created_at }), 400);
    }
  });

  it('rejects an identifier the database cannot store with 400', async () => {
    await expectStatus(buildEvent('payment.created', {}, { id: 'evt_\u0000' }), 400);
    await expectStatus(buildEvent('payment.created', { payment_id: 'pay_\u0000' }), 400);
    await expectStatus(buildEvent('payment.created', { payment_id: 'p'.repeat(256) }), 400);
  });

  it('accepts an unknown event type', async () => {
    await expectStatus(buildEvent('payment.disputed'), 200);
    await expectStatus(buildEvent('payout.sent', {}, { data: { payout_id: 'po_1' } }), 200);
  });

  it('accepts extra fields', async () => {
    await expectStatus(buildEvent('payment.created', { method: 'mada' }, { version: 2 }), 200);
  });
});
