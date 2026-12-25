# Pipeline Leads API

A compact lead tracker for freelancers and small studios: capture enquiries, move them through a
five-stage pipeline, leave notes and read funnel numbers.

- **Stack:** Node.js 18+ · Express 5 · ESM
- **Persistence:** in memory (four seeded leads across the pipeline)

## Quick start

```bash
npm install
npm start
# pipeline-leads-api listening on http://localhost:4105
```

Environment: `PORT` (default `4105`). `STALE_AFTER_DAYS` in `.env.example` is a reminder for a
follow-up feature; it is not read by the server yet.

## Pipeline stages

`new` → `contacted` → `proposal` → `won` | `lost`

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness |
| GET | `/api/leads?stage=proposal&q=petal` | List leads, newest activity first |
| GET | `/api/leads/:id` | One lead with notes |
| POST | `/api/leads` | Create `{ name, contact (email), source?, value? }` |
| POST | `/api/leads/:id/stage` | Move stage with `{ stage }` |
| POST | `/api/leads/:id/notes` | Append note with `{ text }` |
| GET | `/api/stats` | Counts and value per stage, pipeline value, win rate |

## Try it

```bash
curl -s -X POST http://localhost:4105/api/leads \
  -H "Content-Type: application/json" \
  -d '{"name":"Ada Kitchen","contact":"ada@adaskitchen.example","source":"referral","value":22000}'

curl -s -X POST http://localhost:4105/api/leads/5/stage \
  -H "Content-Type: application/json" -d '{"stage":"contacted"}'

curl -s http://localhost:4105/api/stats
```

## Notes

- Win rate is calculated on decided leads only (`won / (won + lost)`), ignoring open leads.
- `run-log.txt` records a real session against this server.
