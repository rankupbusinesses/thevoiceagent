// AI DM setter: ManyChat External Request -> this worker -> Gemini -> back to ManyChat.
// Cloudflare Workers (free tier allows commercial use). Stores chat history in KV.

import { getCoach } from "./coaches.js";
import { buildSystemPrompt, RESPONSE_SCHEMA } from "./prompt.js";

const MAX_TURNS = 30; // history kept per lead
const MAX_INPUT_CHARS = 2000;
const ACTIONS = ["continue", "send_booking", "send_downsell", "handoff_coach"];
const FLAGS = ["none", "injury", "medical", "pregnancy", "ed_risk"];
const FIELD_KEYS = ["goal", "budget", "timeline", "past_attempts"];

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "GET" && url.pathname === "/health") {
      return json({ ok: true });
    }
    if (request.method !== "POST" || url.pathname !== "/chat") {
      return json({ error: "not_found" }, 404);
    }
    if (!env.SETTER_SECRET || request.headers.get("x-setter-secret") !== env.SETTER_SECRET) {
      return json({ error: "unauthorized" }, 401);
    }

    const coach = getCoach(url.searchParams.get("coach") || "");
    if (!coach) return json({ error: "unknown_coach" }, 400);

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: "bad_json" }, 400);
    }
    const leadId = String(body.subscriber_id || "").trim();
    const message = String(body.message || "").trim().slice(0, MAX_INPUT_CHARS);
    const firstName = String(body.first_name || "").trim().slice(0, 60);
    if (!leadId || (!message && body.reset !== true)) return json({ error: "missing_fields" }, 400);

    const key = `${url.searchParams.get("coach")}:${leadId}`;
    const state = (await loadState(env, key)) || newState();

    // Coach is done with a handed-off chat: ManyChat calls this with message "reset" to switch the AI back on.
    if (body.reset === true) {
      state.status = "active";
      await saveState(env, key, state);
      return json(toManyChat({ messages: [], action: "continue", flag: "none" }, state));
    }

    // Once handed to the coach, the AI stays silent until ManyChat resets it.
    if (state.status === "handoff") {
      return json(toManyChat({ messages: [], action: "handoff_coach", flag: "none" }, state));
    }

    state.turns.push({ role: "user", text: message });

    let result;
    try {
      const raw = await callGemini(env, buildSystemPrompt(coach, { firstName, fields: state.fields }), state.turns);
      result = normalise(parseModelJson(raw), coach);
    } catch (err) {
      console.log("gemini_error", String(err && err.message ? err.message : err));
      state.turns.pop(); // don't keep a lead message that got no reply; ManyChat retries/pings coach
      await saveState(env, key, state);
      return json(toManyChat({ messages: [], action: "error", flag: "none" }, state));
    }

    for (const k of FIELD_KEYS) {
      if (result[k]) state.fields[k] = result[k];
    }
    if (result.qualified !== "unknown") state.qualified = result.qualified;
    if (result.action === "handoff_coach") state.status = "handoff";
    if (result.action === "send_booking") state.status = "booking_sent";
    if (result.action === "send_downsell") state.status = "downsell_sent";

    if (result.messages.length) {
      state.turns.push({ role: "model", text: result.messages.join("\n") });
    }
    state.turns = state.turns.slice(-MAX_TURNS);
    await saveState(env, key, state);

    return json(toManyChat(result, state));
  },
};

export function newState() {
  return {
    turns: [],
    fields: { goal: "", budget: "", timeline: "", past_attempts: "" },
    qualified: "unknown",
    status: "active",
  };
}

async function loadState(env, key) {
  const raw = await env.HISTORY.get(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function saveState(env, key, state) {
  // 60-day expiry: Instagram only lets you reply within 24h anyway.
  await env.HISTORY.put(key, JSON.stringify(state), { expirationTtl: 60 * 60 * 24 * 60 });
}

export async function callGemini(env, systemPrompt, turns) {
  const model = env.GEMINI_MODEL || "gemini-2.5-flash";
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const res = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": env.GEMINI_API_KEY },
    body: JSON.stringify({
      system_instruction: { parts: [{ text: systemPrompt }] },
      contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
      generationConfig: {
        temperature: 0.8,
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
      },
    }),
  });
  if (!res.ok) throw new Error(`gemini_http_${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!text) throw new Error("gemini_empty");
  return text;
}

export function parseModelJson(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}

export function normalise(out, coach) {
  let messages = Array.isArray(out.messages) ? out.messages : [out.messages];
  messages = messages
    .filter((m) => typeof m === "string")
    .map((m) => m.trim())
    .filter(Boolean)
    .slice(0, 3);
  const action = ACTIONS.includes(out.action) ? out.action : "continue";
  const flag = FLAGS.includes(out.flag) ? out.flag : "none";
  const qualified = ["yes", "no"].includes(out.qualified) ? out.qualified : "unknown";

  if (action === "handoff_coach") messages = []; // coach answers personally, AI says nothing

  // Make sure links actually go out when the model forgets them.
  if (action === "send_booking") messages = ensureLink(messages, coach.bookingLink);
  if (action === "send_downsell") messages = ensureLink(messages, coach.downsell.link);

  const result = { messages, action, flag, qualified };
  for (const k of FIELD_KEYS) result[k] = typeof out[k] === "string" ? out[k].trim().slice(0, 200) : "";
  return result;
}

function ensureLink(messages, link) {
  if (messages.some((m) => m.includes(link))) return messages;
  const next = messages.slice(0, 2);
  next.push(link);
  return next;
}

// Flat fields so ManyChat's response mapping can save each one to a custom field.
export function toManyChat(result, state) {
  const [m1 = "", m2 = "", m3 = ""] = result.messages || [];
  return {
    reply_1: m1,
    reply_2: m2,
    reply_3: m3,
    action: result.action,
    flag: result.flag || "none",
    qualified: state.qualified,
    goal: state.fields.goal,
    budget: state.fields.budget,
    timeline: state.fields.timeline,
    past_attempts: state.fields.past_attempts,
    status: state.status,
  };
}

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json" },
  });
}
