#!/usr/bin/env bash
set -euo pipefail
APP=/opt/woc
URL=${WOC_RELEASE_URL:-https://github.com/osdc/woc/releases/download/latest/woc.tgz}
mkdir -p "$APP/releases"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
curl -fsSL --retry 3 -o "$tmp/woc.tgz" "$URL"
sum=$(sha256sum "$tmp/woc.tgz" | cut -c1-12)
[ -e "$APP/releases/$sum" ] && [ "$(readlink -f "$APP/current")" = "$APP/releases/$sum" ] && exit 0
mkdir -p "$APP/releases/$sum"
tar xzf "$tmp/woc.tgz" -C "$APP/releases/$sum"
chown -R woc:woc "$APP/releases/$sum"
prev=$(readlink -f "$APP/current" || true)
ln -sfn "$APP/releases/$sum" "$APP/current.new" && mv -T "$APP/current.new" "$APP/current"
systemctl restart woc
for i in $(seq 1 20); do curl -fsS -o /dev/null http://127.0.0.1:${PORT:-7900}/ && break; sleep 1; done
if ! curl -fsS -o /dev/null http://127.0.0.1:${PORT:-7900}/; then
	echo "health check failed, rolling back to $prev" >&2
	[ -n "$prev" ] && ln -sfn "$prev" "$APP/current" && systemctl restart woc
	exit 1
fi
echo "deployed $sum ($(cat "$APP/current/REVISION"))"
ls -1dt "$APP"/releases/* | tail -n +4 | xargs -r rm -rf
