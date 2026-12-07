<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Dashboard implementation rules

- Build UI with Tailwind utilities and the existing DaisyUI components/theme. Prefer theme tokens and standard responsive size utilities over arbitrary CSS values or a second component framework.
- Use `pnpm` for package installs, scripts, and dependency-lockfile changes.
- Give data-consuming dashboard components their own TanStack Query consumer; share the query key and fetcher. Keep loading states component-level with DaisyUI skeletons so the rest of the dashboard renders immediately.
- Preserve the static-export boundary: keep data loading in the browser and behind a shared query module, not a runtime route or server-only data endpoint.
- Keep synthetic-data and prototype wording out of visible dashboard copy.
- Load browser-only libraries after mount; keep them out of server evaluation. Provide visible attribution for third-party map data.
- Never infer exact sample coordinates from administrative location names. Label centroid or representative points as approximate, not sample GPS.
