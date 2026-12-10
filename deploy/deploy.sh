#!/usr/bin/env bash
set -euo pipefail
APP=/opt/woc
PORT=${PORT:-7900}
[ -d "$APP/repo" ] || git clone -q --bare --single-branch --branch release https://github.com/osdc/woc.git "$APP/repo"
git -C "$APP/repo" fetch -q --force origin release:release
sha=$(git -C "$APP/repo" rev-parse release)
[ "$(readlink -f "$APP/current")" = "$APP/releases/$sha" ] && exit 0
mkdir -p "$APP/releases/$sha"
git -C "$APP/repo" archive release | tar x -C "$APP/releases/$sha"
chown -R woc:woc "$APP/releases/$sha"
prev=$(readlink -f "$APP/current" || true)
ln -sfn "$APP/releases/$sha" "$APP/current.new" && mv -T "$APP/current.new" "$APP/current"
systemctl restart woc
for i in $(seq 1 20); do curl -fsS -o /dev/null "http://127.0.0.1:$PORT/" && break; sleep 1; done
if ! curl -fsS -o /dev/null "http://127.0.0.1:$PORT/"; then
	echo "health check failed, rolling back to $prev" >&2
	[ -n "$prev" ] && ln -sfn "$prev" "$APP/current" && systemctl restart woc
	exit 1
fi
systemctl try-restart woc-bot || true
echo "deployed $(cat "$APP/current/REVISION")"
ls -1dt "$APP"/releases/* | tail -n +4 | xargs -r rm -rf
