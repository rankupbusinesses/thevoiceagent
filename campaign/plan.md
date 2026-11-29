# AI DM Setter Outreach Plan — Fitness Coaches

## Context
Selling a done-for-you AI Instagram DM setter to fitness coaches, using a "free until it proves itself" offer. $0 budget, product not built yet, goal = first 3-5 founding clients as case studies. 100 questions answered; this file locks every decision and the build order. Everything lands in a new `campaign/` folder in this repo (the existing repo is an unrelated starter app — untouched).

## Locked decisions

**Offer**
- Free trial, coach-owned ManyChat 14-day trial = your trial (costs you $0).
- Setter coaches: 50/50 ManyChat Randomizer split vs human setter. Pay only if AI beats setter on **calls booked per 100 DMs**.
- No-setter coaches: pay only if AI beats their **own last-30-day booking rate** (audited on onboarding call, agreed in writing).
- Framing: challenge — "run it next to your setter 14 days free; if it doesn't book more, you pay nothing."
- Price: founding rate **$997/mo** (first 3-5, for case study + testimonial), then **$2,500/mo**. Month-to-month. Paid via **Whop**.
- Referrals asked right after a trial win.

**Target**
- Fitness coaches, 10k-100k followers. Split pitch: has setter vs DMs themselves.
- Lead signals: high comments per post + transformation/results posts.
- Source: manual IG hashtag search, logged to tracker.

**Stack**
- ManyChat Pro (coach's account, ~$29/mo after trial) → External Request → **Cloudflare Worker (free, `setter-worker/`)** → Gemini API. The worker stores chat history and returns flat fields ManyChat can map (ManyChat can't parse Gemini's nested JSON itself).
- Gemini free tier for demo only; paid API for live clients (cents/convo, from fee).
- Books into the coach's existing calendar.

**AI setter behaviour**
- Clones coach's voice from 20-30 DMs/captions.
- Qualifies on: goal, budget, timeline/urgency, past attempts.
- Qualified → booking link + confirmation + pre-call reminder.
- Unqualified → cheaper offer / free content.
- No sales handoff. Never volunteers or admits it's AI. On a sincere "are you a bot?" → goes silent, tags chat, pings coach to reply personally. (It will not deny being AI.)
- Medical/injury/eating-disorder → reply modelled on what real human setters say (research Reddit/setter forums during build).

**Outreach**
- Channels: IG DMs (main + backup account) + manual emails from main Workspace domain, low volume.
- Volume: 100+ DMs/day + 30 emails/day. (Risk accepted: IG action blocks.)
- Opener: fully custom, "missed DMs = lost sales" hook. Follow-ups templated.
- Follow-ups: 5+ on both channels; email every 2 days (day 0, 2, 4, 6, 8, 10). IG bumps = story replies/comments, not "just checking in".
- Email: lowercase 2-4 word subjects, plain text, no links/GIFs.
- After reply: screenshots of demo conversations + "DM [demo IG] START to test it". No Loom.
- Every email carries a postal address + "reply no" opt-out (CAN-SPAM).
- Close: 15-min onboarding call. Collect: offer/price/audience, 20-30 DMs/captions, calendar link + rules, 30-day baseline, FAQs/objections, testimonials, cheaper offer links, banned words/topics.
- End of trial: 1-page results report (no Loom) + Whop link.
- Main objection prepped: "AI will sound robotic."

**Your presence**
- IG: full 2-3 week content plan (demo clips + DM breakdowns) before outreach.
- Demo: generic "online fitness coach" demo IG, tested from a 2nd account; coach testers are treated as leads.
- Gmail pfp: animated GIF, no face — DM bubbles → calendar check, neon green on black, subtle 2-3s loop, 256×256, <5MB, strong first frame. Built in code (free), exported to GIF. Gmail only.
- Brand name: later.

## Build order (files in `campaign/`)
1. `campaign/setter-prompt.md` — **first.** Gemini system prompt for the demo coach: voice rules, 4-point qualifying flow, booking + reminder messages, unqualified routing, medical replies (from setter-forum research), bot-question silent handoff trigger, banned phrases.
2. `campaign/manychat-setup.md` — step-by-step: ManyChat Pro trial, IG connect, External Request to Gemini, conversation memory field, Randomizer split, handoff tag + coach notification.
3. `campaign/plan.md` — this plan + week-by-week timeline (below).
4. `campaign/leads.csv` — tracker: handle, followers, email, has_setter, avg_comments, transformation_posts, opener_notes, dm_date, email_date, fu1-fu5, status, notes.
5. `campaign/outreach-copy.md` — DM openers (setter / no-setter), email sequence (6 emails), IG bumps, reply → screenshots + live test message, objection replies.
6. `campaign/onboarding.md` — 15-min call script + intake checklist + baseline audit + written trial terms.
7. `campaign/trial-report-template.md` — 1-page results report.
8. `campaign/content-plan.md` — 3 weeks of IG posts/stories.
9. `campaign/pfp/` — HTML/SVG animation + Node/Playwright script rendering frames → GIF.

## Timeline (starts Mon Nov 30)
- **Wk 1 (Nov 30-Dec 6):** setter prompt + ManyChat demo build, IG bio/pfp, start content, start logging leads (goal 300).
- **Wk 2 (Dec 7-13):** demo convos → screenshots, content daily, warm DMs (engage with coaches' posts), leads to 600, copy finalised.
- **Wk 3 (Dec 14-20):** outreach live — ramp DMs 50 → 100+/day, 30 emails/day.
- **Wk 4+:** onboarding calls, first trials live, 14-day trials end → reports → $997 founding clients → referrals.

## Verification
- Setter prompt: run 6+ scripted test chats via Gemini API (qualified mom, no-budget lead, injury question, "is this a bot?", hostile lead, time-waster) and check each hits the right branch.
- ManyChat: DM the demo IG from the 2nd account end-to-end, confirm booking link + tag + notification fire.
- Pfp GIF: confirm 256×256, <5MB, loops, first frame readable; upload to Google Account and check in Gmail from another account.
- Commit all to `claude/practical-feynman-hlr3za` and push.
