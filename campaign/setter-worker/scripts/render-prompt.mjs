// Writes the demo coach's full system prompt into campaign/setter-prompt.md
import { writeFileSync } from "node:fs";
import { COACHES } from "../src/coaches.js";
import { buildSystemPrompt } from "../src/prompt.js";

const prompt = buildSystemPrompt(COACHES.demo, { firstName: "", fields: {} });
const doc = `# AI Setter Prompt (demo coach)

Generated from \`setter-worker/src/prompt.js\` + \`setter-worker/src/coaches.js\`. Don't edit this file by hand: edit those, then run \`npm run render-prompt\`.

How it behaves:
- Qualifies in order: goal → past attempts → timeline → budget (budget last).
- Qualified (clear goal + starting within 30 days + can invest the minimum) → booking link, then confirms the time.
- Not qualified → free resource link, door left open.
- Injury / medical / pregnancy → no advice, asks about doctor/physio clearance, keeps qualifying. Gates on clearance, never rejects for a condition.
- Eating-disorder signs → no sale, no link, points to a doctor/dietitian + ANAD helpline. Crisis → 988.
- Never mentions AI. A sincere "is this a bot?" → sends nothing, hands the chat to the coach. It never denies being AI.

Health replies are built from trainer scope-of-practice rules (NASM, ACE, PAR-Q+). No public setter scripts covered this.

---

\`\`\`text
${prompt}
\`\`\`
`;
writeFileSync(new URL("../../setter-prompt.md", import.meta.url), doc);
console.log("wrote campaign/setter-prompt.md");
