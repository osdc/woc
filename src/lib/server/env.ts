/// <reference types="node" />
try {
	process.loadEnvFile();
} catch {}

const e = process.env;

export const env = {
	clientId: e.GITHUB_CLIENT_ID ?? '',
	clientSecret: e.GITHUB_CLIENT_SECRET ?? '',
	origin: (e.ORIGIN ?? 'http://localhost:5173').replace(/\/$/, ''),
	databasePath: e.DATABASE_PATH ?? './data/woc.db',
	admins: new Set((e.ADMIN_LOGINS ?? '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean)),
	syncToken: e.GITHUB_SYNC_TOKEN ?? '',
	syncInterval: Number(e.SYNC_INTERVAL_MS) || 300000,
	tokenKey: e.TOKEN_KEY || e.GITHUB_CLIENT_SECRET || 'dev-only-key',
	production: e.NODE_ENV === 'production',
	adminSecret: e.ADMIN_API_SECRET ?? '',
	discordLinkSecret: e.DISCORD_LINK_SECRET ?? '',
	devLogin: e.NODE_ENV !== 'production' && !!e.DEV_LOGIN
};
