# PumpHisaab

Sara hisaab ek jagah. Daily entry and same-day matching for Indian petrol pumps.

- Rules for anyone (or any AI) working here: [CLAUDE.md](CLAUDE.md)
- Start here in a new session: [docs/HANDOFF.md](docs/HANDOFF.md)
- What we're building: [docs/PRD-PumpHisaab-v1.1.md](docs/PRD-PumpHisaab-v1.1.md)
- Plan and status: [docs/EXECUTION.md](docs/EXECUTION.md)
- Decisions log: [docs/decisions.md](docs/decisions.md)
- Learnings and KT (how the pump really works): [docs/learnings.md](docs/learnings.md)
- Design (visual source of truth): [docs/design/](docs/design/)

## Where it stands (23 Dec 2026)

| | |
|---|---|
| Managers' app (production) | Phase 5a Part 2, sent 21 Oct: price requests, fuel trend, 5 L measure check, who was on each nozzle |
| PumpHisaab Preview | Phase 5a Part 3: Next tag, numbered Sales, money bar, two-step tanker, "Not settled yet" (needs migration 18; owner's check pending) |
| Data | 01 Oct to 30 Nov 2026 is in the app; 06 Oct onward was filled from the notebooks. As of 16 Dec, 18 Oct to 30 Nov were drafts for the owner to submit in order. December is not filled |
| Next | [Simpler app, open editing, new dashboard](docs/plans/simple-app-and-dashboard.md) (open editing with owner alerts, simple entry and the design skill are built, waiting for migrations 18 to 20 and the Preview check; dashboard next) |

Full status: [docs/HANDOFF.md](docs/HANDOFF.md).

## Run it

```bash
npm install
npm start
```

`npm start` is for **Expo Go** (iPhone) and the web: scan the QR code with the iPhone Camera, or press `w`.
`npm run start:android-app` is for **our own Android development app** (installed from the EAS link).
The app needs a `.env` file with the Supabase URL and public key (see `.env.example`).
