# Deploy.AI — upgrade plan

Audit of the repo as found (original pre-upgrade state: no `src/api.js`, no frontend
`config/plan.js`, no `jose`). Line numbers refer to the files as found at baseline commit.

## Problems found

### Backend

| # | Where | Problem |
|---|---|---|
| 1 | `Backend/index.js:13` | `express.json()` globally, no size limit; webhook needs raw body. No 404/error handler. |
| 2 | `Backend/index.js:15-18` | CORS hardcoded to `http://localhost:5173`; no `CLIENT_URL`. No `trust proxy`. |
| 3 | `Backend/index.js:28-31` | Listens before DB connects; startup failure is swallowed. |
| 4 | `Backend/config/db.js:5` | Reads `MONGO_URL` while README uses `MONGO_URI`; unused imports. |
| 5 | `Backend/config/openRouter.js:1` | Actually calls Groq, not OpenRouter. No key check, no timeout, errors swallowed (returns `undefined`), no streaming, `max_tokens: 2000` truncates whole pages. |
| 6 | `Backend/controller/userAuth.js:6-14` | Trusts client-supplied `name/email/avatar`: anyone can sign in as any email. No Firebase ID token verification. |
| 7 | `Backend/controller/userAuth.js:17-30` | Response has no user (`sabdata`); frontend sets `undefined`. Cookie `secure:false`, `sameSite:'strict'` fails cross-site production. No email/password login. |
| 8 | `Backend/controller/userAuth.js:41-45` | Logout clears cookie with different attributes; route is GET. |
| 9 | `Backend/controller/userData.js:8` | Returns full DB user doc (would leak password hash). |
| 10 | `Backend/controller/website.js:167-223` | Credit check then non-atomic decrement after generation → race / negative credits; no refund on failure; no charge if `parsed.code` access throws at line 196 (`parsed` null). Logs the user document. |
| 11 | `Backend/controller/website.js:181` | Prompt interpolated with no length limit/validation; prompt injection into master prompt. |
| 12 | `Backend/controller/website.js:184-194` | Retry loop can call the provider twice per attempt and cannot distinguish failure; `Extractjson` silent. |
| 13 | `Backend/controller/website.js:263-363` | Same race/non-atomic/after-the-fact charging in update; test accounts can edit; no version history, no manual save. |
| 14 | `Backend/controller/website.js:377-407` | Deploy via GET (mutating); uses undocumented `FRONTEND_URL`; no unpublish; no test-account block. |
| 15 | `Backend/controller/website.js:409-428` | `getbyslug` requires auth **and** ownership → public links fail for everyone else; returns full doc (conversation, user id); ignores `deployed` flag. |
| 16 | `Backend/controller/website.js:239-259` | `GetWebsiteById` returns 400 for not found; returns internal fields. |
| 17 | `Backend/model/user.js:19-28` | `credit` default 500 for everyone; field `plane` with enum `free/price/enterpricess`; frontend reads `plan`; `config/plan.js` uses `pro`/`enterprises`. No password/test flags/daily counters. |
| 18 | `Backend/model/website.js:21-49` | No index on `user`; no versions/publish timestamps; unused import. Field typo `converasation`. |
| 19 | `Backend/config/plan.js:3-18` | Unused. Pro credits 500 vs `Pricing.jsx` 400; pro/enterprise limits invented in UI. |
| 20 | `Backend/index.js` | No rate limiting anywhere; no timeouts; no request validation. |
| 21 | `Backend/package.json` | No `start`/`test`/`seed`/`migrate` scripts; nodemon as prod dependency; no `.env.example`; no tests. |

### Frontend

| # | Where | Problem |
|---|---|---|
| 22 | `Frontend/src/App.jsx:20-26` | Protected pages render `<Home/>` while session is loading or anonymous (no redirect); `/editor/:id` is completely unguarded. |
| 23 | `Frontend/hooks/Fetchdata.jsx:11-31` | Restores `mockUser` from localStorage (auth bypass), hardcoded `http://localhost:8000`, no loading status, stale closure deps. |
| 24 | `Frontend/src/pages/Dashbord.jsx:35-56` | Shows mock sites to real signed-in users; reads `sabdata.plan` which the server never sent. |
| 25 | `Frontend/src/pages/Dashbord.jsx:12-16,63-91` | Fake "deploy" to blob URL persisted in localStorage; hardcoded host; no search/sort/rename/duplicate/delete/unpublish/publish confirmation. |
| 26 | `Frontend/src/pages/Generate.jsx:35-53` | Fakes a 60s progress animation before calling the API; ignores success result (never opens editor); no streaming/cancel/retry/examples/styles; only "Error occurred!". Hardcoded host. |
| 27 | `Frontend/src/pages/WebEditor.jsx:11-13,127-133` | Mock sites open in editor for any id; fetch errors silently create a fake "Untitled Website" as if it existed. |
| 28 | `Frontend/src/pages/WebEditor.jsx:153-171,173-176` | Fake deploy fallback + Netlify token in browser (`VITE_NETLIFY_TOKEN`); Save button only toggles text; no autosave, versions, diff, devices, download, publish/unpublish, resizable panes. |
| 29 | `Frontend/src/pages/WebEditor.jsx:441,459` | Preview iframes have no `sandbox` at all. |
| 30 | `Frontend/src/pages/LiveSite.jsx:20-24,117` | Public page requires auth cookie; iframe has `sandbox="allow-same-origin allow-scripts ..."` → generated HTML can read app cookies/storage. Not full-screen; no friendly not-found. |
| 31 | `Frontend/src/components/Login.jsx:10-51,54-71` | One-click mock accounts; Google login sends profile fields without ID token; expects `sabdata` the server never returns; no email/password; hardcoded host; no focus trap/Escape; fake Terms/Privacy. |
| 32 | `Frontend/src/components/Profile.jsx` | Dropdown never closes on outside click/Escape; external ui-avatars. |
| 33 | `Frontend/src/firebase.jsx:4-11` | Hardcoded Firebase config; no `getIdToken`. |
| 34 | `Frontend/src/pages/Home.jsx` | Dark neon template; no product demo, steps, gallery, pricing; fake accounts. |
| 35 | `Frontend/src/pages/Pricing.jsx:9-73,160-167` | Credits disagree with backend (400 vs 500); invented limits/features; buttons go to `/`; `bg-gray-850` invalid class; currency ambiguous (`$`). |
| 36 | `Frontend/src/pages/ProfilePage.jsx:14-17,22-27` | `navigate()` during render; "Member Since" is current year; Upgrade goes to `/pricing`; no payment history; logout uses mock cleanup only. |
| 37 | `Frontend/src/services/mockData.js` | Mock sites used in production paths (dashboard/editor). |
| 38 | `Frontend/package.json:33` | `eslint ^4.0.0` mismatched with flat-config plugins (needs 9). `framer-motion` imported but not declared (resolved transitively through `motion`). Unused `lucide`, `react-icon`; `react-icons` kept. |
| 39 | `Frontend/src/App.jsx` | Every page (including Monaco editor) statically imported → 589 kB main bundle. |
| 40 | `Frontend/index.html` | Default Vite favicon/title; no description, no theme colour, no fonts. |
| 41 | Everywhere | No loading/empty/error states on most screens; no tests; no `.env.example`; no Terms/Privacy; no 404 page; accessibility gaps (icon-only buttons without labels, no visible focus styles, dialogs without focus trap). |

### Pricing inconsistency (to confirm with the owner)

- `Backend/config/plan.js`: Free 0/100 credits, Pro 49/500, Enterprise 149/1400.
- `Frontend/src/pages/Pricing.jsx`: Free 0/100, Pro 49/400, Enterprise 149/1400, `$`.
- `Backend/model/user.js` default: 500 credits regardless of plan.
- Razorpay charges in INR (paise). Currency/price needs owner confirmation before payments.

## Order of work

1. **Phase 1 — correctness & security (commit)**
   - Backend rewrite: env config, plan constants, safe user migration, Firebase ID-token auth (`jose`),
     bcrypt email/password auth, test-account seeding + server-side restrictions, atomic credits with
     refund, prompt validation, rate limits, timeouts, streaming generation SSE, version history,
     ownership-checked routes, public deployed-only `getbyslug` (title+HTML only), unpublish, CORS from
     `CLIENT_URL`, production cookie handling, `/health`, no secrets logged.
   - Frontend: `api.js`, Redux session with `loading/authenticated/anonymous`, `ProtectedRoute`,
     `/login` page + accessible dialog, remove mock auth/mock sites, real dashboard/editor/public site
     plumbing, sandboxed iframes everywhere, lazy routes + lazy Monaco, ESLint fix, `.env.example`s.
   - Backend tests for auth, credits, ownership, public access (with mongodb-memory-server).
   - Build + lint + tests, then commit.
2. **Phase 2 — design system (commit)**: Tailwind theme tokens, Bricolage Grotesque, Button, Input,
   Dialog, Toast, Navbar, EmptyState, Skeleton, SandboxFrame, logo/favicon, reduced-motion.
3. **Phase 3 — pages (commit)**: Home (live product demo, real steps, labelled sample gallery, pricing
   summary, footer), Login, Dashboard (My sites + Templates tabs; search/sort/rename/duplicate/delete/
   publish/copy/credits; empty state), Generate (SSE streaming, examples, styles, cost, cancel/retry),
   Editor (resizable chat/code/preview, device widths, diff + apply/edit, versions/restore, autosave,
   download, publish/unpublish), Published site (full-screen, mark, friendly 404), Pricing, Upgrade,
   Profile, Terms/Privacy, 404. Only server-enforced limits shown.
4. **Payments (commit)**: ask owner about currency/price; server-side Razorpay orders from plan id,
   checkout, server signature verification, raw-body webhook verification, idempotent one-time credit
   grant, order/payment history, `/upgrade` summary/success/failure, Profile history, tests for
   signature/duplicate delivery, test-mode only, go-live notes.
5. **Sample projects (batches of 6, commits)**: 12 free single-page samples; 24 pro multi-file projects
   with README/setup/dependency file/`.env.example`; manifest + API (server-enforced pro access) +
   ZIP download + file tree/code viewer + real-run screenshots/recorded output where the runtime is
   available; run everything that can run here and report what could not run (Java 17/Maven absent).
6. **Phase 4 (commit)**: click-element-to-edit in preview, remix (opt-in by owner), quality check
   with one-click AI fix, Ctrl/Cmd+K command menu.
7. **Finish**: README with screenshots list, setup, env, deploy; final report (changed/tested/needs
   keys or decisions/known limits).

## Non-goals / decisions made without asking

- Keep route spelling `/dashbord` (and add `/dashboard` redirect).
- Keep `hooks/Fetchdata.jsx` filename; it becomes the session bootstrap.
- Remove Netlify blob "deploy" entirely; publishing is the backend `/site/:slug` link.
- Remove `motion` usage in favour of CSS (fewer KB, respects reduced motion); keep Redux, axios,
  Monaco, react-icons.
- Add dependencies only where they earn it: backend `jose`, `bcryptjs`, `express-rate-limit`,
  `archiver`; dev `supertest`, `mongodb-memory-server`. (Razorpay via REST + node:crypto, no SDK.)
