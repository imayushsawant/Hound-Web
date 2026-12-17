<div align="center">
  <img src="public/hound.svg" width="72" height="72" alt="Hound logo" />
  <h1>Hound</h1>
  <p>A personal workspace for tracking job applications, preparing for interviews, and keeping up with follow-ups.</p>
  <p><a href="https://hound.ayushsawant.dev/">Public walkthrough</a> · <a href="https://hound.ayushsawant.dev/workspace">Open workspace</a> · <a href="#quick-start">Run locally</a></p>
</div>

[Android testing shortcuts and Play release checklist](docs/HOUND-ANDROID-DEVELOPMENT.md)

## Features

- **Application tracking.** Record roles, companies, sources, and statuses. Search and filter applications or view multiple roles at the same company.
- **Interview preparation.** Schedule interview rounds and keep notes with Markdown previews, interactive checklists, and Markdown export.
- **Follow-ups and job boards.** See upcoming interviews, due follow-ups, and scheduled job board check-ins in **Overview**.
- **Resumes.** Attach one PDF, DOC, or DOCX file per application, up to 10 MB. Preview PDFs in the workspace and download any attachment.
- **Workspace backups.** Export or restore records as JSON from **Settings**. Resume files are stored separately. Keep a copy of each file so you can reattach it after a restore.
- **Recycle bin.** Restore deleted applications and their attachments from **Settings** within one month.

## Quick start

Use Git, Node.js 24.x, and npm. A fresh checkout can run the public tour and browser-local workspace without service credentials.

```sh
git clone https://github.com/imayushsawant/Hound-Web.git
cd Hound-Web
npm ci
npm run dev
```

After starting the dev server, open `http://localhost:3000` for the walkthrough or go to `/workspace` to try the browser-local workspace. The walkthrough uses sample data and resets on reload. With Clerk unconfigured, the local workspace starts empty and saves records and resumes in your browser.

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

Open `http://localhost:3000/workspace` and create an account or sign in. The migration runner and app verify TLS with the bundled Supabase CA. Keep the `hound` schema outside the schemas exposed by the Supabase Data API.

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

Apply the database migrations before deploying the recycle bin. Set a server-only `CRON_SECRET` in the Vercel production environment to authorize the daily cleanup of expired applications and attachments. The workspace excludes expired items as soon as their retention period ends. [Vercel cron setup](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs#securing-cron-jobs)

Apply `npm run db:migrate` on the target database before rolling out job-board descriptions, check calendars, or application withdrawal reasons.

### Email reminders beta

Apply `npm run db:migrate` before deploying. Verify a sender domain in Resend and configure `RESEND_API_KEY`, `EMAIL_REMINDER_FROM`, and `EMAIL_REMINDER_ORIGIN` for the deployment. Set `EMAIL_ADMIN_USER_IDS` to the comma-separated Clerk IDs that can approve access. Generate separate high-entropy values for `EMAIL_CRON_SECRET` and `EMAIL_UNSUBSCRIBE_SECRET`. Keep the unsubscribe secret stable so links in previously sent emails continue to work.

Hound renders the interview and job-board templates in [`src/lib/server/reminder-templates.ts`](src/lib/server/reminder-templates.ts) and sends both HTML and plain text to Resend. Deploy template changes with the app. The sender configuration is shared by both email types.

Enable Supabase Cron and `pg_net`. In Supabase Vault, create `hound_email_cron_url` containing the full HTTPS `/api/cron/email-reminders` URL and `hound_email_cron_secret` containing the same value as `EMAIL_CRON_SECRET`. Run this once in the Supabase SQL editor to schedule the sender.

```sql
SELECT cron.schedule('hound-email-reminders', '*/5 * * * *', $$
  SELECT net.http_post(
    url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'hound_email_cron_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (
        SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'hound_email_cron_secret'
      )
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
$$);
```

For the first delivery check, use a designated verified test account and approve it from **Account → Email access**. Enable both categories in its workspace. Add an upcoming interview dated tomorrow and a due board set to the next local send hour. Confirm the board email at that hour and the interview email at 9 AM local time the day before the round. Check the email links and unsubscribe from one category to confirm the other stays enabled. Use a staging deployment with its own database and sender configuration for test deliveries.

The sender reserves quota in UTC. The defaults allow 90 daily and 2,400 monthly reminders, including up to 60 daily and 1,800 monthly board digests. Configure the four `EMAIL_*_LIMIT` settings before changing provider capacity. The cron endpoint reports aggregate send, retry, failure, and quota counts in the application logs. Review usage at 70 sends in a day, 2,000 in a month, or the first quota skip. [Supabase Cron](https://supabase.com/docs/guides/cron) · [Resend pricing](https://resend.com/pricing)

## Development

The browser app uses Next.js 16 (App Router), React 19, TypeScript, and CSS. Workspace data is accessed through `pg`, resume files through the AWS SDK for S3, and Markdown through React Markdown and `remark-gfm`.

| Location                                       | Contents                                                          |
| ---------------------------------------------- | ----------------------------------------------------------------- |
| [`src/app/`](src/app/)                         | Landing page, workspace routes, authentication, and API handlers. |
| [`src/components/`](src/components/)           | Workspace interface, landing tour, and bundled Stageshow kit.     |
| [`src/lib/`](src/lib/)                         | Workspace models, browser storage, and server integrations.       |
| [`database/migrations/`](database/migrations/) | SQL migrations for the workspace schema.                          |

Confirm whether each product change should appear on both web and mobile or on a specific platform before implementing it. Check both versions for the effects of shared backend or workspace changes. See the [platform scope instructions](AGENTS.md#confirm-web-and-mobile-scope).

Before opening a pull request, run the checks below and describe how you verified the change. Include screenshots for visible UI changes and document any new environment variables or migration steps.

```sh
npm run typecheck
npm test
npm run build
```

To verify the schema against a configured database in a transaction that rolls back, run `npm run db:migrate -- --check`.

### Android app

The Android app lives in [`apps/mobile/`](apps/mobile/). One Hound account works in the app and in a browser. Both use the same Clerk instance, workspace API, and [workspace models and rules](packages/core/).

1. Run `npm ci` from the repo root. Copy `apps/mobile/.env.example` to `apps/mobile/.env.local` and set `EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY` to the publishable key from the Clerk instance used by the backend. Enable that instance’s Native API and email code sign-in.
2. Set `EXPO_PUBLIC_HOUND_API_URL` to an HTTPS development deployment that includes `GET /api/workspace`. To test on your Wi-Fi with the local backend instead, bind Next.js to the computer’s Wi-Fi IPv4 address and use that address in the URL, for example `http://192.168.1.10:3001`.

   ```sh
   npm exec -- next dev --hostname 192.168.1.10 --port 3001
   ```

3. Run `npm run mobile:go` and scan the QR code with Expo Go on Android. Use the same Wi-Fi network for the computer and phone. A tunnel for Metro can serve the JavaScript remotely. Account sync still needs a backend reachable by the phone.

In Expo Go, choose **Continue with email → Create an account** to verify a new email and test first-time workspace setup. The backend must include `POST /api/workspace/onboarding`. **Explore sample workspace** is available from sign-in, during onboarding, and in Account. Sample edits are discarded when you leave.

Use **Account → Development → Replay onboarding** in a development preview to repeat setup with your existing account. The [Android testing shortcuts and Play release checklist](docs/HOUND-ANDROID-DEVELOPMENT.md) tracks each shortcut and how to verify it is disabled for release.

The privacy policy is at `/privacy`. The public `/delete-account` page and the Android **Account → Privacy and account deletion** panel both submit deletion requests for the signed-in account. Before deploying, run `npm run db:migrate` and configure `CRON_SECRET` for the daily cleanup and `HOUND_PRIVACY_CONTACT_EMAIL` with a monitored inbox. Use Hound’s deletion flow for self-service deletion so account data and uploaded files are removed together. The job suspends the account before cleanup and allows outstanding requests and upload links to expire. Verify the full flow using a disposable account before opening it to users.

Google uses Android’s native account picker in a development build. Use the Web OAuth client ID from the existing Google connection in Clerk, and register the Android package `dev.ayushsawant.hound` in the same Google Cloud project with the SHA-1 of the APK’s signing certificate. Register the package and SHA-256 fingerprint in Clerk, then set the two public Google client IDs from the app’s environment example. Use the Play signing certificate for builds distributed through Google Play. Expo Go previews support Email. [Clerk’s native Google setup](https://clerk.com/docs/expo/guides/configure/auth-strategies/sign-in-with-google)

If the app says Google sign-in is still being configured, set `EXPO_PUBLIC_CLERK_GOOGLE_WEB_CLIENT_ID` in `apps/mobile/.env.local` for the Clerk instance you use, restart Metro, and reopen that server in the installed development client. A client that already includes the Google native module can load the client ID from Metro without rebuilding. For builds that ship a bundled preview, set the Google IDs in the EAS environment selected by that build profile. Use a Hound-owned signing key when registering a build for production Google sign-in. The default `development` profile uses a shared Android debug certificate. [EAS environment variables](https://docs.expo.dev/eas/environment-variables/usage/)

For an installable development client, open the [Hound Expo project](https://expo.dev/accounts/imayushsawants-team/projects/hound-mobile) or run the build from the app workspace. Keep the development Clerk key paired with its development backend. Expo Go reads these two public values from the app’s local environment when Metro starts. Restart Metro after changing them.

```sh
cd apps/mobile
eas build --platform android --profile development
```

Install the resulting APK on Android. From the repo root, run `npm run mobile` and open the development server in the installed Hound app. Metro serves JavaScript changes to both preview clients. Rebuild the APK after changing native dependencies or native configuration. Run `npm run mobile:typecheck` to check the mobile app.

Use `eas build --platform android --profile preview` from `apps/mobile` for a signed APK that can test native Google sign-in without Metro. The `preview` EAS environment supplies the public Clerk publishable key, Hound API URL, and Google client IDs. Register the signing certificate for this APK with Google Cloud and Clerk. Because the signed preview and the debug APK use the same package name with different certificates, Android requires removing the debug APK before installing the signed preview. This clears the session stored on that device.

## License and credits

A project-wide license is currently unspecified. The bundled Stageshow kit has an [MIT license](src/components/kit/LICENSE), [notices](src/components/kit/NOTICE.md), and [brand asset credits](src/components/kit/brands/SOURCES.md). The workspace sidebar adapts the Bounce Sidebar from Rare UI under the [included license terms](src/components/rare-ui-license.txt).
