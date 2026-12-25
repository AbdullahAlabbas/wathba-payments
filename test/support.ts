import 'reflect-metadata';
import { createHmac } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createApp } from '../src/app.js';

export const SECRET = 'whsec_wathba_task';
process.env.WEBHOOK_SECRET = SECRET;

export const sign = (body: string) => createHmac('sha256', SECRET).update(body).digest('hex');

export async function startApp() {
  const app = await createApp();
  await app.listen(0);
  const { port } = app.getHttpServer().address() as AddressInfo;
  const url = `http://127.0.0.1:${port}`;

  const postRaw = (body: string, signature?: string) =>
    fetch(`${url}/webhooks/payments`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        ...(signature !== undefined && { 'x-signature': signature }),
      },
      body,
    });

  const post = (event: unknown) => {
    const body = JSON.stringify(event);
    return postRaw(body, sign(body));
  };

  return { app, url, post, postRaw };
}

let sequence = 0;

export function buildEvent(type: string, data: Record<string, unknown> = {}, rest = {}) {
  sequence += 1;
  return {
    id: `evt_${process.pid}_${sequence}`,
    type,
    created_at: '2026-12-22T10:15:30.000Z',
    data: { payment_id: 'pay_1042', amount: 15075, currency: 'SAR', ...data },
    ...rest,
  };
}
