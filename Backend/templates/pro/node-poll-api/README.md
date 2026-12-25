# Chai Poll API

Create quick single-choice polls, collect votes with one vote per `voterId`, and read live
results with percentages. Handy for team offsites, book clubs and apartment WhatsApp groups.

- **Stack:** Node.js 18+ · Express 5 · ESM
- **Persistence:** in memory (two seeded polls)

## Quick start

```bash
npm install
npm start
# chai-poll-api listening on http://localhost:4106
```

Environment: `PORT` (default `4106`).

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness |
| GET | `/api/polls` | List polls with vote counts and percentages |
| GET | `/api/polls/:id` | One poll with results |
| POST | `/api/polls` | Create `{ question, options: [..], endsOn? }` (2–10 unique options) |
| POST | `/api/polls/:id/votes` | Vote with `{ optionId, voterId }` |
| POST | `/api/polls/:id/close` | Close a poll (further votes return `409`) |

## Try it

```bash
curl -s -X POST http://localhost:4106/api/polls \
  -H "Content-Type: application/json" \
  -d '{"question":"Which day works for the demo?","options":["Tuesday","Thursday","Friday"]}'

curl -s -X POST http://localhost:4106/api/polls/poll_3/votes \
  -H "Content-Type: application/json" -d '{"optionId":"o2","voterId":"v_meera"}'

curl -s http://localhost:4106/api/polls/poll_3
```

## Notes

- `voterId` is any opaque string of 3–60 characters (email hash, device id, etc.).
- A second vote by the same `voterId` in the same poll returns `409`.
- `run-log.txt` records a real session, including a duplicate-vote rejection.
