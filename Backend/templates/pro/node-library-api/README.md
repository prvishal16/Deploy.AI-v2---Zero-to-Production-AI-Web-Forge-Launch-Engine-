# Granthalaya Library API

Catalogue and circulation for a small neighbourhood library: search books, register members,
lend copies with due dates, and enforce sane borrowing rules.

- **Stack:** Node.js 18+ · Express 5 · ESM
- **Persistence:** in memory (four seeded books, two seeded members)

## Quick start

```bash
npm install
npm start
# granthalaya-library-api listening on http://localhost:4104
```

Environment: `PORT` (default `4104`), `LOAN_DAYS` (default `14`), `MAX_ACTIVE_LOANS` is
documented in `.env.example` and enforced at 3 in `src/store.js`.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness |
| GET | `/api/books?q=ghosh` | Search catalogue with live availability |
| POST | `/api/members` | Register `{ name }` (returns existing member for the same name) |
| GET | `/api/members/:id` | Member profile with active loans |
| GET | `/api/loans` | All active loans |
| POST | `/api/loans` | Borrow `{ bookId, memberId }` |
| POST | `/api/loans/:id/return` | Return a copy |

## Rules enforced

- A member may hold at most 3 active loans and only one copy of a given title.
- A book cannot be lent beyond its `copies` count.
- Duplicate member names return the existing member instead of creating a second card.

## Try it

```bash
curl -s -X POST http://localhost:4104/api/loans \
  -H "Content-Type: application/json" \
  -d '{"bookId":"bk_3","memberId":"mem_1"}'

curl -s http://localhost:4104/api/books
```

## Notes

- `run-log.txt` is a real recorded run, including a 409 when the single copy of *Ghachar Ghochar*
  is requested twice.
