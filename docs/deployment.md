# Releasing the API

Secrets, bundle contents and the Docker context are checked by CI
(`pnpm test`, `pnpm check:bundle`). What follows are the decisions no check
can make.

## Release order

Run these as separate jobs, in this order, for every release:

```sh
DIRECT_URL='postgresql://localhost/placeholder' pnpm --filter @alibi/api run prisma:generate
DIRECT_URL='<neon direct URL>'   pnpm --filter @alibi/api run db:migrate:deploy
DATABASE_URL='<neon pooled URL>' pnpm --filter @alibi/api run db:seed
# then start the container (docker build --tag alibi-api .) with DATABASE_URL only
```

Migrations need the **direct** URL; everything else uses the **pooled** URL.
Never give the running API a `DIRECT_URL`. Secrets come from the platform's
secret store, never from files or build arguments.

## Topology

- Run exactly one long-lived API instance. The LLM generation queue and the
  room event bus live in process memory; a second instance would miss queued
  work and its clients would only see changes through the 20-second safety poll.
- Do not roll a deployment while a generation is running. Interrupted attempts
  are marked `SERVER_RESTARTED` at the next start.
- Hosts and proxies must allow long-lived responses and must not buffer
  `text/event-stream`. Serverless platforms that cut long responses are unsuitable.
- Keep `LLM_ENABLED=false` unless generation is wanted; enabling it also needs
  `OPENAI_API_KEY` and `GENERATION_ACCESS_KEY` on the server.
