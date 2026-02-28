import express from "express";

const app = express();
app.use(express.json({ limit: "5mb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, service: "mock", now: Date.now() });
});

app.post("/mock", async (req, res) => {
  const prompt = String(req.body?.prompt ?? "");
  const fakeTokenCount = Math.max(8, Math.floor(prompt.length * 1.3));

  res.json({
    id: `mock-${Date.now()}-${Math.floor(Math.random() * 99999)}`,
    model: "totally-fake-local-model",
    object: "chat.completion",
    created: Date.now(),
    usage: {
      prompt_tokens: fakeTokenCount,
      completion_tokens: 32,
      total_tokens: fakeTokenCount + 32,
    },
    output_text: `Fake local answer for prompt length ${prompt.length}`,
    echo_prompt: prompt,
  });
});

app.listen(3999, () => {
  console.log("Local mock server listening on http://127.0.0.1:3999");
});
