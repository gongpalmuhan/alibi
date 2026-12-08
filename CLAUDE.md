# alibi

Checks: `pnpm build && pnpm test && pnpm check:bundle` (same as CI).

- `.env.local` points at the **production** Neon branch. Do not run the dev
  server, `test:neon`, migrations or seeds against it without asking first.
- Who may see which part of a scenario is a game rule. Route every new
  player-facing field through `apps/api/src/services/redact.ts` and extend
  `apps/api/src/__tests__/disclosure.test.ts` in the same change.
- After any committed change to a room, call `publishRoomChanged(code)` so
  open clients refetch. Signals carry no room data.
- The generation queue and room events are process-local: the API must run as
  a single long-lived instance.
