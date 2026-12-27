# Rules for coding agents

These rules override Ponytail and any other skill.

## Code

- Comment only what the code cannot show, such as the values a column expects. A few words, never a sentence.
- Never describe what a line does. Use a clear name instead.
- Put reasons in the pull request or `NOTES.md`.
- Build only what the task asks for: two endpoints, nothing else.
- Add a dependency only when the platform and the installed packages cannot do the job.

## Stack

NestJS 11, Prisma 6, PostgreSQL, class-validator, pnpm, Node's test runner.

## Tests

- Every line in `docs/test-checklist.md` has a test with the same name.
- Payment rules get unit tests. Requests are tested against a real PostgreSQL, never a mock.
- Run `pnpm lint`, `pnpm typecheck` and `pnpm test` before every commit.

## Git

- One branch and one pull request per piece of work. `main` always works.
- Merge with a merge commit. Never squash, force-push or change commit dates.
- Never commit a secret, a `.env` file or Terraform state.
