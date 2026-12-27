# Notes

## The idea

Save every event once, then calculate the payment from its events. Duplicates, wrong order and simultaneous requests stop being special cases, because requests only add rows and never update one.

## What was checked, and how

- **Payment rules:** unit tests, including all 720 orders of six events.
- **Requests:** tests against a real PostgreSQL. They cover signatures, validation, duplicates, 50 simultaneous copies, all orders of arrival and a database that is down.
- **The tests themselves:** the agent planted bugs in a copy of the code to see if the tests noticed. One survived, and it showed that a query filter did nothing, so the filter is gone.
- **The Docker image:** CI starts it with Docker Compose and runs the request tests against it.
- **The live service:** the same request tests run against the Cloud Run address after every deploy.

The tests were written before the code. The full list is in [docs/test-checklist.md](docs/test-checklist.md).

## One thing the AI agent got wrong

It added up refunds without looking at the currency, so a USD refund would count as SAR, and no test covered it. I caught it while reviewing the test checklist. The task only uses halalas, so I left mixed currencies out and list that below as a limit.

CI caught another mistake: the Prisma command line tool was a development dependency, so the production image could not build.

## Decisions the task left open

- **Refund before paid:** it counts. A refund can only follow a payment.
- **Only a refund has arrived:** `partially_refunded`, with `amount` as `null`. Guessing an amount would be worse than admitting we do not know it yet.
- **Paid and failed both exist:** paid wins, because the money moved.
- **Unknown event types:** saved and answered with 200. A 400 would make the provider retry them forever.
- **Same id, different content:** the first one stays, and the service logs a warning.
- **Table design:** it follows 1NF, 2NF and 3NF, except `currency`, which repeats on purpose. Each row records what the provider sent, and rows never change.

## How it is deployed

Terraform creates everything in `infra`. Merging to `main` builds the image, runs the migrations, deploys and tests the live address. GitHub signs in to Google with short-lived credentials, so no key is stored.

**Region: Doha (`me-central1`).** It is the closest region to Saudi Arabia open to a personal account. Dammam needs invoiced billing or a contract through CNTXT. For real payments I would move to Dammam to keep the data in the Kingdom. The database is in the same region as the service, because every request needs it.

One instance always runs, so the provider never waits for a cold start.

## What was left out, and why

- **A queue:** each request is one insert. A queue would add a part that can fail.
- **Sharding and a cache:** one indexed table is enough here. If it outgrew one database, `payment_id` would be the key to split by.
- **A CDN:** events are writes, and payment state must be fresh.
- **A staging environment:** the live tests save test payments in the live database, and run after the new version is public. A real product would run them on staging first.
- **Mixed currencies:** all amounts are in halalas, as the task says. A payment that mixes currencies is not handled.
- **Authentication on `GET`:** the task describes it as open. Real payment data would need it.
- **Rate limiting:** it belongs in front of the service, strict on `GET` and generous on the webhook.
- **A highly available database:** this uses the smallest Cloud SQL size, with daily backups. Production would need a standby.

The webhook secret in this repository is the test secret from the task, and the `postgres` password is only for temporary test databases. The live database password is in Secret Manager.

## AI tools

Claude Code wrote the code, tests and infrastructure from a plan we agreed on first, with the Ponytail plugin to keep the code small. The rules it followed are in [CLAUDE.md](CLAUDE.md).
