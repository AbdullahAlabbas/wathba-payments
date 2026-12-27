# Payment events receiver

A payment provider sends events. This service saves each one once and can always tell the current state of a payment, even when events arrive twice, late or all at the same moment.

**Live:** https://payments-5t3dmdnuoa-ww.a.run.app/payments/pay_1042 (the example payment from the task)

Built with NestJS, Prisma and PostgreSQL. Runs on Google Cloud Run in Doha. The decisions behind it are in [NOTES.md](NOTES.md).

## How it works

```mermaid
flowchart LR
  Provider[Payment provider] -- "POST /webhooks/payments" --> Run
  Client[Anyone asking] -- "GET /payments/{id}" --> Run
  subgraph Doha["Google Cloud, Doha"]
    Run[Cloud Run<br>1 to 3 instances] --> SQL[(Cloud SQL<br>PostgreSQL)]
    Run -- "reads secrets at startup" --> Secrets[Secret Manager]
  end
```

There is one table, `payment_events`, and requests only ever add rows to it. The state of a payment is calculated from its events when someone asks. Nothing stores a balance, so nothing can overwrite one.

### What happens to an event

```mermaid
sequenceDiagram
  participant P as Provider
  participant S as Service
  participant D as PostgreSQL
  P->>S: Event and X-Signature
  alt Signature does not match the raw body
    S-->>P: 401
  else Body is not a valid event
    S-->>P: 400
  else Valid event
    S->>D: Insert, skip if the id exists
    alt Saved, or already there
      D-->>S: Done
      S-->>P: 200
    else Database fails
      D--xS: Error
      S-->>P: 500, so the provider tries again
    end
  end
```

### Payment states

```mermaid
stateDiagram-v2
  [*] --> created
  created --> paid
  created --> failed
  paid --> partially_refunded: part of the amount
  paid --> refunded: the full amount
  partially_refunded --> refunded: refunds add up
```

## The hard cases

| What happens in real life          | What the service does                      | Test                                                                |
| ---------------------------------- | ------------------------------------------ | ------------------------------------------------------------------- |
| The same event arrives twice       | Saves it once                              | `counts a duplicate refund once`                                    |
| 50 copies arrive together          | PostgreSQL accepts one                     | `counts the same refund once when 50 copies arrive together`        |
| Events arrive in the wrong order   | Gives the same state for every order       | `gives the same state for every order of arrival`                   |
| A refund arrives before paid       | Counts it                                  | `counts a refund that arrives before the paid event`                |
| Only a refund has arrived          | Shows `"amount": null` until it knows more | `shows a null amount when only a refund has arrived`                |
| A failed event follows a paid one  | Stays paid                                 | `keeps paid when a failed event also exists`                        |
| The provider adds a new event type | Saves it and leaves the state alone        | `keeps the payment unchanged after an unknown event type`           |
| An id is reused with other content | Keeps the first and logs a warning         | `keeps the first event when an id is reused with different content` |
| The database is down               | Answers 500, never a false 200             | `never answers 200 when the event was not saved`                    |

The full list is in [docs/test-checklist.md](docs/test-checklist.md).

## Run it on a laptop

You need Docker with Compose.

```sh
cp .env.example .env
docker compose up --build
```

The service is now on http://localhost:3000. Send it the signed example from the task:

```sh
curl -i http://localhost:3000/webhooks/payments \
  -H 'Content-Type: application/json' \
  -H 'X-Signature: 0142d8b8810ca47918050fe4f98fcac7c5bf19ba7722431408350aa0f80f19c2' \
  -d '{"id":"evt_0001","type":"payment.created","created_at":"2026-12-22T10:15:30.000Z","data":{"payment_id":"pay_1042","amount":15075,"currency":"SAR"}}'

curl http://localhost:3000/payments/pay_1042
```

## Test it

The tests need Node 22, pnpm and a PostgreSQL. The one from Docker Compose works.

```sh
cp .env.example .env
docker compose up --detach db
pnpm install
pnpm migrate
pnpm test
```

Run the request tests against any running copy, including the live one:

```sh
LIVE_URL=https://payments-5t3dmdnuoa-ww.a.run.app pnpm test:live
```

Or click through it in Postman. Import [postman/payments.postman_collection.json](postman/payments.postman_collection.json) and run the requests from top to bottom. The collection signs them for you. To test the live service, set `baseUrl` to its address.

## Deploy it

```mermaid
flowchart LR
  PR[Pull request] --> Checks[Lint, tests,<br>Docker, secret scan]
  Checks --> Main[Merge to main]
  Main --> Image[Build image]
  Image --> Migrate[Run migrations]
  Migrate --> Deploy[Deploy]
  Deploy --> Live[Test the live address]
```

Every merge to `main` deploys itself. To set it up in a new Google Cloud project, create the infrastructure once:

```sh
export TF_VAR_project_id=your-project
export TF_VAR_webhook_secret=your-secret
gcloud storage buckets create "gs://$TF_VAR_project_id-tfstate" --location me-central1
terraform -chdir=infra init -backend-config="bucket=$TF_VAR_project_id-tfstate"
terraform -chdir=infra apply -var github_repository=you/your-repository
```

Then add these GitHub Actions variables. The last three come from `terraform output`.

| Variable                | Value                        |
| ----------------------- | ---------------------------- |
| `GCP_PROJECT`           | Your project id              |
| `GCP_REGION`            | `me-central1`                |
| `GCP_DEPLOYER`          | `deployer`                   |
| `GCP_IDENTITY_PROVIDER` | `workload_identity_provider` |
| `SERVICE_URL`           | `service_url`                |

## Where things are

```
src/webhooks    checks the signature and the event
src/payments    saves events and calculates the state
src/database    the Prisma connection
test            unit tests for the rules, request tests for everything else
infra           Terraform for Google Cloud
postman         the Postman collection
```
