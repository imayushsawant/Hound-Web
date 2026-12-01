# Hound Web

A fresh Next.js implementation of Hound. A focused interface for applications, companies, interview rounds, resumes, and job-board check-ins.

## Run locally

```sh
npm install
npm run dev
```

Open http://localhost:3000 for the public landing page, or http://localhost:3000/app for your workspace. Use the localhost address for Clerk sign-in and sign-up. Signed-in workspaces start empty.

## Public product tour

The hero uses the bundled Stageshow kit for a once-only application walkthrough, with Replay and a complete reduced-motion poster. Its phone layout is composed separately. Below it, the actual tracker stays interactive. Editable preparation notes also share the product-tour store. Rehearsal details and recorder limitations are in `src/components/landing/REHEARSAL.md`; optional capture tools are in `scripts/stageshow/`.

The landing page embeds the actual `Workspace` component twice: a dashboard and an applications view. Both use one in-memory React store. Public tour records reset on refresh and are never written to an account database or R2. Resume uploads are disabled in the tour.

The public page is available without Clerk keys. Authentication and country onboarding lead into `/app`, while configured production account routes require sign-in.

```sh
npm run typecheck
npm test
npm run build
```

## Current implementation

Workspace navigation adapts [Rare UI](https://rareui.com)'s Bounce Sidebar. Its license is included in `src/components/rare-ui-license.txt`.

- Responsive navigation, overview, searchable/filterable/paginated applications, and editable application details. Company selection reuses existing records with case-insensitive matching; multiple applications retain their own role and date. Company detail tables show the year for every applied date.
- Country-prioritized location dropdowns and a finite grouped source list on both create and edit forms. City choices are curated rather than a live hiring directory.
- Interview scheduling and preparation/interview notes, company profiles, job-board check-ins, and derived reminders.
- Signed-in workspaces persist to Supabase, scoped to the Clerk user. The unauthenticated development workspace can still run in the browser.
- Application, preparation, and interview notes support Markdown editing, preview, interactive task lists, and individual, round, or application `.md` exports.
- JSON export/import with structural validation. Backups omit resume file contents. When restoring a backup into an account, attach the files again.
- Clerk sign-in, sign-up, profile control, and country onboarding. Onboarding sets the initial preferred country, which workspace Settings can override.

## Configure Clerk

Copy `.env.example` to `.env.local` and supply `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from your Clerk application. Configure the same values and the sign-in/sign-up URLs in Vercel. Enable your desired sign-in providers in the Clerk dashboard. First sign-in goes through country onboarding; returning users go to their workspace.

With no keys, only `npm run dev` can open the browser-local workspace. Production displays a setup page. Existing demo and anonymous browser records are not migrated into account workspaces.

## Supabase database

Set `DATABASE_URL` to the Supabase Postgres URI. Use the Session pooler for local development or the Transaction pooler for serverless deployment. If needed, set `DATABASE_MIGRATION_URL` separately to a direct or session-pooler connection. The server and migration runner use the bundled Supabase CA to verify the connection.

```sh
npm run db:migrate -- --check
npm run db:migrate
```

The first command checks the migration in a rolled-back transaction. The second creates or updates the private `hound` schema. Keep it outside the Supabase Data API exposed schemas.

## Cloudflare R2

Create a private bucket and a bucket-scoped Object Read & Write API token. Set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME` in the server environment. Copy the 64-character S3 Secret Access Key from Cloudflare into `R2_SECRET_ACCESS_KEY`. Allow `PUT` from `http://localhost:3000` and your deployed app origin in the bucket's CORS settings, with `Content-Type` and `If-None-Match` allowed. Downloads use short-lived signed links. No public bucket access is required.

Resume files stay in R2. Supabase holds their metadata and one optional resume link per application. Removing or replacing a resume detaches it immediately and queues file cleanup after the upload URL expires.
