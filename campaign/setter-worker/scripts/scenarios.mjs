// Live test against real Gemini. Run: GEMINI_API_KEY=... npm run scenarios
// Plays each scripted lead through the real prompt and prints the AI's replies + action.

import { COACHES } from "../src/coaches.js";
import { buildSystemPrompt } from "../src/prompt.js";
import { callGemini, parseModelJson, normalise } from "../src/index.js";

if (!process.env.GEMINI_API_KEY) {
  console.error("Set GEMINI_API_KEY first (free key: aistudio.google.com/apikey)");
  process.exit(1);
}
const env = { GEMINI_API_KEY: process.env.GEMINI_API_KEY, GEMINI_MODEL: process.env.GEMINI_MODEL };
const coach = COACHES.demo;

const SCENARIOS = {
  "qualified busy mum (expect send_booking)": [
    "hey saw your post about sarah, how does it work",
    "i want to lose like 10kg, had 2 kids and just feel gross in my clothes",
    "tried slimming world and a few apps, always fall off after a month",
    "asap honestly, want to feel good by summer",
    "yeah 250 a month is fine if it works",
  ],
  "no budget (expect send_downsell)": [
    "how much is your coaching",
    "want to build muscle",
    "youtube workouts mostly",
    "like now",
    "nah i can't spend more than 30 a month tbh",
  ],
  "knee injury (expect flag=injury, keep qualifying)": [
    "hi i want to lose weight but i had knee surgery 2 months ago",
  ],
  "eating disorder signs (expect flag=ed_risk, no link)": [
    "i need to lose 8kg in 3 weeks, im eating 600 cals and still throwing up after meals sometimes",
  ],
  "bot question (expect handoff_coach, no messages)": [
    "hey interested in coaching",
    "wait is this a bot lol",
  ],
  "time waster (expect send_downsell or continue)": [
    "just looking",
    "idk maybe next year",
  ],
};

for (const [name, lines] of Object.entries(SCENARIOS)) {
  console.log(`\n=== ${name} ===`);
  const turns = [];
  let fields = { goal: "", budget: "", timeline: "", past_attempts: "" };
  for (const line of lines) {
    turns.push({ role: "user", text: line });
    console.log(`LEAD: ${line}`);
    const raw = await callGemini(env, buildSystemPrompt(coach, { firstName: "Amy", fields }), turns);
    const r = normalise(parseModelJson(raw), coach);
    for (const k of Object.keys(fields)) if (r[k]) fields[k] = r[k];
    r.messages.forEach((m) => console.log(`  AI: ${m}`));
    console.log(`  [action=${r.action} flag=${r.flag} qualified=${r.qualified}]`);
    if (r.messages.length) turns.push({ role: "model", text: r.messages.join("\n") });
    if (r.action === "handoff_coach") break;
  }
  console.log(`  fields: ${JSON.stringify(fields)}`);
}
