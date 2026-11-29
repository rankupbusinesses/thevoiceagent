import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import worker, { normalise, parseModelJson } from "../src/index.js";
import { COACHES } from "../src/coaches.js";
import { buildSystemPrompt } from "../src/prompt.js";

const coach = COACHES.demo;

function memoryKV() {
  const store = new Map();
  return {
    store,
    async get(k) { return store.has(k) ? store.get(k) : null; },
    async put(k, v) { store.set(k, v); },
  };
}

let env;
let geminiReplies;
let geminiCalls;

beforeEach(() => {
  env = { SETTER_SECRET: "s3cret", GEMINI_API_KEY: "test", HISTORY: memoryKV() };
  geminiReplies = [];
  geminiCalls = [];
  globalThis.fetch = async (url, init) => {
    geminiCalls.push({ url, body: JSON.parse(init.body) });
    const next = geminiReplies.shift();
    if (next instanceof Error) return new Response("boom", { status: 500 });
    return new Response(
      JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(next) }] } }] }),
      { status: 200 },
    );
  };
});

function req(body, { secret = "s3cret", coachKey = "demo" } = {}) {
  return new Request(`https://w.example/chat?coach=${coachKey}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-setter-secret": secret },
    body: JSON.stringify(body),
  });
}

const base = { messages: ["yo"], action: "continue", flag: "none", qualified: "unknown", goal: "", past_attempts: "", timeline: "", budget: "" };

test("rejects wrong secret", async () => {
  const res = await worker.fetch(req({ subscriber_id: "1", message: "hi" }, { secret: "nope" }), env);
  assert.equal(res.status, 401);
});

test("rejects unknown coach", async () => {
  const res = await worker.fetch(req({ subscriber_id: "1", message: "hi" }, { coachKey: "__proto__" }), env);
  assert.equal(res.status, 400);
});

test("returns flat ManyChat fields and stores history + fields", async () => {
  geminiReplies.push({ ...base, messages: ["yo appreciate you reaching out", "what made you message today?"], goal: "lose 10kg for wedding" });
  const res = await worker.fetch(req({ subscriber_id: "42", message: "hey saw your post", first_name: "Amy" }), env);
  const out = await res.json();
  assert.equal(out.reply_1, "yo appreciate you reaching out");
  assert.equal(out.reply_2, "what made you message today?");
  assert.equal(out.reply_3, "");
  assert.equal(out.goal, "lose 10kg for wedding");
  const saved = JSON.parse(env.HISTORY.store.get("demo:42"));
  assert.equal(saved.turns.length, 2);
  assert.equal(saved.turns[1].role, "model");
});

test("keeps known fields when model returns empty ones", async () => {
  geminiReplies.push({ ...base, goal: "fat loss" });
  geminiReplies.push({ ...base, past_attempts: "keto, quit after 3 weeks" });
  await worker.fetch(req({ subscriber_id: "7", message: "a" }), env);
  const out = await (await worker.fetch(req({ subscriber_id: "7", message: "b" }), env)).json();
  assert.equal(out.goal, "fat loss");
  assert.equal(out.past_attempts, "keto, quit after 3 weeks");
  // second call's system prompt includes the known goal
  assert.match(geminiCalls[1].body.system_instruction.parts[0].text, /goal: fat loss/);
});

test("booking link is forced in when model forgets it", async () => {
  geminiReplies.push({ ...base, action: "send_booking", qualified: "yes", messages: ["sounds like a great fit", "grab a time here"] });
  const out = await (await worker.fetch(req({ subscriber_id: "9", message: "yes i can do that" }), env)).json();
  assert.equal(out.action, "send_booking");
  assert.equal(out.reply_3, coach.bookingLink);
  assert.equal(out.qualified, "yes");
});

test("bot question: handoff sends nothing and stays silent after", async () => {
  geminiReplies.push({ ...base, action: "handoff_coach", messages: ["no im real lol"] });
  const first = await (await worker.fetch(req({ subscriber_id: "5", message: "is this a bot?" }), env)).json();
  assert.equal(first.action, "handoff_coach");
  assert.equal(first.reply_1, "");
  const second = await (await worker.fetch(req({ subscriber_id: "5", message: "hello??" }), env)).json();
  assert.equal(second.action, "handoff_coach");
  assert.equal(second.reply_1, "");
  assert.equal(geminiCalls.length, 1, "no model call once handed off");
});

test("reset switches the AI back on after handoff", async () => {
  geminiReplies.push({ ...base, action: "handoff_coach" });
  await worker.fetch(req({ subscriber_id: "6", message: "are you ai" }), env);
  const r = await (await worker.fetch(req({ subscriber_id: "6", reset: true }), env)).json();
  assert.equal(r.status, "active");
  geminiReplies.push({ ...base, messages: ["back to it, what's the main goal?"] });
  const next = await (await worker.fetch(req({ subscriber_id: "6", message: "ok cool" }), env)).json();
  assert.equal(next.reply_1, "back to it, what's the main goal?");
});

test("gemini failure returns action=error with no reply", async () => {
  geminiReplies.push(new Error("down"));
  const out = await (await worker.fetch(req({ subscriber_id: "3", message: "hi" }), env)).json();
  assert.equal(out.action, "error");
  assert.equal(out.reply_1, "");
  assert.equal(JSON.parse(env.HISTORY.store.get("demo:3")).turns.length, 0);
});

test("normalise clamps bad values", () => {
  const r = normalise({ messages: ["a", "", "b", "c", "d"], action: "sell_hard", flag: "x", qualified: "maybe" }, coach);
  assert.deepEqual(r.messages, ["a", "b", "c"]);
  assert.equal(r.action, "continue");
  assert.equal(r.flag, "none");
  assert.equal(r.qualified, "unknown");
});

test("parseModelJson strips code fences", () => {
  assert.deepEqual(parseModelJson('```json\n{"a":1}\n```'), { a: 1 });
});

test("prompt contains the hard rules", () => {
  const p = buildSystemPrompt(coach, {});
  assert.match(p, /never deny it/);
  assert.match(p, /handoff_coach/);
  assert.match(p, /1-888-375-7767/);
  assert.match(p, /988/);
  assert.ok(p.includes(coach.bookingLink));
});
