# Hound Web

Track job applications, prepare for interviews, and keep follow-ups in one place.

![Build status placeholder](https://img.shields.io/badge/build-placeholder-lightgrey)
![Version placeholder](https://img.shields.io/badge/version-placeholder-lightgrey)
![License placeholder](https://img.shields.io/badge/license-unspecified-lightgrey)

## Description

Hound Web is a personal job-search workspace for job seekers managing several applications at once. It brings application details, company information, interview notes, resumes, and follow-up reminders together so you can see where each opportunity stands and what needs your attention next.

The public landing page includes an interactive tour with sample data. You can also run a browser-local workspace for development or connect Clerk and Supabase to use a signed-in workspace.

## Key Features

- Track applications by company, role, status, date, location, and source. Search and filter applications, and view multiple roles under the same company.
- Schedule interview rounds and keep preparation and interview notes alongside each application. Notes support Markdown preview, interactive task lists, and Markdown export.
- See upcoming interviews, application follow-ups, and due job-board check-ins on the overview. Set a check-in schedule for each board and mark it checked after visiting.
- Attach one PDF, DOC, or DOCX resume per application, up to 10 MB. Preview PDFs in the workspace and download attached files.
- Sign in with Clerk and select a preferred country during onboarding. Hound uses that preference to put relevant cities first in its curated location picker.
- Export and restore workspace records as JSON from Settings. Resume files are stored separately and can be reattached after a restore.

## Tech Stack

| Area | Technologies |
| --- | --- |
| Application | Next.js 16 App Router, React 19, TypeScript, CSS |
| Authentication | Clerk |
| Database | Supabase PostgreSQL and the `pg` client |
| Resume storage | Cloudflare R2 and the AWS SDK for JavaScript S3 client |
| Markdown | React Markdown and `remark-gfm` |
| UI and motion | Motion, Lucide, Phosphor Icons, and Stageshow |
| Testing | Vitest |

## Prerequisites & Installation

- Git, Node.js 24.x, and npm.
- A Clerk development instance and a Supabase project for signed-in workspaces. Cloudflare R2 is optional and enables resume uploads in those workspaces.

### 1. Clone the repository and install dependencies

```sh
git clone https://github.com/imayushsawant/Hound-Web.git
cd Hound-Web
npm ci
```

### 2. Set up your local environment

For the public tour and browser-local development, you can go straight to step 3. For a signed-in workspace, copy the environment template.

**macOS or Linux**

```sh
cp .env.example .env.local
```

**Windows PowerShell**

```powershell
Copy-Item .env.example .env.local
```

Fill in the Clerk keys and Supabase connection string in `.env.local` as described in [Configuration](#configuration). Then apply the database migrations.

```sh
npm run db:migrate
```

### 3. Start the development server

```sh
npm run dev
```

Open the [landing page](http://localhost:3000) or go directly to [your workspace](http://localhost:3000/workspace). Existing `/app` bookmarks redirect to `/workspace`. Use the `localhost` address for local Clerk sign-in and sign-up.

## Usage

### Explore the tour

Try editing an application or checking off a preparation task on the landing page. The tour uses sample data and resets on refresh. See the [tour rehearsal notes](src/components/landing/REHEARSAL.md) for details about the walkthrough and optional recording tools.

### Track an application

1. Open [the workspace](http://localhost:3000/workspace). With Clerk configured, sign in and choose your country when prompted. New accounts start with an empty workspace.
2. In **Applications**, select **Add application** and enter the company, role, and application details.
3. When the application opens, add an interview round, write preparation notes, or attach the resume you sent. Resume uploads are available in browser-local development and in signed-in workspaces with R2 configured.
4. Check **Overview** for upcoming interviews and follow-ups, or use **Job boards** to track when you last visited each board.

In browser-local development, application records and resume files live in the current browser. Signed-in workspaces store records in Supabase under the Clerk account.

### Run a production build locally

```sh
npm run build
npm start
```

The production build serves the public tour. Access to the production workspace requires Clerk and Supabase configuration.

## Configuration

Use [.env.example](.env.example) as the template for local and deployment settings. Keep database credentials, the Clerk secret key, and R2 credentials in the server environment. Set the public Clerk variables before building for deployment.

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Publishable key from your Clerk instance. |
| `CLERK_SECRET_KEY` | Server-side secret key from the same Clerk instance. |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` | Sign-in route. The template uses `/sign-in`. |
| `NEXT_PUBLIC_CLERK_SIGN_UP_URL` | Sign-up route. The template uses `/sign-up`. |
| `DATABASE_URL` | Supabase PostgreSQL connection URI for the app. |
| `DATABASE_MIGRATION_URL` | Optional direct or session-pooler URI for the migration runner. Defaults to `DATABASE_URL`. |
| `R2_ACCOUNT_ID` | Cloudflare account ID. |
| `R2_ACCESS_KEY_ID` | S3-compatible R2 access key ID. |
| `R2_SECRET_ACCESS_KEY` | 64-character S3 secret access key issued by R2. |
| `R2_BUCKET_NAME` | Name of the private bucket for resume files. |

### Clerk and Supabase

Enable your preferred sign-in methods in Clerk. Use the Supabase Session pooler for local development and the Transaction pooler for a serverless deployment. When the app uses the Transaction pooler, set `DATABASE_MIGRATION_URL` to a direct or session-pooler URI. The app and migration runner verify TLS using the bundled Supabase CA. Keep the `hound` schema private and outside the schemas exposed by the Supabase Data API.

The following command checks the migrations in a transaction that rolls back.

```sh
npm run db:migrate -- --check
```

### Optional Cloudflare R2 storage

Create a private R2 bucket and generate a bucket-scoped **Object Read & Write** API token. Enter its S3-compatible credentials in the four R2 variables above. In the bucket's CORS settings, allow `PUT` from your app origins, including `http://localhost:3000` for local development, and allow the `Content-Type` and `If-None-Match` request headers.

Supabase stores resume metadata and the link to the application. R2 stores the file, and downloads use short-lived signed URLs.

## Contributing

1. Create a branch for your change and keep the pull request focused.
2. Run the checks below before opening the pull request.
3. Describe the change and how you verified it. Include screenshots for visible UI changes and document any new settings or migration steps.

```sh
npm run typecheck
npm test
npm run build
```

## License

A project-wide license is currently unspecified. The bundled Stageshow kit is covered by its [MIT license](src/components/kit/LICENSE), with separate [notices](src/components/kit/NOTICE.md) and [brand asset credits](src/components/kit/brands/SOURCES.md). The workspace sidebar adapts the Bounce Sidebar from [Rare UI](https://rareui.com) under the [included license terms](src/components/rare-ui-license.txt).
