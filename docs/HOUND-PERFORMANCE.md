# Hound performance

## Changes

- The public landing page serves a preview in its initial HTML. Clerk’s browser SDK loads on account pages. The site serves DM Sans and Manrope itself, and the landing page requests the Fontshare stylesheets after its initial render.
- Vercel Functions are configured for Mumbai (`bom1`). This uses the Mumbai Supabase pooler in the local configuration as the target. Confirm that the production environment uses that region when verifying the deployment.
- Opening the web workspace streams a loading state while the account snapshot is fetched. The workspace query already hides expired applications, so opening it no longer runs a database cleanup transaction. The scheduled recycle-bin job handles physical deletion.
- Browser and Android saves use the same API. Each populated table of applications, interview rounds, or job boards now sends its deleted and changed rows in one PostgreSQL statement instead of two. A save with records in all three tables and no resume attachments avoids four database round trips. The fourth comes from skipping the empty resume lookup.
- Web and Android upload files directly to R2. The backend now checks the total object size, media type, and file signature with one ranged GET instead of a HEAD followed by a ranged GET. It also combines two database checks when reserving the upload. Pending uploads, overwrite protection, and the workspace revision check still apply.
- Android starts Clerk initialization while bundled fonts load.

## Browser benchmark

These are the medians of three runs per local production build in Chrome. Each run used a 390 px viewport, 4× CPU throttling, 150 ms added latency, and 1.6 Mbit/s download. The Clerk development handshake ran before measurement, and the HTTP cache was cleared before each visit. JavaScript transfer was counted through six seconds after navigation.

| Metric | Before | After |
| --- | ---: | ---: |
| First contentful paint | 880 ms | 632 ms |
| Browser load event | 3.36 s | 1.91 s |
| Hero preview markup available | 3.58 s | 263 ms |
| JavaScript transferred | 627 KiB | 193 KiB |
| Render-blocking external font stylesheets | 3 | 0 |

## Why 100× across all operations is out of reach

1. The earlier production Chrome runs put the first visible content around **2.0 seconds** with an emulated **150 ms** connection. A 100× improvement would require about **20 ms**. Even one cold network request under that same profile incurs 150 ms of latency before page transfer or rendering.
2. Upload duration is at least `file size in bits ÷ upstream throughput`. A **1 MiB** resume over **10 Mbit/s** takes at least **0.84 seconds** to transmit, even with instant authorization and validation. A 100× reduction of a **3-second** upload would leave **30 ms** for the entire operation. The file alone would require about **280 Mbit/s**, before request latency or storage confirmation.
3. An interface can show a local edit immediately. Confirming it is durable still requires a response from the server after the database write or R2 operation. Hound’s saved and uploaded states continue to represent confirmed operations.

## Verification

The web production build, both TypeScript checks, the automated tests, and an Android production bundle were run locally. A temporary PostgreSQL instance replayed create, edit, delete, clear, and stale-revision cases against the old and new save implementations. The resulting snapshots matched. Upload tests cover size, content type, file signature, and repeated confirmation of an already-ready upload.

Read-only checks from the development machine measured **21–27 ms** for a warm Supabase `SELECT 1` and **516–625 ms** for an R2 `HeadBucket` request. These only measure their respective service requests from that machine. A production deployment and authenticated tests on a browser and Android device are needed to measure full workspace saves and resume uploads. Compare the same account, file, and network before and after deployment, and verify the function region in the `x-vercel-id` response header.
