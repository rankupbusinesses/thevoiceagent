# ManyChat + AI Setter Setup

How it fits together: **Instagram DM → ManyChat → your Cloudflare Worker → Gemini → Worker → ManyChat → reply.**
The worker (`setter-worker/`) stores each lead's chat history and returns clean fields ManyChat can use.

Cost: Cloudflare free, Gemini free tier (demo only), ManyChat Pro 14-day trial.
ManyChat menu names below may be slightly different in your account. The steps are the same.

---

## Part 1: Deploy the worker (once, ~20 min)

1. Make a free Cloudflare account: dash.cloudflare.com.
2. Get a free Gemini key: aistudio.google.com/apikey.
3. On your computer, in `campaign/setter-worker/`:

```bash
npx wrangler@3 login
```

```bash
npx wrangler@3 kv namespace create HISTORY
```

Paste the `id` it prints into `wrangler.toml` (replace `REPLACE_WITH_KV_ID`).

```bash
npx wrangler@3 secret put GEMINI_API_KEY
```

```bash
npx wrangler@3 secret put SETTER_SECRET
```

For `SETTER_SECRET`, type any long random password. ManyChat sends it so nobody else can use your worker.

```bash
npx wrangler@3 deploy
```

It prints your URL, like `https://ai-dm-setter.<you>.workers.dev`. Check that `<URL>/health` returns `{"ok":true}`.

4. Test the brain before touching ManyChat:

```bash
GEMINI_API_KEY=your_key npm run scenarios
```

Read every conversation it prints. Check the qualified lead gets the booking link, the injury lead gets no advice, the eating-disorder lead gets no link, and the bot question returns `handoff_coach` with no messages.

---

## Part 2: Demo IG + ManyChat (~45 min)

1. Make the demo IG: a **Professional (Creator/Business)** account as the generic "online fitness coach". Bio, 6-9 posts, link in bio. It has to look real.
2. ManyChat → sign up → connect the demo IG → start the **Pro trial**. External Request needs Pro.
3. In Instagram settings → Messages → **Allow access to messages** (ManyChat will ask).

### Custom user fields (Settings → Fields → User Fields, all Text)
`reply_1`, `reply_2`, `reply_3`, `ai_action`, `ai_flag`, `qualified`, `goal`, `budget`, `timeline`, `past_attempts`, `ai_status`

### Tags
`ai_handoff`, `flag_health`, `flag_ed_risk`, `booking_sent`, `downsell_sent`, `ai_error`, `split_ai`, `split_human`

---

## Part 3: The main flow: "AI Setter"

Trigger: **Default Reply** (Automation → Default Reply → Instagram), so it fires on any DM that isn't another keyword. Also add a keyword trigger `START` for coaches testing the demo.

Build these steps in order:

1. **Condition**: has tag `ai_handoff`? → **Yes**: stop (coach is handling it). **No**: continue.
2. **Action → External Request**
   - Method: `POST`
   - URL: `https://ai-dm-setter.<you>.workers.dev/chat?coach=demo`
   - Headers: `Content-Type: application/json` and `x-setter-secret: <your SETTER_SECRET>`
   - Body:
     ```json
     { "subscriber_id": "{{user_id}}", "first_name": "{{first_name}}", "message": "{{last_input_text}}" }
     ```
     Insert these with ManyChat's field picker. Use the system fields for user ID, first name and last text input.
   - **Response mapping**: `$.reply_1` → reply_1, `$.reply_2` → reply_2, `$.reply_3` → reply_3, `$.action` → ai_action, `$.flag` → ai_flag, `$.qualified` → qualified, `$.goal` → goal, `$.budget` → budget, `$.timeline` → timeline, `$.past_attempts` → past_attempts, `$.status` → ai_status.
   - Use **Test the request** to check it returns JSON.
3. **Smart Delay 4-8 seconds** (a person needs a moment to type).
4. **Condition** reply_1 is not empty → **Send Message** `{{reply_1}}`.
5. **Smart Delay 3 seconds** → **Condition** reply_2 not empty → **Send Message** `{{reply_2}}`.
6. **Smart Delay 3 seconds** → **Condition** reply_3 not empty → **Send Message** `{{reply_3}}`.
7. **Condition on ai_action**:
   - `handoff_coach` → add tag `ai_handoff` → **Notify Admins** ("Reply personally to {{first_name}}") → **mark the conversation Open in Live Chat**.
   - `send_booking` → add tag `booking_sent`.
   - `send_downsell` → add tag `downsell_sent`.
   - `error` → add tag `ai_error` → Notify Admins ("AI failed, reply manually").
8. **Condition on ai_flag**: `injury` / `medical` / `pregnancy` → add tag `flag_health`. `ed_risk` → add tag `flag_ed_risk` → Notify Admins. The AI keeps replying safely. The tag lets the coach check the chat.

Clear `reply_1..3` at the start of each run (Action → Clear User Field) so an old reply never gets sent twice.

### Handing a chat back to the AI
Make a small flow "AI back on": External Request to the same URL with body `{"subscriber_id":"{{user_id}}","reset":true}` → remove tag `ai_handoff`. The coach runs it from Live Chat when they're done.

---

## Part 4: 50/50 split vs a human setter (setter coaches only)

Put a **Randomizer** (50/50) before step 1:
- Path A → add tag `split_ai` → AI Setter flow.
- Path B → add tag `split_human` → do nothing (human setter replies from the IG inbox / Live Chat).

Track for 14 days: new conversations per tag, and calls booked per tag (the setter logs theirs in a sheet; booking_sent + confirmed times for the AI). Metric = **calls booked per 100 conversations.**

---

## Part 5: Reminders and the 24-hour rule

Instagram only lets businesses send automated messages **within 24 hours of the lead's last message**. ManyChat can't send a reminder 3 days later. So:
- Pre-call reminders come from the **coach's calendar tool** (Calendly/GHL email/SMS reminders). Turn them on at onboarding.
- The AI's confirmation message (after they reply with their booked time) is the in-DM touchpoint.

---

## Part 6: Your demo checklist
- [ ] `npm run scenarios` looks right
- [ ] DM the demo IG from your 2nd account, run the full flow until the booking link arrives
- [ ] Ask "is this a bot?" from a fresh account → no reply, admin notified
- [ ] Mention a knee injury → no advice, asks about physio/doctor
- [ ] Screenshot 3-4 of the best conversations for outreach replies
- [ ] Before real clients: switch Gemini to a paid key (free-tier data may be used by Google)

## Going live for a client
1. Add the coach's entry to `src/coaches.js` (from the onboarding intake).
2. `npx wrangler@3 deploy`
3. The coach connects their IG to **their own** ManyChat Pro trial and adds you as an admin.
4. Copy the flow (ManyChat → Share template) and change the URL to `?coach=<their key>`.
