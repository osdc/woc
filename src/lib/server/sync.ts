import { adoptGithubAssignees, retryAssignments } from './claims.ts';
import { season } from '../season.ts';
import { all, get, run, tx } from './db.ts';
import { env } from './env.ts';
import { gh } from './github.ts';
import { rescore } from './queries.ts';
import { difficultyFromLabels, linkedIssueNumber } from './rules.ts';

interface GhIssue {
	number: number;
	title: string;
	body: string | null;
	html_url: string;
	state: 'open' | 'closed';
	labels: { name: string }[];
	assignees?: { login: string }[];
	user: { login: string };
	created_at: string;
	updated_at: string;
	pull_request?: unknown;
}

interface GhPull extends Omit<GhIssue, 'labels' | 'pull_request'> {
	merged_at: string | null;
}

interface Proj {
	id: number;
	owner: string;
	repo: string;
}

const MAX_PAGES = 10;

async function fetchPages<T>(key: string, url: string, stop?: (item: T) => boolean): Promise<T[] | null> {
	const etag = get<{ etag: string | null }>('SELECT etag FROM sync_state WHERE key = ?', key)?.etag;
	let res = await gh<T | T[]>(url, env.syncToken, { etag });
	if (res.status === 304) return null;
	const firstEtag = res.etag;
	const items = ([] as T[]).concat(res.data!);
	for (let page = 1; res.next && page < MAX_PAGES && !(stop && stop(items[items.length - 1])); page++) {
		res = await gh<T[]>(res.next, env.syncToken);
		items.push(...(res.data as T[]));
	}
	run(
		`INSERT INTO sync_state (key, etag, syncedAt, error) VALUES (?, ?, strftime('%Y-%m-%dT%H:%M:%fZ'), NULL)
		ON CONFLICT (key) DO UPDATE SET etag = excluded.etag, syncedAt = excluded.syncedAt, error = NULL`,
		key,
		firstEtag
	);
	return items;
}

const latest = (table: string, projectId: number, extra = '') =>
	get<{ t: string | null }>(`SELECT max(updatedAt) AS t FROM ${table} WHERE projectId = ? ${extra}`, projectId)!.t;

async function syncRepo(p: Proj) {
	const base = `/repos/${p.owner}/${p.repo}`;
	const [repo] = (await fetchPages<{ stargazers_count: number; description: string | null; language: string | null }>(`${p.id}:repo`, base)) ?? [];
	if (repo)
		run(
			`UPDATE projects SET stars = ?, description = coalesce(?, description), language = CASE WHEN language = '' THEN coalesce(?, '') ELSE language END,
			tagline = CASE WHEN tagline = '' THEN coalesce(?, '') ELSE tagline END WHERE id = ?`,
			repo.stargazers_count,
			repo.description,
			repo.language,
			repo.description,
			p.id
		);

	// Curated starter issues are placeholders until GitHub returns their details.
	// They must not make the first sync start after "now", or other existing
	// open issues in the repository would be skipped.
	const since = latest('issues', p.id, 'AND curated = 0');
	const hasCurated = !!get('SELECT 1 FROM issues WHERE projectId = ? AND curated = 1', p.id);
	const issues = await fetchPages<GhIssue>(
		`${p.id}:issues`,
		`${base}/issues?per_page=100&sort=updated&direction=asc&${since ? `state=all&since=${since}` : `state=${hasCurated ? 'all' : 'open'}`}`
	);
	if (issues)
		tx(() => {
			for (const i of issues.filter((i) => !i.pull_request)) {
				const labels = i.labels.map((l) => l.name);
				run(
					`INSERT INTO issues (projectId, number, title, body, url, state, difficulty, labels, author, createdAt, updatedAt, githubAssignees)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
					ON CONFLICT (projectId, number) DO UPDATE SET title = excluded.title, body = excluded.body, state = excluded.state,
					difficulty = excluded.difficulty, labels = excluded.labels, updatedAt = excluded.updatedAt,
					githubAssignees = excluded.githubAssignees`,
					p.id,
					i.number,
					i.title,
					(i.body ?? '').slice(0, 20000),
					i.html_url,
					i.state,
					difficultyFromLabels(labels),
					JSON.stringify(labels),
					i.user.login,
					i.created_at,
					i.updated_at,
					JSON.stringify((i.assignees ?? []).map((a) => a.login))
				);
			}
		});
	// Issue difficulty comes from GitHub labels. Recalculate stored PR points as
	// soon as those labels change, even when the pull request endpoint is cached.
	rescore(p.id);
	adoptGithubAssignees(p.id);

	const cutoff = latest('pull_requests', p.id) ?? new Date(Date.parse(season.applyOpens) - 30 * 86400000).toISOString();
	const pulls = await fetchPages<GhPull>(
		`${p.id}:pulls`,
		`${base}/pulls?state=all&per_page=100&sort=updated&direction=desc`,
		(pr) => pr.updated_at < cutoff
	);
	const fresh = (pulls ?? []).filter((pr) => pr.updated_at >= cutoff);
	const reviews = new Map<number, string>();
	for (const pr of fresh.filter((pr) => pr.state === 'open'))
		reviews.set(pr.number, await reviewState(`${base}/pulls/${pr.number}/reviews?per_page=100`).catch(() => 'none'));
	tx(() => {
		for (const pr of fresh)
			run(
				`INSERT INTO pull_requests (projectId, number, title, body, url, author, state, reviewState, linkedIssue, mergedAt, createdAt, updatedAt)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				ON CONFLICT (projectId, number) DO UPDATE SET title = excluded.title, body = excluded.body, state = excluded.state,
				reviewState = excluded.reviewState, linkedIssue = CASE WHEN linkedManual = 1 THEN linkedIssue ELSE excluded.linkedIssue END, mergedAt = excluded.mergedAt, updatedAt = excluded.updatedAt`,
				p.id,
				pr.number,
				pr.title,
				(pr.body ?? '').slice(0, 20000),
				pr.html_url,
				pr.user.login,
				pr.merged_at ? 'merged' : pr.state,
				reviews.get(pr.number) ?? 'none',
				linkedIssueNumber(pr.body, pr.title),
				pr.merged_at,
				pr.created_at,
				pr.updated_at
			);
		rescore(p.id);
	});
}

async function reviewState(url: string) {
	const res = await gh<{ user: { login: string } | null; state: string }[]>(url, env.syncToken);
	const last = new Map<string, string>();
	for (const r of res.data ?? []) if (r.user && r.state !== 'COMMENTED') last.set(r.user.login, r.state);
	const states = [...last.values()];
	return states.includes('CHANGES_REQUESTED') ? 'changes_requested' : states.includes('APPROVED') ? 'approved' : 'none';
}

export async function syncAll() {
	for (const p of all<Proj>("SELECT id, owner, repo FROM projects WHERE status = 'approved'")) {
		try {
			await syncRepo(p);
		} catch (e) {
			const msg = (e as Error).message;
			console.error(`[sync] ${p.owner}/${p.repo}: ${msg}`);
			run(
				'INSERT INTO sync_state (key, error) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET error = excluded.error',
				`${p.id}:error`,
				msg
			);
		}
	}
}

const g = globalThis as typeof globalThis & { __wocSync?: boolean };

export function startSync() {
	if (g.__wocSync) return;
	g.__wocSync = true;
	if (!env.syncToken) return console.warn('[sync] GITHUB_SYNC_TOKEN not set, GitHub sync disabled');
	const tick = async () => {
		try {
			await syncAll();
			await retryAssignments();
		} catch (e) {
			console.error('[sync]', e);
		}
		setTimeout(tick, env.syncInterval).unref();
	};
	setTimeout(tick, 1000).unref();
}
