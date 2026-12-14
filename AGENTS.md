<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Confirm web and mobile scope

Hound is one product across the browser and Android. Start from the expectation that product changes apply to both versions, even when a request describes only one of them. Before making edits, ask the user to confirm whether the change should appear on both versions or on a specific platform. Treat an explicit platform scope in the request as confirmation.

Check both clients for effects from changes to shared data, APIs, or rules. When both versions are in scope, implement and verify the change in both. If a shared change would also affect a platform outside the confirmed scope, explain the impact and confirm the expanded scope before proceeding.
