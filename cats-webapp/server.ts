import express from "express";
import path from "node:path";

const app = express();
const port = Number(process.env.CAT_APP_PORT ?? 3100);

const cats = [
  { name: "Pickles", mood: "chaotic", hobby: "knocking pens off desks", color: "orange tabby" },
  { name: "Mocha", mood: "regal", hobby: "judging everyone silently", color: "smoke gray" },
  { name: "Pixel", mood: "curious", hobby: "attacking shoelaces", color: "black tuxedo" },
  { name: "Biscuit", mood: "sleepy", hobby: "napping in laundry baskets", color: "cream" },
  { name: "Comet", mood: "zoomy", hobby: "midnight hallway sprints", color: "white and ginger" },
];

const facts = [
  "Cats can rotate their ears independently to locate tiny sounds.",
  "A cat's nose print is unique, like a fingerprint.",
  "Many cats chirp when watching birds because excitement overloads their meow system.",
  "Cats spend a huge part of their day grooming to regulate scent and stress.",
  "The purr frequency range can have a calming effect on humans.",
];

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/cat-of-the-moment", (_req, res) => {
  const cat = cats[Math.floor(Math.random() * cats.length)];
  const fact = facts[Math.floor(Math.random() * facts.length)];
  res.json({
    ...cat,
    fact,
    generatedAt: new Date().toISOString(),
  });
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(port, () => {
  console.log(`Cats webapp running at http://127.0.0.1:${port}`);
});
