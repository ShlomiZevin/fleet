# 🛰 Fleet Command

Mission control for all your parallel Claude Code sessions. Each session ("unit") reports its
state into Firestore; a live React dashboard shows the whole army working for you in real time —
who's implementing, who's waiting on you, who went silent — and lets a fresh session inherit a
dead unit's memory.

```
fleet/
├─ fleet.mjs            # zero-dep CLI — sessions call this to report in (Node 18+)
├─ FLEET_PROTOCOL.md    # the rulebook you point every session at
└─ dashboard/           # React + Vite live dashboard
```

## How it works

- **Source of truth:** Firestore collection `fleet_sessions` in project `boostmind-b052c`.
- **One doc per session** (id = alias slug) → two sessions can never collide; each writes only its own.
- **Sessions report** via `fleet.mjs` (plain Firestore REST, no install, portable to any machine/folder).
- **Dashboard reads live** via Firestore `onSnapshot` — no server needed.

## Start the dashboard

```
cd c:/workspace/fleet/dashboard
npm install      # first time only
npm run dev      # opens http://localhost:5199
```

## Enlist a session

Point any Claude session at the protocol and let it report in:

> Read `c:/workspace/fleet/FLEET_PROTOCOL.md` — you're a unit in my fleet. Register yourself and keep your status + summary updated as you work.

Or drive it manually:

```
node c:/workspace/fleet/fleet.mjs register --alias "hotel-bot" --name "Concierge" --project "hotel-outreach"
node c:/workspace/fleet/fleet.mjs status implementing --task "email sequence generator"
node c:/workspace/fleet/fleet.mjs summary --short "..." --long "..."
node c:/workspace/fleet/fleet.mjs note "milestone reached"
node c:/workspace/fleet/fleet.mjs done
```

Statuses: `standby · learning · implementing · waiting_reply · review · blocked · done`
(a unit auto-flips to `dead`/👻 after ~45 min without a heartbeat).

## Hand off a dead unit

When a session disappears and you want a new one to continue it:

```
node c:/workspace/fleet/fleet.mjs handoff hotel-bot
```

…prints a paste-ready brief (summary + recent history). Paste it into a fresh session.
The dashboard's **📋 Copy takeover prompt** button does the same from the UI.

## Optional: shorter command

Add `c:\workspace\fleet` to your PATH, then any session can just call `fleet register …`
(via `fleet.cmd`).
