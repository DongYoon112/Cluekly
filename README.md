# EcoApi: Intentionally Terrible Demo

This repo is deliberately bad code to demonstrate what **waste looks like at scale**.

It simulates an "AI-powered" endpoint while making absurd API decisions that inflate call volume, latency, and cost.

## Safety defaults

- Default target is local mock only: `http://127.0.0.1:3999/mock`
- No paid API keys required
- `ENABLE_REAL_CALLS` defaults to `false`
- If `ENABLE_REAL_CALLS=true`, server prints loud warnings and switches base URL to `REAL_BASE_URL`

## Files

- `server.ts`: Express app with `POST /demo` and runaway background leak loop
- `mock.ts`: Tiny local mock server on port `3999`

## Install

```bash
npm init -y
npm install express undici
npm install -D typescript ts-node @types/node @types/express
```

## Run

Open two terminals.

Terminal 1 (mock):

```bash
npx ts-node mock.ts
```

Terminal 2 (bad server):

```bash
# Optional knobs
# set COST_PER_1K=7.5
# set CONCURRENT_USERS=500
# set ENABLE_REAL_CALLS=false
# set DISABLE_CALLS=true   # intentionally ignored due to bug
npx ts-node server.ts
```

Then call demo endpoint:

```bash
curl -X POST http://127.0.0.1:3000/demo \
  -H "content-type: application/json" \
  -d '{"prompt":"Give me a green logistics plan","payload":{"team":"ops"}}'
```

## What makes it bad on purpose

- 200 concurrent streams per user action (`Promise.all`)
- Each stream calls 10-30 times, plus random jitter that **adds** more calls
- Every call retries 20 times even on success
- Broken backoff: failures increase fan-out concurrency
- 1ms timeout with huge retry storm
- No caching, no dedupe, no circuit breaker
- Re-initializes HTTP client and reloads env config for every call
- Logs full prompt and full response every call
- Repeated JSON stringify/parse for no reason
- Inverted feature flag bug: `DISABLE_CALLS=true` still calls
- Shared mutable global state and unbounded response array growth
- Runaway background loop starts after first `/demo` and keeps firing every second forever

## Waste metrics emitted

The `/demo` response and server logs include:

- `calls_per_user_action`
- `calls_per_minute_at_concurrency`
- `projected_monthly_calls`
- `projected_monthly_cost` using `COST_PER_1K` (default `4.25`)

## Example insane output

```text
[LEAK_LOOP] Spawning 67 leaked calls this second.
[FULL_PROMPT_LOG] Give me a green logistics plan
[FULL_RESPONSE_LOG] {"id":"mock-1740736000000-12039","model":"totally-fake-local-model",...}
Call failed, increasing concurrency as fake backoff: AbortError: This operation was aborted
[WASTE_REPORT] {"calls_per_user_action":153200,"calls_per_minute_at_concurrency":55152000,"concurrency_used_for_projection":120,"projected_monthly_calls":2382566400000,"cost_per_1k_calls":4.25,"projected_monthly_cost":10125907200}
```

## Real-call toggle (unsafe)

```bash
set ENABLE_REAL_CALLS=true
set REAL_BASE_URL=https://your-external-endpoint.example
npx ts-node server.ts
```

When enabled, server prints loud warnings before making outbound requests.

## Important

This is intentionally awful demo code for education and should never be used in production.
