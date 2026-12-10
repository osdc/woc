# Discord bot

`bot/main.ts` runs next to the site on the jha VM as `woc-bot.service`. It reads the same SQLite database and never runs migrations (`WOC_SKIP_MIGRATIONS=1`), so the site must be deployed first.

## What it does

- `Winter of Code` category: `#announcements` (mentors post), `#general`, `#find-a-project` (project list with a join menu), `#leaderboard` (edited every 5 minutes), `#mentors` (WoC Mentor only).
- One category per approved project: `#<repo>-chat`, `#<repo>-help` (forum, tags easy/medium/hard), `#<repo>-feed` (read-only). Hidden until you join; WoC Mentors see all.
- Roles: `WoC Mentor`, `WoC Contributor`, `<repo>` per project, `<repo> mentor` per project (manage messages in that project).
- Removed projects move to the hidden `Archived` category. Nothing is deleted.
- Feed (every minute): approved claims, opened and merged PRs go to the project's feed; newly listed projects go to `#announcements` and get channels.
- Roles (every 2 minutes) for linked accounts: contributor if the contributor form is submitted, mentor and project roles for mentors, project role for an approved claim. Project roles taken with `/join` are never removed by the bot.
- Commands: `/link`, `/join`, `/leave`, `/sync` (Manage Server only).

`bot/layout.ts` holds the whole channel layout. `/sync` diffs it against what exists (tracked in `discord_objects`) and only creates or fixes what differs, so it is safe to run any time. Channels renamed or permission-edited by hand are put back on the next sync.

## Going live

1. discord.com/developers/applications, New Application, name it.
2. Bot tab: Reset Token, copy it. Leave all privileged intents off.
3. Invite it (replace `APP_ID` with the Application ID from General Information):
   `https://discord.com/oauth2/authorize?client_id=APP_ID&scope=bot+applications.commands&permissions=17448397840`
   That is View Channels, Send Messages, Manage Messages, Embed Links, Read Message History, Manage Channels, Manage Roles and Manage Threads.
4. Server Settings, Roles: drag the bot's role above where the WoC roles will be (top is simplest). It can only assign roles below its own.
5. Developer Mode on (User Settings, Advanced), right-click the server, Copy Server ID.
6. On the VM: `sudoedit /etc/woc.env`, add `DISCORD_TOKEN=...` and `DISCORD_GUILD_ID=...`.
7. `sudo systemctl enable --now woc-bot && journalctl -u woc-bot -n 20` should print `[bot] ready as ...`. Channels and roles appear within a few seconds.

`DISCORD_LINK_SECRET` in `/etc/woc.env` signs `/link` tokens; the site and the bot read the same value. Rotating it only invalidates links issued in the last 15 minutes.

Deploys restart the bot automatically (`systemctl try-restart woc-bot` in `deploy.sh`).
