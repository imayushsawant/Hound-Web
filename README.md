# Hound Web

A fresh Next.js implementation of Hound. A focused interface for applications, companies, interview rounds, resumes, and job-board check-ins.

## Run locally

```sh
npm install
npm run dev
```

Open http://127.0.0.1:3000 for the public landing page, or http://127.0.0.1:3000/app for your workspace. New account workspaces start empty. In development only, Settings → Load examples adds sample records for UI testing. Production has no sample-data control and strips known legacy sample records without deleting user-created applications.

## Public product tour

The hero uses the bundled Stageshow kit for a once-only application walkthrough, with Replay and a complete reduced-motion poster. Its phone layout is composed separately. Below it, the actual tracker stays interactive. Editable preparation notes also share the product-tour store. Rehearsal details and recorder limitations are in `src/components/landing/REHEARSAL.md`; optional capture tools are in `scripts/stageshow/`.

The landing page embeds the actual `Workspace` component twice: a dashboard and an applications view. Both are controlled by one React store, so adding or editing a record updates both views. Their records live in memory and reset on refresh; they never read or write the local account store, Neon, or R2. Uploads are disabled in this tour. Public tour records are deliberately separate from the development-only fixtures available inside account Settings.

The public page is available without Clerk keys. Authentication and country onboarding lead into `/app`, while configured production account routes require sign-in.

```sh
npm run typecheck
npm test
npm run build
```

## Current implementation

- Responsive navigation, overview, searchable/filterable/paginated applications, and editable application details. Company selection reuses existing records with case-insensitive matching; multiple applications retain their own role and date. Company detail tables show the year for every applied date.
- Country-prioritized location dropdowns and a finite grouped source list on both create and edit forms. City choices are curated rather than a live hiring directory.
- Interview scheduling and preparation/interview notes, company profiles, job-board check-ins, and derived reminders.
- Browser persistence using localStorage; resume uploads use IndexedDB with random UUID identifiers.
- JSON export/import with structural validation. Exports contain resume identifiers and metadata, not file bytes. Files must be re-uploaded when moving browsers.
- Keyboard-accessible dialogs. Clerk sign-in, sign-up, profile control, and country onboarding are implemented but require real Clerk keys to exercise. Country preferences are saved in Clerk public metadata; no custom session claims are required.

## Configure Clerk

Copy `.env.example` to `.env.local` and supply `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `CLERK_SECRET_KEY` from your Clerk application. Configure the same values and the sign-in/sign-up URLs in Vercel. Enable your desired sign-in providers in the Clerk dashboard. First sign-in goes through country onboarding; returning users go to their workspace.

With no keys, only `npm run dev` can open the local UI. Production displays a setup page and never exposes the tracker through a development bypass. Browser-local data is namespaced by Clerk user ID when configured. This is a temporary client adapter, not shared database storage or a replacement for backend authorization. Legacy anonymous data is not automatically copied into authenticated accounts.

## Next integrations

The agreed hosting target is Vercel + Neon PostgreSQL + private Cloudflare R2. Later, the application and standard PostgreSQL database can move to a VPS while keeping the bucket and object identifiers.

Replace the browser adapters with authenticated, user-scoped database operations and authorized R2 signed uploads/downloads. Keep `applications.resume_id` mapped to file metadata and an opaque object key. Environment-variable names are documented in `.env.example`; never expose credentials through client variables.

Live authentication verification, Neon-backed records, remote synchronization, Markdown preview, full round editing/reordering, technical topic tagging, notifications outside the app, and legacy desktop import remain future implementation steps. No browser extension or shortcuts are included.
