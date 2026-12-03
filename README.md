<div align="center">
  <img src="public/hound.svg" width="72" height="72" alt="Hound logo" />
  <h1>Hound Web</h1>
  <p>A personal workspace for tracking job applications, preparing for interviews, and keeping up with follow-ups.</p>
  <p><a href="#quick-start">Quick start</a> · <a href="#signed-in-setup">Signed-in setup</a> · <a href="#development">Development</a></p>
</div>

## Features

- **Application tracking.** Record roles, companies, sources, and statuses. Search and filter applications or view multiple roles at the same company.
- **Interview preparation.** Schedule interview rounds and keep notes with Markdown previews, interactive checklists, and Markdown export.
- **Follow-ups and job boards.** See upcoming interviews, due follow-ups, and scheduled job board check-ins in **Overview**.
- **Resumes.** Attach one PDF, DOC, or DOCX file per application, up to 10 MB. Preview PDFs in the workspace and download any attachment.
- **Workspace backups.** Export or restore records as JSON from **Settings**. Resume files are stored separately. Keep a copy of each file so you can reattach it after a restore.

## Quick start

Use Git, Node.js 24.x, and npm. A fresh checkout can run the public tour and browser-local workspace without service credentials.

```sh
git clone https://github.com/imayushsawant/Hound-Web.git
cd Hound-Web
npm ci
npm run dev
```

| Open                                         | What to expect                                                                                        |
| -------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| [Public tour](http://localhost:3000)         | An interactive walkthrough with sample applications and interview notes. Edits reset when you reload. |
| [Workspace](http://localhost:3000/workspace) | An empty workspace when Clerk is unconfigured. Records and resumes are saved in your current browser. |

In the workspace, go to **Applications → Add application**. Open the saved application to schedule an interview, write preparation notes, attach a resume, or set a follow-up.

Existing `/app` bookmarks redirect to `/workspace`.

## Signed-in setup

Clerk handles sign-in and Supabase PostgreSQL stores account workspaces. New accounts choose a country during onboarding, which puts relevant cities first in the location picker. Cloudflare R2 enables resume uploads for signed-in users.

### 1. Create a local environment file

Copy [`.env.example`](.env.example) to `.env.local`.

```sh
cp .env.example .env.local
```

In Windows PowerShell, run `Copy-Item .env.example .env.local`.

### 2. Configure Clerk and Supabase

Use a Clerk development instance and a Supabase project. Enable your preferred sign-in methods in Clerk and stay on `localhost` when signing in during local development.

| Variable                            | Value                                                                             |
| ----------------------------------- | --------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Publishable key from your Clerk instance.                                         |
| `CLERK_SECRET_KEY`                  | Secret key from the same Clerk instance.                                          |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL`     | Sign-in route. The template uses `/sign-in`.                                      |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL`     | Sign-up route. The template uses `/sign-up`.                                      |
| `DATABASE_URL`                      | Supabase PostgreSQL connection URI. Use the Session pooler for local development. |
| `DATABASE_MIGRATION_URL`            | Optional direct or Session pooler URI for migrations. Defaults to `DATABASE_URL`. |

Apply the migrations, then start the development server.

```sh
npm run db:migrate
npm run dev
```

Open [the workspace](http://localhost:3000/workspace) and create an account or sign in. The migration runner and app verify TLS with the bundled Supabase CA. Keep the `hound` schema outside the schemas exposed by the Supabase Data API.

### 3. Enable resume uploads with Cloudflare R2 (optional)

Create a private R2 bucket and a bucket-scoped **Object Read & Write** API token. Use the token’s S3-compatible credentials.

| Variable               | Value                                         |
| ---------------------- | --------------------------------------------- |
| `R2_ACCOUNT_ID`        | Cloudflare account ID.                        |
| `R2_ACCESS_KEY_ID`     | S3-compatible access key ID.                  |
| `R2_SECRET_ACCESS_KEY` | 64-character S3-compatible secret access key. |
| `R2_BUCKET_NAME`       | Private bucket name.                          |

In the bucket’s CORS policy, allow `PUT` from your app origins, including `http://localhost:3000` for local development. Allow the `Content-Type` and `If-None-Match` request headers. Restart the dev server after updating `.env.local`.

Supabase stores resume metadata. R2 stores the files and serves them through short-lived signed URLs.

### Production

Run `npm run build` followed by `npm start` to serve the production build. The public tour is available without credentials. The production workspace requires Clerk and Supabase.

Set the public Clerk variables before building and keep the Clerk secret key, database URLs, and R2 credentials server-side. If the app uses the Supabase Transaction pooler for a serverless deployment, set `DATABASE_MIGRATION_URL` to a direct or Session pooler URI before applying migrations.

## Development

Hound Web uses Next.js 16 (App Router), React 19, TypeScript, and CSS. Workspace data is accessed through `pg`, resume files through the AWS SDK for S3, and Markdown through React Markdown and `remark-gfm`.

| Location                                       | Contents                                                          |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| [`src/app/`](src/app/)                         | Landing page, workspace routes, authentication, and API handlers. |
| [`src/components/`](src/components/)           | Workspace interface, landing tour, and bundled Stageshow kit.     |
| [`src/lib/`](src/lib/)                         | Workspace models, browser storage, and server integrations.       |
| [`database/migrations/`](database/migrations/) | SQL migrations for the workspace schema.                          |

Before opening a pull request, run the checks below and describe how you verified the change. Include screenshots for visible UI changes and document any new environment variables or migration steps.

```sh
npm run typecheck
npm test
npm run build
```

To verify the schema against a configured database in a transaction that rolls back, run `npm run db:migrate -- --check`.

## License and credits

A project-wide license is currently unspecified. The bundled Stageshow kit has an [MIT license](src/components/kit/LICENSE), [notices](src/components/kit/NOTICE.md), and [brand asset credits](src/components/kit/brands/SOURCES.md). The workspace sidebar adapts the Bounce Sidebar from Rare UI under the [included license terms](src/components/rare-ui-license.txt).
