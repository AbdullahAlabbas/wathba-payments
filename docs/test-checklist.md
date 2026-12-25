# Test checklist

## Signature

- accepts the signed example from the task
- rejects a wrong signature with 401
- rejects a missing signature with 401
- rejects a body changed after signing with 401
- checks the signature before the JSON
- verifies the raw bytes, not the parsed JSON

## Event validation

- rejects invalid JSON with 400
- rejects a missing field with 400
- rejects an amount that is not a positive whole number with 400
- rejects an invalid date with 400
- rejects an identifier the database cannot store with 400
- accepts an unknown event type
- accepts extra fields

## Payment state

- shows a created payment
- shows a paid payment
- shows a failed payment
- shows a partial refund
- shows a full refund made in several parts
- returns 404 for an unknown payment
- stores amounts above the 32-bit limit

## Real-life delivery

- keeps the payment unchanged after an unknown event type
- counts a duplicate refund once
- counts the same refund once when 50 copies arrive together
- counts different refunds that arrive together
- keeps the first event when an id is reused with different content
- gives the same state for every order of arrival
- counts a refund that arrives before the paid event
- shows a null amount when only a refund has arrived
- keeps paid when a failed event also exists
- never answers 200 when the event was not saved

## Payment rules

- has no state without events
- follows created, paid and failed
- is refunded only once the refunds add up to the amount
- reports refunds above the amount as they happened
- gives the same state for every order of six events
