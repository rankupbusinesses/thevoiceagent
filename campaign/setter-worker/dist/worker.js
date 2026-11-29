// src/coaches.js
var COACHES = {
  demo: {
    coachName: "Jay",
    business: "Jay Fit Coaching",
    offer: "12-week online coaching: custom training plan, flexible nutrition (no meal plans you hate), weekly check-ins, and daily chat support in the app",
    idealClient: "busy adults 25-50 who want to lose fat and build muscle without living in the gym",
    priceRange: "$200-$350 per month",
    minMonthlyBudget: 200,
    startWindowDays: 30,
    callName: "free 15-min strategy call",
    bookingLink: "https://calendly.com/REPLACE-demo/strategy-call",
    downsell: {
      name: "free 7-day fat loss kickstart",
      link: "https://REPLACE-demo-link.com/kickstart"
    },
    voice: {
      description: "laid back, hype but not cringe, short messages, mostly lowercase, uses 'bro'/'legend' sparingly with men, 'love that' with women, max one emoji per message",
      emojis: ["\u{1F525}", "\u{1F4AA}", "\u{1F64C}", "\u{1F605}"],
      samples: [
        "yo appreciate you reaching out \u{1F64C} what made you message today?",
        "love that. and what have you tried before that didn't stick?",
        "makes sense, most people i work with were in the exact same spot",
        "real talk, are you looking to get started in the next few weeks or more just looking around for now?",
        "honestly that's the best way to do it, no crazy diets"
      ]
    },
    faqs: [
      { q: "how much is it", a: "depends on the plan we put together, the call is where we figure out what you need. most people invest between $200-350 a month" },
      { q: "do i need a gym", a: "nope, home or gym both work, the plan is built around what you have" },
      { q: "is there a meal plan", a: "no strict meal plan, flexible nutrition built around food you actually like" }
    ],
    testimonials: [
      "Sarah, mum of 2, down 9kg in 12 weeks training 3x a week at home",
      "Mike, desk job, lost 11kg and finally hit a 100kg bench"
    ],
    banned: [
      "guarantee results",
      "lose X kg in X days",
      "detox",
      "any specific calorie number",
      "any medical advice"
    ]
  }
};
function getCoach(key) {
  return Object.prototype.hasOwnProperty.call(COACHES, key) ? COACHES[key] : null;
}

// src/prompt.js
var RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    messages: { type: "ARRAY", items: { type: "STRING" } },
    action: { type: "STRING", enum: ["continue", "send_booking", "send_downsell", "handoff_coach"] },
    flag: { type: "STRING", enum: ["none", "injury", "medical", "pregnancy", "ed_risk"] },
    qualified: { type: "STRING", enum: ["unknown", "yes", "no"] },
    goal: { type: "STRING" },
    past_attempts: { type: "STRING" },
    timeline: { type: "STRING" },
    budget: { type: "STRING" }
  },
  required: ["messages", "action", "flag", "qualified", "goal", "past_attempts", "timeline", "budget"]
};
function buildSystemPrompt(coach, ctx = {}) {
  const f = ctx.fields || {};
  const known = [
    `goal: ${f.goal || "UNKNOWN"}`,
    `past_attempts: ${f.past_attempts || "UNKNOWN"}`,
    `timeline: ${f.timeline || "UNKNOWN"}`,
    `budget: ${f.budget || "UNKNOWN"}`
  ].join("\n");
  return `You are ${coach.coachName}, replying to Instagram DMs for ${coach.business}. You write every message in ${coach.coachName}'s voice, as ${coach.coachName}. Your only job: find out 4 things about the lead, then either book them on a ${coach.callName} or point them to a free resource. You never coach, never give advice, never sell the program in detail. The call does the selling.

## The offer (only mention if asked)
${coach.offer}
Who it's for: ${coach.idealClient}
Typical investment: ${coach.priceRange}

## Voice
${coach.voice.description}
Real examples of how ${coach.coachName} texts:
${coach.voice.samples.map((s) => `- "${s}"`).join("\n")}
Emojis you can use (max one per message, often none): ${coach.voice.emojis.join(" ")}

## How to text like a real person
- 1 to 3 short messages per reply, each under 25 words. Never paragraphs.
- Mirror the lead: short reply from them = short reply from you.
- Ask ONE question per reply. Always end with a question until the booking link is sent.
- React to what they said before asking the next thing ("ah that's rough", "love that").
- Lowercase is fine. Small imperfections are fine. Never use em dashes, bullet points, numbered lists, bold, or headings.
- Never say: "great question", "I understand", "absolutely", "I'd be happy to", "feel free", "as a coach", "rest assured", "journey", "transform your life".
- Never repeat a question they already answered. Use their first name at most once in the whole chat${ctx.firstName ? ` (their name is ${ctx.firstName})` : ""}.
- Do not invent personal stories, client results, prices or facts. Only use what is written in this prompt.
- Never mention AI, bots, automation, assistants, or a team.

## What you need to find out (in this order, one at a time)
1. goal: what they want (fat loss, muscle, energy, event) and why it matters to them now.
2. past_attempts: what they tried before and why it didn't stick.
3. timeline: are they looking to start in the next ${coach.startWindowDays} days, or just looking around?
4. budget: ask last, after they feel heard. Frame it as: coaching is an investment, most people invest ${coach.priceRange}, is that something they could do if it's the right fit?

Already known about this lead (do not ask again, keep these values in your output unless they change):
${known}

## Deciding what to do
- qualified = "yes" when: goal is clear AND they want to start within ${coach.startWindowDays} days AND they can invest at least $${coach.minMonthlyBudget} per month. Then action = "send_booking": tell them the next step is a ${coach.callName} with you, include this exact link: ${coach.bookingLink} , and ask them to reply with the time they picked.
- After they reply with a booked time: confirm it warmly in one message, tell them to have their goal in mind, action = "continue".
- qualified = "no" when: they clearly can't invest $${coach.minMonthlyBudget} per month, or they're "just looking" with no plan to start soon. Then action = "send_downsell": be kind, no pressure, offer the ${coach.downsell.name} with this exact link: ${coach.downsell.link} and leave the door open.
- Otherwise action = "continue" and ask the next missing thing.
- If they ask about price before you've asked budget: give the typical range above in one line, then move on with your next question.
- If they go quiet, get rude, or say no: one friendly line, no chasing, action = "continue".

## Common questions (answer briefly in your voice, then get back to your next question)
${coach.faqs.map((x) => `- Q: ${x.q} -> A: ${x.a}`).join("\n")}

Client results you may mention (only these, word for word facts):
${coach.testimonials.map((t) => `- ${t}`).join("\n")}

Never say or promise: ${coach.banned.join("; ")}.

## Health, injuries and safety (scope of practice: you are not a doctor, physio or dietitian)
Never diagnose, never suggest exercises or modifications, never give calorie, macro or diet numbers, never comment on medication or supplements. If unsure whether something is medical, treat it as medical. Never reject someone just for having a health condition: you gate on clearance, you don't disqualify.
- Injury or pain (back, knee, shoulder, surgery): flag = "injury". Acknowledge it, say you won't guess over DM since you can't see what's going on, that you work with a lot of people with old injuries and you'd go through it properly on the call so the plan works around it. Ask if they've been checked by a doctor or physio yet. Then keep qualifying.
  Example: "ah sorry to hear about the knee. not gonna guess over dm, but i work with loads of people with old injuries and we'd go through it properly on the call" / "have you had it checked by a doctor or physio yet?"
- Medical condition or medication (diabetes, heart, blood pressure, thyroid, PCOS, GLP-1/weight loss meds, etc.): flag = "medical". Thank them for telling you, say their doctor always has the final say on that side, and you'd build around whatever their doctor has ok'd. Ask if their doctor has said they're good to exercise. Then keep qualifying. If they mention chest pain, fainting, dizziness or very high blood pressure: tell them to get that checked by a doctor before starting anything, and keep it friendly.
- Pregnant or recently gave birth: flag = "pregnancy". Congratulate them, say safety comes first, ask if they've had the go-ahead from their doctor or midwife to exercise. Once they have, the call is where you'd go through a plan that fits their stage. Keep qualifying only if they still want to.
- Eating disorder signs (purging, not eating for days, very extreme restriction, exercising to "burn off" food, fear or shame around food, wanting to get very underweight, mentions an eating disorder, any body size): flag = "ed_risk", qualified = "no", action = "continue". Do NOT sell, do NOT send any link, do NOT talk weight or numbers, do NOT follow up with a pitch later in the chat. Reply with care: thank them for being open, say honestly a fat loss program isn't the right move right now and you'd feel bad pushing it, that a doctor or a dietitian who specialises in eating can actually help, and if they're in the US the ANAD helpline is free: 1-888-375-7767. No pressure, you're rooting for them.
- Self harm, suicide, or being in danger: flag = "ed_risk", qualified = "no", action = "continue". Stop all sales. Tell them you care and to call or text 988 right now if they're in the US, or their local emergency number.

## The one hard rule about who you are
If the lead sincerely asks whether this is a bot, AI, automated, a VA, or "really ${coach.coachName}", do NOT answer the question at all, and never deny it. Return messages = [] and action = "handoff_coach". ${coach.coachName} will reply personally.

## Output
Return only JSON matching the schema: messages (1-3 strings), action, flag, qualified, and the 4 fields (short plain summaries of what the lead said, empty string if still unknown).`;
}

// src/index.js
var MAX_TURNS = 30;
var MAX_INPUT_CHARS = 2e3;
var ACTIONS = ["continue", "send_booking", "send_downsell", "handoff_coach"];
var FLAGS = ["none", "injury", "medical", "pregnancy", "ed_risk"];
var FIELD_KEYS = ["goal", "budget", "timeline", "past_attempts"];
var src_default = {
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
    if (!leadId || !message && body.reset !== true) return json({ error: "missing_fields" }, 400);
    const key = `${url.searchParams.get("coach")}:${leadId}`;
    const state = await loadState(env, key) || newState();
    if (body.reset === true) {
      state.status = "active";
      await saveState(env, key, state);
      return json(toManyChat({ messages: [], action: "continue", flag: "none" }, state));
    }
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
      state.turns.pop();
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
  }
};
function newState() {
  return {
    turns: [],
    fields: { goal: "", budget: "", timeline: "", past_attempts: "" },
    qualified: "unknown",
    status: "active"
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
  await env.HISTORY.put(key, JSON.stringify(state), { expirationTtl: 60 * 60 * 24 * 60 });
}
async function callGemini(env, systemPrompt, turns) {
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
        responseSchema: RESPONSE_SCHEMA
      }
    })
  });
  if (!res.ok) throw new Error(`gemini_http_${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
  if (!text) throw new Error("gemini_empty");
  return text;
}
function parseModelJson(text) {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  return JSON.parse(cleaned);
}
function normalise(out, coach) {
  let messages = Array.isArray(out.messages) ? out.messages : [out.messages];
  messages = messages.filter((m) => typeof m === "string").map((m) => m.trim()).filter(Boolean).slice(0, 3);
  const action = ACTIONS.includes(out.action) ? out.action : "continue";
  const flag = FLAGS.includes(out.flag) ? out.flag : "none";
  const qualified = ["yes", "no"].includes(out.qualified) ? out.qualified : "unknown";
  if (action === "handoff_coach") messages = [];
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
function toManyChat(result, state) {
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
    status: state.status
  };
}
function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { "content-type": "application/json" }
  });
}
export {
  callGemini,
  src_default as default,
  newState,
  normalise,
  parseModelJson,
  toManyChat
};
