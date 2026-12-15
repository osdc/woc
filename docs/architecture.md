# OSDC Winter of Code — architecture

One SvelteKit 3 app (adapter-node), Node 26, `node:sqlite` (no native deps), deployed on the jha VM behind nginx.

## Roles
visitor (no login) · contributor · mentor (admin-approved) · admin (`ADMIN_LOGINS` env). Login is GitHub OAuth only.

## Source of truth
GitHub owns issues and PRs. The app mirrors them by polling the REST API with conditional requests (ETag), every `SYNC_INTERVAL_MS` (default 5 min), for every approved project. No GitHub App needed (we are not osdc org admins). An optional webhook route can be added later.

Claim flow: contributor presses Claim → claim row `pending` → mentor inbox → approve sets issue.claimedBy, then adds the contributor as a GitHub assignee and comments with a mentor's token; if GitHub refuses (the contributor has not commented on the issue yet), the sync retries after the issue changes. PR merged whose body references the issue (`fixes #n`) → points by difficulty label (easy 10, medium 25, hard 50).

## Forms
Questions live as JSON in `src/lib/forms/*.json` (public). Answers go to SQLite (private). One question per screen, autosave each answer as a draft, submit once. Forms: contributor, mentor, project proposal.

## Layout
- `src/lib/types.ts` — shared contract (do not change shapes without updating both sides)
- `src/lib/server/` — db, auth, github sync, queries (backend agent)
- `src/routes/**/+page.server.ts`, `src/routes/api/**`, `src/hooks.server.ts` — backend agent
- `src/lib/ui/`, `src/app.css`, `src/routes/**/+page.svelte`, `+layout.svelte` — frontend agent

## Env
`GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `ORIGIN`, `DATABASE_PATH` (default `./data/woc.db`), `ADMIN_LOGINS` (comma list), `GITHUB_SYNC_TOKEN` (read-only PAT for polling), `SEASON_JSON` (optional dates override).
