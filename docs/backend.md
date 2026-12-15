# Backend

SvelteKit server code, SQLite via built-in `node:sqlite`, GitHub OAuth via `arctic`. No other runtime deps (`@types/node` is a dev dep for type checking).

## Env

| var | default | notes |
| --- | --- | --- |
| `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | — | GitHub OAuth app. Callback URL: `${ORIGIN}/login/github/callback`. Scopes requested: `read:user public_repo` (mentors need `public_repo` so approving a claim can comment on the issue). |
| `ORIGIN` | `http://localhost:5173` | Public URL. adapter-node also reads it. |
| `DATABASE_PATH` | `./data/woc.db` | WAL mode. `:memory:` works for tests. |
| `ADMIN_LOGINS` | — | Comma list of GitHub logins, case-insensitive. |
| `GITHUB_SYNC_TOKEN` | — | Fine-grained read-only PAT (public repos). Without it sync is off and the app serves what is in the DB. |
| `SYNC_INTERVAL_MS` | `300000` | Delay between the end of one sync pass and the start of the next. |
| `TOKEN_KEY` | falls back to `GITHUB_CLIENT_SECRET` | Key material for AES-256-GCM encryption of mentors' OAuth tokens at rest. Changing it invalidates stored tokens (users just log in again). |
| `SEASON_JSON` | — | Partial override of `src/lib/season.ts`, e.g. `{"codingStarts":"2026-12-24T00:00:00+05:30"}`. |
| `DEV_LOGIN` | — | Any value enables `GET /login/dev?as=<login>` when `NODE_ENV !== 'production'`. Never set in production. |

`.env` is loaded with `process.loadEnvFile()` in dev, scripts and tests. Production should set real env vars (systemd `EnvironmentFile=`) and `NODE_ENV=production`.

## Run

```sh
npm install
cp .env.example .env
npm run seed                 # offline demo data, no GitHub needed
DEV_LOGIN=1 ADMIN_LOGINS=demo-admin npm run dev
# open /login/dev?as=demo-ana   (contributor)
#      /login/dev?as=demo-mentor (mentor of osdc/*), demo-mentor-2 (life2harsh/*), demo-admin
npm test                     # node:test, in-memory DB
```

Seeded users all start with `demo-`. The seed is idempotent and is for dev only: it writes PRs dated inside the coding window (late Dec 2026) so the leaderboard has points, which also moves the sync cursor forward. Do not seed a production DB. Reset with `rm -rf data && npm run seed`.

## Layout

- `src/lib/server/env.ts` env parsing. `db.ts` connection, migrations (`PRAGMA user_version`), `all/get/run/tx`. Columns are camelCase so rows map straight onto `src/lib/types.ts`.
- `auth.ts` sessions (sha256 of a random token stored, 30-day sliding expiry, refreshed when under 15 days left), user lookup and roles, token encryption.
- `rules.ts` pure logic: label to difficulty, PR to issue linking, points, claim limits, form validation. Fully unit tested.
- `queries.ts` read models for routes, leaderboard, inbox, `rescore`.
- `mentor-requests.ts` an approved mentor asks to co-mentor a live project from its page; the project's mentors get an email and an inbox item, and they or an admin (queue `mentorRequests`) approve or decline, which emails the requester and adds `project_mentors` on approval.
- `claims.ts` claim, approve, decline, reassign, release. `forms.ts` drafts and submissions. `sync.ts` GitHub polling. `github.ts` REST helper. `guards.ts` route guards and action helpers.

## Rules

- Roles: everyone is `contributor`; `mentor` when `mentorStatus = approved`; `admin` from `ADMIN_LOGINS` (or a row in `roles`).
- Difficulty from labels: `hard`/`advanced` > `medium`/`intermediate` > `easy`/`beginner`/`good first issue`. Matches whole words, so `difficulty: easy` and `level/hard` work.
- A PR links to an issue via `fixes|fixed|closes|closed|resolves|resolved #n` in its title or body. `PullRequest.linkedIssue` is that issue **number** within the same repo.
- Points: merged PR, linked issue exists in the synced repo, merged inside `[codingStarts, codingEnds]`: easy 10, medium 25, hard 50, unlabeled linked issue counts as easy. Otherwise 0. `stats.mergedPrs` and `LeaderRow.merged` count only scoring PRs. The leaderboard only lists people who have signed in.
- Claims: must have submitted the contributor form; at most 2 active claims (pending or approved, on open issues); one active claim per issue. Approve sets `issues.claimedBy` and declines other pending claims on that issue, then updates GitHub on a best-effort basis: it adds the contributor as an assignee (POST, never replaces) and comments. It uses the approver's token, else any project mentor's token. GitHub only accepts non-collaborators as assignees after they comment on the issue, so the comment asks them to comment when the assignment did not take. Approval and the mentor bulk comment sync check existing issue comments first, so rerunning the sync does not post duplicates. `claims.ghAssigned` records the result; the sync tick retries unassigned approved claims whenever the issue's `updatedAt` moves past `ghTriedAt`. GitHub errors never block an approval. Reassign removes the previous assignee; releasing an approved claim removes the assignee. `assign` reassigns the issue to any signed-in login (limit still applies). Contributors can `release` from `/dashboard`.
- Mentor inbox: pending claims, unclaimed issues opened in the last 7 days, open PRs not yet approved. Admins see every approved project.
- Forms: drafts autosave per question (`POST /api/forms/[form]/draft {questionId, value}`; format errors on url/email are allowed while typing, invalid choices are rejected). `max` means max characters for short/long (defaults 200/4000), max picks for multi, upper bound for scale (default 5). Submitting contributor/mentor replaces the previous submission. Mentor submit sets `mentorStatus = pending` unless already approved. Project submit creates a `proposed` project (`source = org` for `osdc/*`), adds the submitter and listed logins as mentors, and clears the draft so another can be proposed. Approving a mentor links them to existing projects named `owner/repo` in their answers; approving a project approves its proposer as a mentor.

## Sync

Started from the `init` hook, once per process (`globalThis` guard), skipped during build and when `GITHUB_SYNC_TOKEN` is unset. Each approved project, sequentially:

1. `GET /repos/o/r` for stars.
2. `GET /repos/o/r/issues` (first run `state=open`, then `state=all&since=<newest updatedAt we have>`), PRs filtered out.
3. `GET /repos/o/r/pulls?state=all&sort=updated` paged until older than the newest PR we have (first run: 30 days before applications open). Open changed PRs get one `/reviews` call for `reviewState`.

Every first-page request sends `If-None-Match`; ETags live in `sync_state`. 304s cost no rate limit. Errors are logged and written to `sync_state` (`<projectId>:error`), and never crash the server; the admin `counts.sync_errors` shows them.

## Routes (backend)

`/login/github`, `/login/github/callback`, `POST /logout`, `/login/dev`, `POST /api/forms/[form]/draft`, `GET /admin/export/{users,submissions,claims,prs}.csv` (admin only, never includes tokens, cells starting with `= + - @` are escaped). Loader shapes are in the task contract and `src/lib/types.ts`. Action failures return `fail(status, {message})`, form submit returns `fail(400, {errors: {questionId: message}})`, success returns `{success: true}`.

## Deploy (jha VM)

```sh
npm ci && npm run build
NODE_ENV=production ORIGIN=https://woc.osdc.dev PORT=3000 node build
```

Run under systemd with `EnvironmentFile=/etc/woc.env` and `DATABASE_PATH` on persistent disk; nginx proxies to `PORT`. Back up with `sqlite3 woc.db ".backup woc-$(date +%F).db"` (safe while running in WAL mode). Single process only: the sync loop and SQLite writer are per process.

## Event flow automation

- `reminders.ts`: mentor digests at 10:00 IST, Mondays before coding and daily during it, only for claims pending over 24 h or PRs unreviewed for 3 days. Every 15 minutes during coding, approved claims with no PR from the claimant (linked to the issue, or opened in the project after the claim) get the `idleClaim` warning after 4 days (`claims.warnedAt`) and are released after 7 days, at least 2 days after the warning, with a `claimExpired` mail. The clock starts at `max(decidedAt, codingStarts)`; reassigning restarts it.
- `rules.ts`: a PR opened before `codingEnds` still scores if merged within `MERGE_GRACE_DAYS` (3) after it. `scoringClosesAt` is when scores are final.
- `queries.ts` `prNote`: why a PR has no points; shown on the dashboard and in the admin zero-point queue.
- `results.ts`: after `scoringClosesAt`, `/certificate/[login]` renders a printable certificate for scoring contributors and mentors of live projects, the leaderboard shows final results, and the admin form "Results and certificates" mails everyone their link once.
- `/conduct` is the code of conduct, linked from the site footer and every mail footer.

## Admin mailer and templates

The admin "Send mail" form (`src/lib/server/mailer.ts`) sends to an audience: a saved SQL filter, or specific logins and emails. Picking a template from `src/lib/server/mail-templates.ts` fills the audience, subject, heading, body and button; any field typed into the form overrides the template's. Placeholders are filled at send time: `{projects}`, `{today}`, `{ends}`, `{grace}` and `{days_left}` once for the whole mail from the database and `season.ts`, and `{name}` (first word of the GitHub name, else the login) and `{login}` per recipient. Unknown placeholders are refused. Sending needs a preview of the same input first, skips anyone who already got the same subject unless forced, logs every send in `mail_log`, and saves each mail to the Sent folder. To add a template, add an entry to `templates`.
