# Stacks Bookmarks API

Save links with tags, search them, and filter by tag. Unlike a toy demo, bookmarks survive a
restart: the store writes to a JSON file (`data/bookmarks.json` by default, seeded on first run).

- **Stack:** Node.js 18+ · Express 5 · ESM
- **Files:** `src/app.js` (routes + validation), `src/storage.js` (JSON file store), `src/server.js` (boot)

## Quick start

```bash
npm install
cp .env.example .env      # optional: PORT, DATA_FILE
npm start
# stacks-bookmarks-api listening on http://localhost:4102
```

Load `.env` with `node --env-file=.env src/server.js` when running outside this repo.

## Endpoints

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/health` | Liveness |
| GET | `/api/bookmarks?tag=travel&q=ghats` | List with optional tag and keyword filters |
| GET | `/api/tags` | All tags currently in use |
| POST | `/api/bookmarks` | Create `{ title, url, tags: [] }` (max 6 tags, http/https URLs only) |
| DELETE | `/api/bookmarks/:id` | Delete one bookmark |

## Try it

```bash
curl -s -X POST http://localhost:4102/api/bookmarks \
  -H "Content-Type: application/json" \
  -d '{"title":"Indian Railways NTES","url":"https://enquiry.indianrail.gov.in","tags":["travel","trains"]}'

curl -s "http://localhost:4102/api/bookmarks?tag=travel"
curl -s http://localhost:4102/api/tags
```

## Notes

- Tags are normalised to lowercase and de-duplicated.
- `data/` is created on first write; add `data/` to your `.gitignore` if you version this project.
- `run-log.txt` records a real run of these endpoints.
