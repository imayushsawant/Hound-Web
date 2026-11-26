# Hound Web

A fresh Next.js implementation of Hound. A focused interface for applications, companies, interview rounds, resumes, and job-board check-ins.

## Run locally

```sh
npm install
npm run dev
```

Open http://127.0.0.1:3000. The first visit loads clearly labeled example data. Use **Start fresh** to create your own workspace.

```sh
npm run typecheck
npm test
npm run build
```

## Current implementation

- Responsive navigation, overview, searchable/filterable/paginated applications, and editable application details.
- Interview scheduling and preparation/interview notes, company profiles, job-board check-ins, and derived reminders.
- Browser persistence using localStorage; resume uploads use IndexedDB with random UUID identifiers.
- JSON export/import with structural validation. Exports contain resume identifiers and metadata, not file bytes. Files must be re-uploaded when moving browsers.
- Keyboard-accessible dialogs and explicit local-preview labels. No sign-in or external services are connected.

## Next integrations

The agreed hosting target is Vercel + Neon PostgreSQL + private Cloudflare R2. Later, the application and standard PostgreSQL database can move to a VPS while keeping the bucket and object identifiers.

Replace the browser adapters with authenticated, user-scoped database operations and authorized R2 signed uploads/downloads. Keep `applications.resume_id` mapped to file metadata and an opaque object key. Environment-variable names are documented in `.env.example`; never expose credentials through client variables.

Authentication, remote synchronization, Markdown preview, full round editing/reordering, technical topic tagging, notifications outside the app, and legacy desktop import remain future implementation steps. No browser extension or shortcuts are included.
