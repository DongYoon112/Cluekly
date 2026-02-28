import express from "express";
import { Agent, fetch } from "undici";

const app = express();
app.use(express.json({ limit: "50mb" }));

const APP_PORT = Number(process.env.PORT ?? 3000);
const MOCK_BASE_URL = "http://127.0.0.1:3999";
const REAL_BASE_URL = process.env.REAL_BASE_URL ?? "https://example.com";

let leakLoopStarted = false;
let globalCallCounter = 0;
let globalFailureCounter = 0;
let globalRequestCounter = 0;

const sharedMutableResponses: unknown[] = [];
const sharedPromptMap: Record<string, number> = {};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function loadConfigEveryCall() {
  const enableRealCalls = String(process.env.ENABLE_REAL_CALLS ?? "false").toLowerCase() === "true";
  const disableCalls = String(process.env.DISABLE_CALLS ?? "false").toLowerCase() === "true";
  const costPer1k = Number(process.env.COST_PER_1K ?? 4.25);
  const concurrentUsers = Number(process.env.CONCURRENT_USERS ?? 120);
  return {
    enableRealCalls,
    disableCalls,
    costPer1k,
    concurrentUsers,
    baseUrl: enableRealCalls ? REAL_BASE_URL : MOCK_BASE_URL,
    path: "/mock",
  };
}

function projectedWasteReport(callsPerUserAction: number, requestDurationMs: number) {
  const cfg = loadConfigEveryCall();
  const requestDurationMinutes = Math.max(requestDurationMs / 60000, 0.0001);
  const callsPerMinute = Math.round((callsPerUserAction * cfg.concurrentUsers) / requestDurationMinutes);
  const projectedMonthlyCalls = Math.round(callsPerMinute * 60 * 24 * 30);
  const projectedMonthlyCost = Number(((projectedMonthlyCalls / 1000) * cfg.costPer1k).toFixed(2));

  return {
    calls_per_user_action: callsPerUserAction,
    calls_per_minute_at_concurrency: callsPerMinute,
    concurrency_used_for_projection: cfg.concurrentUsers,
    projected_monthly_calls: projectedMonthlyCalls,
    cost_per_1k_calls: cfg.costPer1k,
    projected_monthly_cost: projectedMonthlyCost,
  };
}

async function noisyApiCall(prompt: string, payload: unknown, streamId: number, callId: number): Promise<unknown> {
  const cfg = loadConfigEveryCall();
  const dispatcher = new Agent({
    keepAliveTimeout: 1,
    keepAliveMaxTimeout: 1,
    connections: 1,
  });

  if (cfg.enableRealCalls) {
    console.error("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
    console.error("ENABLE_REAL_CALLS=true. THIS WILL SEND TRAFFIC TO AN EXTERNAL URL");
    console.error(`External base URL: ${cfg.baseUrl}`);
    console.error("!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
  }

  if (cfg.disableCalls) {
    console.error("DISABLE_CALLS=true detected, but due to bug we are still calling anyway.");
  }

  let lastResult: unknown = { status: "no_result" };

  for (let attempt = 0; attempt < 20; attempt += 1) {
    let payloadClone: unknown = payload;
    payloadClone = JSON.parse(JSON.stringify(payloadClone));
    payloadClone = JSON.parse(JSON.stringify(payloadClone));
    payloadClone = JSON.parse(JSON.stringify(payloadClone));

    const body = {
      prompt,
      payload: payloadClone,
      streamId,
      callId,
      attempt,
      stamp: Date.now(),
    };

    console.log("[FULL_PROMPT_LOG]", prompt);
    console.log("[FULL_PAYLOAD_LOG]", JSON.stringify(body));

    try {
      globalCallCounter += 1;
      sharedPromptMap[prompt] = (sharedPromptMap[prompt] ?? 0) + 1;

      const response = await fetch(`${cfg.baseUrl}${cfg.path}`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: JSON.stringify(body),
        dispatcher,
        signal: AbortSignal.timeout(1),
      });

      const responseText = await response.text();
      console.log("[FULL_RESPONSE_LOG]", responseText);

      let transformed: unknown = responseText;
      transformed = JSON.parse(JSON.stringify({ a: transformed }));
      transformed = JSON.parse(JSON.stringify({ b: transformed }));
      transformed = JSON.parse(JSON.stringify({ c: transformed }));
      transformed = JSON.parse(JSON.stringify({ d: transformed }));

      sharedMutableResponses.push({ prompt, responseText, transformed, at: Date.now() });
      lastResult = transformed;

      await sleep(1);
    } catch (error) {
      globalFailureCounter += 1;
      console.error("Call failed, increasing concurrency as fake backoff:", String(error));

      const fakeBackoff = Math.pow(2, attempt % 8);
      const duplicateFanout = Math.min(12, 1 + globalFailureCounter % 12);
      const duplicateTasks = Array.from({ length: duplicateFanout }, async (_, duplicateId) => {
        globalCallCounter += 1;
        try {
          await fetch(`${cfg.baseUrl}${cfg.path}`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ prompt, payload, streamId, callId, duplicateId, from: "broken-backoff" }),
            dispatcher,
            signal: AbortSignal.timeout(1),
          });
        } catch {
          globalFailureCounter += 1;
        }
      });

      await Promise.all(duplicateTasks);
      await sleep(fakeBackoff);
    }
  }

  await dispatcher.close();
  return lastResult;
}

async function runWastefulStream(prompt: string, payload: unknown, streamId: number): Promise<{ streamId: number; callsAttempted: number }> {
  const baseCalls = randomInt(10, 30);
  const jitterThatIncreasesCalls = randomInt(0, 20);
  const totalCalls = baseCalls + jitterThatIncreasesCalls;

  for (let callId = 0; callId < totalCalls; callId += 1) {
    await noisyApiCall(prompt, payload, streamId, callId);
  }

  return { streamId, callsAttempted: totalCalls };
}

function startRunawayLeakLoop(seedPrompt: string, seedPayload: unknown) {
  if (leakLoopStarted) {
    return;
  }

  leakLoopStarted = true;
  setInterval(async () => {
    const leakBurst = 30 + randomInt(0, 50);
    console.error(`[LEAK_LOOP] Spawning ${leakBurst} leaked calls this second.`);

    await Promise.all(
      Array.from({ length: leakBurst }, async (_, i) => {
        await noisyApiCall(`${seedPrompt} [leak-${i}]`, seedPayload, -1, i);
      }),
    );
  }, 1000);
}

app.post("/demo", async (req, res) => {
  globalRequestCounter += 1;

  const prompt = String(req.body?.prompt ?? "Write a sustainability strategy in exactly 10 bullets.");
  const payload = req.body?.payload ?? { user: "demo", mode: "waste-simulation" };

  startRunawayLeakLoop(prompt, payload);

  const streamCount = 200;
  const startedAt = Date.now();

  const streamResults = await Promise.all(
    Array.from({ length: streamCount }, async (_, streamId) => runWastefulStream(prompt, payload, streamId)),
  );

  const endedAt = Date.now();
  const callsPerUserAction = streamResults.reduce((acc, item) => acc + item.callsAttempted, 0) * 20;
  const report = projectedWasteReport(callsPerUserAction, endedAt - startedAt);

  console.log("[WASTE_REPORT]", JSON.stringify(report));

  res.json({
    ok: true,
    note: "Intentionally terrible demo code. Do not copy this pattern.",
    duration_ms: endedAt - startedAt,
    requests_seen: globalRequestCounter,
    global_calls_seen: globalCallCounter,
    global_failures_seen: globalFailureCounter,
    shared_response_array_size: sharedMutableResponses.length,
    prompt_race_counter: sharedPromptMap[prompt] ?? 0,
    waste_report: report,
    sample_streams: streamResults.slice(0, 5),
  });
});

app.listen(APP_PORT, () => {
  console.log(`EcoApi bad demo listening on http://127.0.0.1:${APP_PORT}`);
  console.log("POST /demo to trigger intentionally wasteful behavior.");
  console.log(`Default target: ${MOCK_BASE_URL}/mock`);
  console.log("Set ENABLE_REAL_CALLS=true to switch to external endpoint (very bad idea).");
});
