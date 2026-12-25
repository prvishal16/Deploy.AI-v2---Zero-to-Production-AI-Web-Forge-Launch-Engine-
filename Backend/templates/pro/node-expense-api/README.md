# Khata Expense API

A tiny expense tracker backend: record spends in rupees, filter them by month or category, and
get a monthly summary with a budget warning.

- **Stack:** Node.js 18+ · Express 5 · ESM
- **Persistence:** in memory (seeded with four December 2026 expenses)

## Quick start

```bash
npm install
npm start
# khata-expense-api listening on http://localhost:4103
```

Optional environment: `PORT` (default `4103`), `MONTHLY_BUDGET` (default `25000`).

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness |
| GET | `/api/expenses?month=2026-12&category=food` | List expenses (both filters optional) |
| GET | `/api/summary?month=2026-12` | Totals per category, remaining budget, percent used |
| POST | `/api/expenses` | Add `{ title, amount, category, date }` |
| DELETE | `/api/expenses/:id` | Remove an expense |

Allowed categories: `food`, `transport`, `rent`, `utilities`, `health`, `fun`, `other`.
`amount` is a positive whole number of rupees; `date` is a real calendar date in `YYYY-MM-DD`.

## Try it

```bash
curl -s -X POST http://localhost:4103/api/expenses \
  -H "Content-Type: application/json" \
  -d '{"title":"Auto to office","amount":180,"category":"transport","date":"2026-12-24"}'

curl -s "http://localhost:4103/api/summary?month=2026-12"
```

## Notes

- `date` validation round-trips through `Date` so `2026-02-31` is rejected.
- `run-log.txt` is a real recorded run of this API.
