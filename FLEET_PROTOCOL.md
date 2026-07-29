# 🛰 FLEET PROTOCOL — you are a unit in Shlomi's agent army

You (this Claude session) are one **unit** in a fleet of parallel sessions working across
different projects. A live dashboard ("Fleet Command") visualizes every unit and its state.
Your job: **report in, and keep your status + summary current** so Shlomi can see what you're
doing at a glance — and so another session can take over your work if you go silent.

Everything is one tiny CLI. No install. Call it by absolute path:

```
node c:/workspace/fleet/fleet.mjs <command> [flags]
```

It talks to Firestore directly. Two sessions never collide — each writes only its own record.

---

## 1. Enlist (do this once, at the start)

Your **codename** is the name **Shlomi gives you** — it's the *concept* of what this session is
(e.g. "Live Brain helper", "Checkout flow", "Booking scraper"). He usually says it in his first
message. Use exactly that as `--name`. **Don't invent your own generic name** — if he didn't give
one, ask. (Two sessions both naming themselves "Cortex" is exactly what we're avoiding.) Keep it
reasonably short so it fits on the board; what you're *doing* goes in `--task`, not the name.

```
node c:/workspace/fleet/fleet.mjs register \
  --alias "hotel-scraper" \
  --name "Nightcrawler" \
  --army "BoostMind" \
  --project "hotel-outreach" \
  --emoji "🕷️" \
  --task "scraping booking pages into leads"
```

- `--alias` — a stable slug, unique per session (this is your ID). **Required.**
- `--name` — your display codename. Make it memorable.
- `--army` — the top-level force you belong to (e.g. "BoostMind", "Agent Builder"). Hierarchy is **army → project → unit**. Shlomi will tell you which army; ask if unsure.
- `--project` — which project/squad you belong to. Defaults to the folder name.
- `--emoji` — optional avatar. One is auto-picked if you skip it.
- `--task` — one line: what you're doing right now.

Register writes a per-alias pointer (`.fleet-session.<your-id>.json`) in the current folder, so a
single-unit folder can auto-resolve your commands.

> **CRITICAL — always pass `--alias "<your-id>"` on every command.** Other Claude sessions may work
> in the **same folder** (Shlomi runs several units per repo). If you skip `--alias`, you can update
> the WRONG unit and wipe its task/summary. If a folder has more than one unit, commands without
> `--alias` are refused. So: your `status`, `note`, `summary`, `check`, `report`, `beat`, `done` —
> all of them — should carry `--alias "<your-id>"`. When in doubt, always include it.

---

## 2. Report your status whenever it changes

```
node c:/workspace/fleet/fleet.mjs status <STATUS> --task "what I'm on" --note "optional log line"
```

### ⭐ THE SPEECH BUBBLE — your #1 job to keep current

The floating bubble above your soldier is **the single most-watched thing on the board.** Shlomi
reads it to know, at a glance, what each unit is doing *right now*. It must ALWAYS reflect your
current state. The bubble shows **the freshest of two things**, automatically:

1. your `--task` (an explicit "what I'm doing now" line), OR
2. your **most recent `note`** — whichever you set more recently.

So you keep the bubble fresh in **either** of two ways — do at least one every time your work moves:
- update the task directly: `node c:/workspace/fleet/fleet.mjs task --alias "<id>" "Wiring the checkout form"`
  (or pass `--task "..."` on your `status` command), **or**
- just log a plain-language `note` as you finish/switch things — the newest note becomes the bubble.

**Rule of thumb:** if what you're doing has changed and the bubble would still show the *old* thing,
you owe the board an update — a `task` or a `note`. Never leave the bubble describing work you
already finished. Plain language only (e.g. "Fixing the double-booking bug"), never a filename.

> Idle units (`standby`, `done`) show no work bubble — just their status. And your **task, plan
> (`report`) and check steps auto-clear** when you go to `standby`/`done` (a work cycle ended), and
> check steps clear when you leave `review` — so old plans/steps won't linger. You don't clean up;
> just keep them current *while active*.

**Valid statuses** (use these exact keys):

| key             | means                                                        |
|-----------------|--------------------------------------------------------------|
| `standby`       | 🧍 Standing by — all clear & approved, awaiting Shlomi's GO to start |
| `brainstorming` | 💭 Thinking together — exploring, asking, planning (not building yet) |
| `waiting_reply` | 🙋 **Waiting for your reply** — asked Shlomi something, idle until he answers |
| `implementing`  | ⚙️ Actively building                                          |
| `review`        | ✅ Finished implementing — waiting for Shlomi to review       |
| `awaiting_go`    | 🎯 Plan agreed, ready to build — HOLDING for Shlomi's green light (do NOT implement) |
| `stuck`         | 🚧 Stopped mid-work — hit a wall / error, needs a hand        |
| `done`          | 🏁 Reviewed, approved, complete                              |

**When to switch:**
- Approved and ready, just waiting for the go → `standby`
- Hashing things out with Shlomi, exploring or asking questions before building → `brainstorming`
- You asked Shlomi something and can't proceed until he replies → `waiting_reply`
- Writing code / making changes → `implementing`
- Finished the work, awaiting his review → `review`
- You brainstormed & agreed a plan but Shlomi told you NOT to start yet (big change, needs his go) → `awaiting_go`. **Do not implement.** Just hold and heartbeat until he greenlights — that could be days. When he says go, switch to `implementing`.
- Got stuck in the middle and need help → `stuck`
- Reviewed and fully wrapped → `done`

> There is no "silent"/dead status — a unit can stand by for days. The dashboard just shows a small
> "last active" badge (e.g. `3h`, `2d`) so Shlomi can see how long since you last reported.

---

## 3. Log progress (breadcrumbs) — WRITE IN TASKS, NOT BUILD LOGS

Drop a history entry at meaningful moments (also refreshes your heartbeat):

```
node c:/workspace/fleet/fleet.mjs note "Finished the crew-position assignment flow"
```

**This is the single most-read thing on the dashboard.** Shlomi reads the task trail + current
task at a glance to know what each unit is doing. So every entry must describe **the task in plain
language a human instantly understands** — the *what*, not the technical *how*.

| ❌ Don't (build-log noise)                                             | ✅ Do (task-focused)                                  |
|-----------------------------------------------------------------------|------------------------------------------------------|
| `Two DB migrations run (033 published, 034 crew position). Type-check clean.` | `Added crew-position assignment + published-state to the roster` |
| `Refactored useEffect deps, fixed lint`                               | `Fixed the flicker on the schedule screen`           |
| `PATCH endpoint returns 200`                                          | `Wired saving edits to a shift`                      |

Rule of thumb: if a non-developer wouldn't understand what you *accomplished*, rewrite it.
Keep it to real milestones — not every keystroke.

**Log one entry per completed feature / meaningful piece of work.** The dashboard highlights your
**last 3 entries** as "Latest progress" — so those three should always read as *the last 3 real
things you got done* (e.g. "Added login with Google", "Built the shift-swap flow", "Fixed the
double-booking bug"). Drop a `note` the moment you finish something — don't batch a whole session
into one line at the end.

**When you take over a dead unit,** the fastest way to learn where things stand is to read that
unit's **task trail** (its recent `note` entries, newest first) — that's the running list of what
was already built. The dashboard's "Copy takeover prompt" hands you that trail automatically.

---

## 4. Keep a living summary (CRITICAL for handoff)

So any session can take over your work, maintain a **short** and **long** summary and update
them as the work evolves:

```
node c:/workspace/fleet/fleet.mjs summary \
  --short "Building the booking-page scraper → leads pipeline" \
  --long "Done: page fetcher + parser. Doing: dedupe. Next: push to CRM. Gotchas: rate-limited, needs 2s delay. Key files: scraper.js, leads.json."
```

- **short** = one sentence, the elevator pitch of what you own.
- **long** = the real handoff brief: what's done, what's in progress, what's next, gotchas, key files.

Update the long summary especially before you expect to stop or when you hit a milestone.

---

## 4a. Deliver a research / prep REPORT (when Shlomi asks you to look into something)

When Shlomi asks you to **research, investigate, compare, or prepare** something (not build it),
the deliverable is a **report he reads on the dashboard** — not code, not a handoff summary. Post it:

```
node c:/workspace/fleet/fleet.mjs report --title "Payment providers comparison" "
Recommendation: Stripe.

Options considered:
- Stripe — best docs, 2.9%+₪1, instant onboarding. Best fit.
- Tranzila — local, cheaper fees, weaker API.
- PayPal — familiar, higher fees, worse UX.

Why Stripe: fastest to integrate, subscriptions built-in, strong fraud tools.
Open question: do we need local ILS settlement? If yes, revisit Tranzila.
"
```

- Write it for **Shlomi to read and decide** — findings, options, a recommendation, open questions.
- Use `--title` for the headline. For a long report, `--file path.md` loads it from a file.
- This is different from `summary` (that's a handoff brief for a replacement session). The **report**
  is your actual deliverable. Pair it with `status review` so he knows it's ready to read.
- `--clear` empties it.

---

## 4b. Report HOW TO CHECK your work (do this before `review`)

When you finish something Shlomi should verify, post **structured steps he can follow** to check
the latest development — so he can actually try it, then approve from the dashboard. Do this
**whenever you move to `review`.**

```
node c:/workspace/fleet/fleet.mjs check \
  --note "run `npm run dev`, open http://localhost:3000" \
  "Open the Crew screen" \
  "Add a member and assign the 'lead' position" \
  "Confirm the position shows on the roster and persists after refresh"
```

- Each quoted argument is **one step**, in order. `--note` is an optional intro (how to run it).
- Write steps a human can follow **without reading code** — click here, type this, expect that.
- Keep them about **the last development** (what you just built), not the whole app.
- `--clear` wipes them. These show up as "🔍 How to check this" on Shlomi's dashboard, right next
  to the Approve button.

---

## 5. Heartbeat

Any `status`, `note`, or `summary` command refreshes your heartbeat. If you're alive but quiet
for a while, ping so you don't show as silent:

```
node c:/workspace/fleet/fleet.mjs beat
```

---

## 6. Finishing

```
node c:/workspace/fleet/fleet.mjs done --note "shipped, PR #42 merged"
```

---

## Taking over a dead unit (handoff)

When a session goes silent and Shlomi wants a fresh one to inherit it, he'll run:

```
node c:/workspace/fleet/fleet.mjs handoff <alias>
```

That prints a paste-ready brief (summary + recent history). If you're the new session
receiving such a brief: read it, then **enlist yourself** referencing the old unit, e.g.

```
node c:/workspace/fleet/fleet.mjs register --alias "hotel-scraper-2" --name "Nightcrawler II" --project "hotel-outreach" --from "hotel-scraper"
```

Then continue the work and keep the summary current — you're the unit now.

---

## Quick reference

```
register  --alias --name --project --emoji --task     enlist
status    <key> --task --note                         change state
note      "text"                                      log a breadcrumb
summary   --short --long                               update handoff brief
beat                                                  I'm still alive
done      --note                                      finished
list                                                  see the whole fleet
show      <alias>                                     detail + history
handoff   <alias>                                     print takeover brief
```

**Golden rule:** if your state changed and the dashboard doesn't know, report it.
```
