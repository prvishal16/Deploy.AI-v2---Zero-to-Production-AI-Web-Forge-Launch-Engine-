# Trailmark Task API

A small, dependency-light REST API for a personal task list. It was built as a teaching example for separating HTTP routing (`src/app.js`) from the data layer (`src/store.js`).

- **Stack:** Node.js 18+ · Express 5 · ESM
- **Persistence:** in memory, seeded with three tasks on every boot (restart resets changes)

## Quick start

```bash
npm install
npm start
# trailmark-task-api listening on http://localhost:4101
```

`PORT` defaults to `4101`. Copy `.env.example` to `.env` if you want a different port; load it with
`node --env-file=.env src/server.js` or your process manager.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness check |
| GET | `/api/tasks?status=open\|done\|all&q=coffee` | List and filter tasks |
| GET | `/api/tasks/:id` | Fetch one task |
| POST | `/api/tasks` | Create a task (`title`, optional `priority`: low/medium/high) |
| PATCH | `/api/tasks/:id` | Toggle `done`, edit `title` or `priority` |
| DELETE | `/api/tasks/:id` | Remove a task (204) |

## Example

```bash
curl -s -X POST http://localhost:4101/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Book cab to airport","priority":"high"}'

curl -s "http://localhost:4101/api/tasks?status=open"
```

## Notes

- Validation errors return `400` with `{ "error": "..." }`; unknown ids return `404`.
- `run-log.txt` in this folder is a real session recorded against the running server.
- Ideas to extend: swap the in-memory array for SQLite, add due dates, add a tiny browser UI under `public/`.
