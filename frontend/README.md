# WinCake frontend

Next.js (App Router) + TypeScript + Tailwind + Framer Motion. Neon/Drizzle, Upstash Redis, Groq moderation.

## Run locally
```bash
npm install
cp .env.example .env.local   # all values optional in dev
npm run dev                  # http://localhost:3000
```
With no `DATABASE_URL` or Upstash variables, dev uses an in-memory store and counters (data resets on restart). **Production refuses to start without them.**
If `npm install` fails to find a native binding (npm optional-dependency bug), delete `node_modules` and `package-lock.json` and install again.

## Scripts
| | |
|---|---|
| `npm test` | unit and API tests (36) |
| `npm run typecheck` / `npm run build` | type check, production build |
| `npm run loadtest` | `BASE_URL=... node scripts/loadtest.mjs 200 20` against the flag POST |
| `npm run db:generate` | regenerate SQL from `src/lib/db/schema.ts` (see `drizzle/0000_init.sql`) |

## Deploy (Netlify)
1. Create a Neon database and apply the schema: `node --env-file=.env.local scripts/db-migrate.mjs` (refuses if tables exist).
2. In Netlify: **Add new site > Import from Git**. Leave **Base directory** and **Publish directory** empty. The repo-root `netlify.toml` builds inside `frontend` (`cd frontend && npm install && npm run build`), publishes `frontend/.next` and loads the Next.js runtime plugin. Then add the variables from `.env.example`.
3. Site settings > Environment variables: set all eight from `.env.example`. **`APP_URL` must be the final public URL** (custom domain once you have one). `GROQ_API_KEY` + `MODERATION_MODEL` turn on AI moderation; without them flags are checked by the blocklist only and marked `unchecked`.
4. `netlify/functions/cleanup.mts` is a scheduled function (03:00 UTC) that calls `/api/cron/cleanup` with `CRON_SECRET`. Check it under Functions after the first deploy.
5. Client IPs are read from `x-nf-client-connection-ip` (set by Netlify, not spoofable).
6. Share-card fonts are bundled from `src/assets/fonts`, not read from `node_modules`.

Not yet done on a real Netlify site: first deploy, scheduled-function run, and a live check of the card route there.

## Checking against real services
```bash
npm run build && npx next start -p 3058
node --env-file=.env.local scripts/live-check.mjs http://localhost:3058   # 24 checks, cleans up after itself
node --env-file=.env.local scripts/screens.mjs http://localhost:3058 ./shots   # Chrome at 360, 390, 768, 1366, 1920 px
```
`screens.mjs` creates a cake from one IP per run, so repeated runs can hit the 10-cakes-per-hour limit; it now sends a random IP header per run.

## Invite image (the promo the owner shares now)
`GET /api/cakes/[slug]/invite?variant=ask|tanglish|bake&format=story|square`, owner-only, available straight away. Design in `src/lib/invite.tsx`, UI in `src/components/InvitePanel.tsx` (shown on the owner dashboard, and the "bake yours too" variant after the reveal). It carries the nickname and the flag count, never flag text. The "bake" caption links to `/?ref=<slug>`, stored as `referred_by` on the new cake.

## Share cards and link previews
- `GET /api/cakes/[slug]/card?format=story|square&layout=stack|quote|cake`: owner-only, after the reveal. Add `&sample=1` for a labelled SAMPLE with made-up wins (owner-only, works before the reveal). Design lives in `src/lib/card.tsx`; colours follow the cake's frosting.
- The reveal screen has a format toggle, layout chips, a **Share** button (native share sheet with the image attached, so Instagram Stories / WhatsApp Status appear as targets on phones that support it), and a **Download** button.
- Link previews (`src/lib/og.tsx`, `app/opengraph-image.tsx`, `app/c/[slug]/opengraph-image.tsx`) show only Crumb (mood follows the flag count, cherry follows the frosting), never any text. Set `APP_URL` to the public address so the image URLs are absolute.

## Crumb the mascot
`src/components/Crumb.tsx`. Use `const [act, fire] = useCrumbAction()`, pass `action={act}` to `<Crumb />`, then call `fire("cheer")`. Reactions: hop, bounce, nod, wiggle, tilt, spin, backflip, flinch, shrug, cheer, yum, wink, dizzy, cherrypop, tongue, wow, wake, poke. Try them all at `/crumb` in dev (404 in production). `node scripts/crumb-frames.mjs <url> <outDir>` captures frame sequences and `scripts/_sheet.mjs` stitches them into a contact sheet.

## Behaviour worth knowing
- Reveal is 1 Jan 00:00 in the owner's time zone, computed on the server.
- Flag text leaves the server only through `canReadFlags` (`src/lib/access.ts`): owner AND after reveal. Used by the flags list and the share card.
- If Groq is unavailable (down, slow, rate-limited, quota used up), flags that pass the blocklist are **published** and marked `unchecked`. The daily cleanup job runs the AI check on them and hides any it flags. Flags are sealed until the reveal, so this happens before the owner can read them. Blocklisted flags are always held.
- Held flags count toward the sealed counter and never show text.
- The blocklist in `src/lib/blocklist.ts` needs review by a native Tamil speaker before launch.

## Manual device checklist (run before launch)
Tick each on: Android Chrome, iOS Safari, Instagram in-app browser, WhatsApp in-app browser.
- [ ] Create a cake, copy link, share to WhatsApp
- [ ] Open link as a friend (second device), add a flag in under 30 s
- [ ] Reload mid-typing: the draft is still there
- [ ] Airplane mode on submit: text kept, Retry works
- [ ] Owner cookie lost (in-app browser): recovery link restores the dashboard
- [ ] After reveal (set the system clock on a staging deploy, or temporarily edit `reveal_at`): open cake, read flags, pick three
- [ ] Story card: Download works, or long-press save works where it doesn't
- [ ] Tamil text appears correctly in a flag and on the card
- [ ] Reduced motion on: reveal is a plain list with no animation
