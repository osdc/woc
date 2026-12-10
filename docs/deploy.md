# Deploy

Push to `main` → GitHub Actions (`.github/workflows/ci.yml`) type-checks, tests and builds, then force-pushes the build plus production `node_modules` as a single commit to the `release` branch. No deploy secrets live in GitHub.

The jha VM pulls: `woc-deploy.timer` runs `/opt/woc/deploy.sh` every 2 minutes. It fetches the `release` branch with git (release asset downloads were served stale from GitHub's cache), unpacks it into `/opt/woc/releases/<sha>`, switches `/opt/woc/current`, restarts `woc.service`, and rolls back if `http://127.0.0.1:7900/` does not answer within 20 s. The last 3 releases are kept.

## Layout on the VM
- `/opt/woc/node` — Node 26
- `/opt/woc/current` — running release (user `woc`)
- `/var/lib/woc/woc.db` — SQLite database (private, never in git)
- `/etc/woc.env` — secrets: `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_SYNC_TOKEN`, `TOKEN_KEY`, `ADMIN_LOGINS`, `ORIGIN`
- nginx site `woc` → `127.0.0.1:7900`, TLS by certbot

## Common tasks
- Deploy now: `sudo systemctl start woc-deploy`
- Logs: `journalctl -u woc -u woc-deploy -f`
- Roll back: `sudo ln -sfn /opt/woc/releases/<sha> /opt/woc/current && sudo systemctl restart woc`
- List a project: `cd /opt/woc/current && sudo -u woc env DATABASE_PATH=/var/lib/woc/woc.db /opt/woc/node/bin/node scripts/add-project.ts owner/repo medium`, or use the Admin page.
- Backup: `sudo -u woc /opt/woc/node/bin/node -e "new (require('node:sqlite').DatabaseSync)('/var/lib/woc/woc.db').exec(\"VACUUM INTO '/var/lib/woc/backup.db'\")"`

## Admin

- **Where:** WoC is managed from https://admin.osdc.dev (private repo `osdc/admin`). It calls `/api/admin/*` on `127.0.0.1:7900`.
- **Signing:** every call is signed with `ADMIN_API_SECRET` from `/etc/woc.env`. The same secret is stored for the `woc` event in the admin database.
- **Public access:** nginx answers 404 for `/api/admin` on the public host.
- **Rotating the secret:** set a new value in `/etc/woc.env`, restart `woc`, and paste the same value into the event's settings on admin.osdc.dev.
