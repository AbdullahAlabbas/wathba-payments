import { IsInt, IsISO8601, IsObject, IsRFC3339, Matches, Max, Min } from 'class-validator';
import { IDENTIFIER } from '../payments/payment-event.js';

export class EventDto {
  @Matches(IDENTIFIER)
  id!: string;

  @Matches(IDENTIFIER)
  type!: string;

  @IsRFC3339()
  @IsISO8601({ strict: true })
  created_at!: string;

  @IsObject()
  data!: object;
}

export class PaymentDataDto {
  @Matches(IDENTIFIER)
  payment_id!: string;

  @IsInt()
  @Min(1)
  @Max(Number.MAX_SAFE_INTEGER)
  amount!: number;

  @Matches(/^[A-Z]{3}$/)
  currency!: string;
}
