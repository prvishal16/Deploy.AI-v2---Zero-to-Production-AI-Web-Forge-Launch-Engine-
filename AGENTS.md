# Deploy.AI — agent notes

An AI website builder. The user describes a site, the AI writes it, the user refines it in an
editor and publishes it to a public link.

- `Frontend/` — React 19, Vite 7, Tailwind 4, Redux Toolkit, React Router 7, Firebase Google auth, Monaco, axios.
- `Backend/` — Node (ESM), Express 5, MongoDB/Mongoose, JWT httpOnly cookie, AI generation, Razorpay payments.
- `Backend/templates/` — sample projects served by the API at runtime (never bundled into the frontend).

## Commands

Run from the repo root unless noted.

| What | Command |
|---|---|
| Install deps | `npm install --prefix Backend` and `npm install --prefix Frontend` |
| Backend dev | `npm run dev --prefix Backend` |
| Backend start | `npm start --prefix Backend` |
| Backend tests | `npm test --prefix Backend` |
| Seed test accounts | `npm run seed --prefix Backend` (needs `MONGO_URI`) |
| Migrate legacy user docs | `npm run migrate --prefix Backend` (also runs automatically on boot, idempotent) |
| Frontend dev | `npm run dev --prefix Frontend` (Vite proxies `/api` → `http://localhost:7000`) |
| Frontend build | `npm run build --prefix Frontend` |
| Frontend lint | `npm run lint --prefix Frontend` |

The frontend build and lint must pass before every commit. Backend tests must pass.

## Routes

Frontend: `/`, `/login`, `/dashbord` (spelling kept), `/generate`, `/editor/:id`, `/site/:slug`
(public, no sign-in), `/pricing`, `/upgrade`, `/checkout`, `/profile`, `/terms`, `/privacy`,
`/features`, `/how-it-works`, `/templates`, `/playground`, `/p` (shared-site links), `/preview`.

API: `/auth/*`, `/user/*`, `/website/*`, `/payments/*`, `/templates/*`, `/health`.
`GET /website/getbyslug/:slug` is the legacy alias of the public route; it only serves deployed
sites and only `{ title, code }`.

## Conventions

- Pages live in `Frontend/src/pages/`; shared UI in `Frontend/src/components/ui/`; app shell,
  nav and providers in `Frontend/src/components/`. `Frontend/hooks/Fetchdata.jsx` performs the
  session check once on boot.
- All HTTP goes through `Frontend/src/api.js` (`apiUrl()` / `api` axios instance). **Never**
  hardcode a hostname. `VITE_API_URL` defaults to `/api`.
- Session state is Redux (`Frontend/src/redux/userSlice.js`): `userData`, `status`
  (`loading|authenticated|anonymous`). Use `<ProtectedRoute>` for signed-in routes.
- Run modes live in `Frontend/src/services/mode.jsx`. When `GET /api/health` answers `{ ok: true }`
  the app uses `apiAdapter.js` (live backend); otherwise it uses `localAdapter.js`, which runs
  entirely in the browser on IndexedDB (`localDb.js`) with a local sample generator
  (`sampleGenerator.js`). Pages never branch on mode; they call `useServices()`.
- Plan data lives in `Backend/config/plan.js` and is mirrored (display only) in
  `Frontend/src/config/plan.js`. Server is the source of truth for credits, prices and sample access.
- Design tokens are in `Frontend/src/index.css` (`@theme`): cobalt, navy, signal yellow, mist.
  Square corners, 2px navy borders, hard offset shadows. Bricolage Grotesque.
- Icons come from `react-icons` or inline SVG. No emoji as icons. No gradient text, glass blur,
  glowing blobs or glow animations.
- No comments unless a non-obvious invariant needs explaining. No stray console.log in shipped code.
- Generated/third-party HTML is untrusted. Render it only through `<SandboxFrame>` (sandboxed
  iframe **without** `allow-same-origin`). Never inject it into the app DOM.
- `alert()`/`confirm()` are not used. Use the Toast provider and Dialog components.

## Auth and accounts

- Google: Firebase popup → ID token → `POST /auth/google` → server verifies with `jose` against
  `FIREBASE_PROJECT_ID` → JWT httpOnly cookie.
- Test accounts (public credentials, seeded with bcrypt by `scripts/seed-test-users.js`):
  `free@deploy.ai` / `DemoFree@123` (free) and `pro@deploy.ai` / `DemoPro@123` (pro).
  They are hostile by design: `isTestAccount: true` on the user doc. The server enforces a small
  daily AI limit per account and per IP, blocks publishing, blocks editing/deleting seeded
  projects, blocks payment orders, and blocks profile/password changes. Never move these checks
  into the frontend.
- Cookies: `COOKIE_SAMESITE` (`lax` locally and behind a same-origin Vercel `/api` rewrite; `none`
  only when `COOKIE_SECURE=true` for cross-site). `CLIENT_URL` drives CORS and cookie origin.

## Env

- `Backend/.env.example` lists every variable the server reads.
- `Frontend/.env.example` lists `VITE_API_URL`, Firebase web config and optional `VITE_SUPPORT_EMAIL`.
- `.env` files are gitignored. Never print or commit secret values. Only `RAZORPAY_KEY_ID` may
  reach the browser (returned per-order by the server).

## Credits

- Costs: generate 50, AI edit 25. Starting credits: free 100, pro 500, enterprise 1400.
- Charge atomically with `findOneAndUpdate({ _id, credit: { $gte: cost } }, { $inc: { credit: -cost } })`;
  refund on any failure/abort, at most once.
- Test accounts: max 3 AI requests per account per day and 6 per IP per day (server-side).

## Templates / samples

- `Backend/templates/manifest.json` is the index. Free (12) are single-page sites; pro (24) are
  multi-file projects grouped by stack. API enforces pro access server-side.
- Samples are read-only and labelled "Sample" in the UI. They never appear in "My sites".
- Pro projects must be real source with README, dependency file, `.env.example`, file tree,
  code viewer and ZIP download. Never fake a live server for Python/Node/Java; show the source,
  screenshot or recorded run output.
- Generated artifacts (screenshots, run logs) are committed under each project's folder.

## Payments

- Razorpay orders and amounts are created server-side from a plan id. Never accept an amount
  from the browser. Verify checkout signatures and webhook signatures server-side.
- Credit grants are idempotent: order flag `credited` + atomic status transition; both the verify
  callback and the webhook may arrive (or repeat) and credits are granted once.
- Test mode keys only until the owner explicitly switches to live.

## Tests

`Backend/tests/` uses Node's built-in test runner with `supertest` and `mongodb-memory-server`
(downloads a local mongod once). Cover auth, credits, ownership, public-site access, payment
signature verification and duplicate webhook/verify delivery.
