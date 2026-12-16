import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
// src/lib/server/env.ts
try {
	process.loadEnvFile();
} catch {}
var e = process.env;
var env = {
	clientId: e.GITHUB_CLIENT_ID ?? "",
	clientSecret: e.GITHUB_CLIENT_SECRET ?? "",
	origin: (e.ORIGIN ?? "http://localhost:5173").replace(/\/$/, ""),
	databasePath: e.DATABASE_PATH ?? "./data/woc.db",
	admins: new Set((e.ADMIN_LOGINS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean)),
	syncToken: e.GITHUB_SYNC_TOKEN ?? "",
	syncInterval: Number(e.SYNC_INTERVAL_MS) || 3e5,
	tokenKey: e.TOKEN_KEY || e.GITHUB_CLIENT_SECRET || "dev-only-key",
	production: e.NODE_ENV === "production",
	adminSecret: e.ADMIN_API_SECRET ?? "",
	discordLinkSecret: e.DISCORD_LINK_SECRET ?? "",
	devLogin: e.NODE_ENV !== "production" && !!e.DEV_LOGIN
};
// src/lib/server/db.ts
var migrations = [
	`CREATE TABLE users (
		id INTEGER PRIMARY KEY,
		githubId INTEGER NOT NULL UNIQUE,
		login TEXT NOT NULL UNIQUE COLLATE NOCASE,
		name TEXT,
		avatarUrl TEXT NOT NULL DEFAULT '',
		mentorStatus TEXT NOT NULL DEFAULT 'none',
		accessToken TEXT,
		createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ'))
	);
	CREATE TABLE sessions (
		id TEXT PRIMARY KEY,
		userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		expiresAt INTEGER NOT NULL
	);
	CREATE TABLE roles (
		userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		role TEXT NOT NULL,
		PRIMARY KEY (userId, role)
	);
	CREATE TABLE projects (
		id INTEGER PRIMARY KEY,
		owner TEXT NOT NULL COLLATE NOCASE,
		repo TEXT NOT NULL COLLATE NOCASE,
		tagline TEXT NOT NULL DEFAULT '',
		description TEXT NOT NULL DEFAULT '',
		language TEXT NOT NULL DEFAULT '',
		stack TEXT NOT NULL DEFAULT '',
		source TEXT NOT NULL DEFAULT 'community',
		difficulty TEXT NOT NULL DEFAULT 'medium',
		stars INTEGER NOT NULL DEFAULT 0,
		setup TEXT NOT NULL DEFAULT '',
		status TEXT NOT NULL DEFAULT 'proposed',
		proposedBy INTEGER REFERENCES users(id),
		createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ')),
		UNIQUE (owner, repo)
	);
	CREATE TABLE project_mentors (
		projectId INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
		login TEXT NOT NULL COLLATE NOCASE,
		PRIMARY KEY (projectId, login)
	);
	CREATE TABLE issues (
		id INTEGER PRIMARY KEY,
		projectId INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
		number INTEGER NOT NULL,
		title TEXT NOT NULL,
		body TEXT NOT NULL DEFAULT '',
		url TEXT NOT NULL,
		state TEXT NOT NULL,
		difficulty TEXT,
		labels TEXT NOT NULL DEFAULT '[]',
		author TEXT NOT NULL,
		claimedBy TEXT COLLATE NOCASE,
		createdAt TEXT NOT NULL,
		updatedAt TEXT NOT NULL,
		UNIQUE (projectId, number)
	);
	CREATE TABLE claims (
		id INTEGER PRIMARY KEY,
		issueId INTEGER NOT NULL REFERENCES issues(id) ON DELETE CASCADE,
		contributor TEXT NOT NULL COLLATE NOCASE,
		mentor TEXT COLLATE NOCASE,
		status TEXT NOT NULL DEFAULT 'pending',
		createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ')),
		decidedAt TEXT
	);
	CREATE INDEX claims_contributor ON claims (contributor, status);
	CREATE INDEX claims_issue ON claims (issueId, status);
	CREATE TABLE pull_requests (
		id INTEGER PRIMARY KEY,
		projectId INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
		number INTEGER NOT NULL,
		title TEXT NOT NULL,
		body TEXT NOT NULL DEFAULT '',
		url TEXT NOT NULL,
		author TEXT NOT NULL COLLATE NOCASE,
		state TEXT NOT NULL,
		reviewState TEXT NOT NULL DEFAULT 'none',
		linkedIssue INTEGER,
		points INTEGER NOT NULL DEFAULT 0,
		mergedAt TEXT,
		createdAt TEXT NOT NULL,
		updatedAt TEXT NOT NULL,
		UNIQUE (projectId, number)
	);
	CREATE INDEX prs_author ON pull_requests (author);
	CREATE TABLE form_drafts (
		userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		form TEXT NOT NULL,
		answers TEXT NOT NULL DEFAULT '{}',
		updatedAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ')),
		PRIMARY KEY (userId, form)
	);
	CREATE TABLE form_submissions (
		id INTEGER PRIMARY KEY,
		userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		form TEXT NOT NULL,
		answers TEXT NOT NULL,
		createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ'))
	);
	CREATE INDEX submissions_user ON form_submissions (userId, form);
	CREATE TABLE sync_state (
		key TEXT PRIMARY KEY,
		etag TEXT,
		syncedAt TEXT,
		error TEXT
	);`,
	"ALTER TABLE users ADD COLUMN canComment INTEGER NOT NULL DEFAULT 0;",
	"ALTER TABLE projects ADD COLUMN areas TEXT NOT NULL DEFAULT '';",
	"ALTER TABLE pull_requests ADD COLUMN linkedManual INTEGER NOT NULL DEFAULT 0;",
	`CREATE TABLE point_adjustments (
		id INTEGER PRIMARY KEY,
		login TEXT NOT NULL,
		points INTEGER NOT NULL,
		reason TEXT NOT NULL,
		actor TEXT NOT NULL,
		createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ'))
	);`,
	"ALTER TABLE users ADD COLUMN blocked INTEGER NOT NULL DEFAULT 0; ALTER TABLE users ADD COLUMN blockedReason TEXT NOT NULL DEFAULT '';",
	`CREATE TABLE nudges (
		userId INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
		form TEXT NOT NULL,
		sentAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ')),
		PRIMARY KEY (userId, form)
	);`,
	"CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);",
	`ALTER TABLE users ADD COLUMN discordId TEXT;
	CREATE UNIQUE INDEX users_discord ON users (discordId);
	CREATE TABLE discord_objects (kind TEXT NOT NULL, key TEXT NOT NULL, discordId TEXT NOT NULL, PRIMARY KEY (kind, key));`,
	`CREATE TABLE mail_log (
		id INTEGER PRIMARY KEY,
		actor TEXT NOT NULL,
		audience TEXT NOT NULL,
		subject TEXT NOT NULL,
		recipients INTEGER NOT NULL,
		sent INTEGER NOT NULL DEFAULT 0,
		failed INTEGER NOT NULL DEFAULT 0,
		skipped INTEGER NOT NULL DEFAULT 0,
		createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ'))
	);
	CREATE TABLE mail_recipients (
		logId INTEGER NOT NULL REFERENCES mail_log(id) ON DELETE CASCADE,
		email TEXT NOT NULL COLLATE NOCASE,
		status TEXT NOT NULL DEFAULT 'sending',
		PRIMARY KEY (logId, email)
	);
	CREATE INDEX mail_recipients_email ON mail_recipients (email);`,
	"ALTER TABLE mail_log ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;",
	"ALTER TABLE issues ADD COLUMN curated INTEGER NOT NULL DEFAULT 0;",
	"ALTER TABLE claims ADD COLUMN ghAssigned INTEGER NOT NULL DEFAULT 0; ALTER TABLE claims ADD COLUMN ghTriedAt TEXT;",
	`CREATE TABLE mentor_requests (
		id INTEGER PRIMARY KEY,
		projectId INTEGER NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
		login TEXT NOT NULL COLLATE NOCASE,
		status TEXT NOT NULL DEFAULT 'pending',
		decidedBy TEXT,
		createdAt TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ')),
		decidedAt TEXT
	);
	CREATE INDEX mentor_requests_project ON mentor_requests (projectId, status);`,
	"ALTER TABLE claims ADD COLUMN warnedAt TEXT;",
	`ALTER TABLE issues ADD COLUMN githubAssignees TEXT NOT NULL DEFAULT '[]';`,
	`UPDATE issues SET updatedAt = '1970-01-01T00:00:00Z' WHERE curated = 0;
	DELETE FROM sync_state WHERE key LIKE '%:issues';`,
	`UPDATE issues SET updatedAt = '2000-01-01T00:00:00Z' WHERE updatedAt < '2000';
	DELETE FROM sync_state WHERE key LIKE '%:issues';`
];
if (env.databasePath !== ":memory:") mkdirSync(dirname(env.databasePath), { recursive: true });
var db = new DatabaseSync(env.databasePath);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;");
var version = db.prepare("PRAGMA user_version").get().user_version;
if (process.env.WOC_SKIP_MIGRATIONS && version < migrations.length) throw new Error(`Database schema is at ${version}, need ${migrations.length}. Start the site first.`);
migrations.slice(version).forEach((sql, i) => {
	tx(() => {
		db.exec(sql);
		db.exec(`PRAGMA user_version = ${version + i + 1}`);
	});
});
var all = (sql, ...p) => db.prepare(sql).all(...p);
var get = (sql, ...p) => db.prepare(sql).get(...p);
var run = (sql, ...p) => db.prepare(sql).run(...p);
function tx(fn) {
	if (db.isTransaction) return fn();
	db.exec("BEGIN IMMEDIATE");
	try {
		const r = fn();
		db.exec("COMMIT");
		return r;
	} catch (e) {
		db.exec("ROLLBACK");
		throw e;
	}
}
export { tx as a, run as i, db as n, env as o, get as r, all as t };

//# sourceMappingURL=db.js.map