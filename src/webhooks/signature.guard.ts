import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

@Injectable()
export class SignatureGuard implements CanActivate {
  private readonly secret = requireSecret();

  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<Request>();
    const body = Buffer.isBuffer(request.body) ? request.body : Buffer.alloc(0);
    const expected = Buffer.from(createHmac('sha256', this.secret).update(body).digest('hex'));
    const received = Buffer.from(request.get('x-signature') ?? '');

    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      throw new UnauthorizedException('Signature does not match');
    }
    return true;
  }
}

function requireSecret() {
  const secret = process.env.WEBHOOK_SECRET;
  if (!secret) throw new Error('WEBHOOK_SECRET is not set');
  return secret;
}
