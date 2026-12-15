const API = 'https://api.github.com';

export interface GhResponse<T> {
	status: number;
	data: T | null;
	etag: string | null;
	next: string | null;
}

export async function gh<T>(
	path: string,
	token: string,
	init: { method?: string; body?: unknown; etag?: string | null } = {}
): Promise<GhResponse<T>> {
	const res = await fetch(path.startsWith('http') ? path : API + path, {
		method: init.method ?? 'GET',
		headers: {
			accept: 'application/vnd.github+json',
			'x-github-api-version': '2022-11-28',
			'user-agent': 'osdc-woc',
			...(token && { authorization: `Bearer ${token}` }),
			...(init.etag && { 'if-none-match': init.etag }),
			...(init.body !== undefined && { 'content-type': 'application/json' })
		},
		body: init.body === undefined ? undefined : JSON.stringify(init.body),
		signal: AbortSignal.timeout(20000)
	});
	if (res.status === 304) return { status: 304, data: null, etag: init.etag ?? null, next: null };
	if (!res.ok) throw new Error(`GitHub ${res.status} ${path}: ${(await res.text()).slice(0, 200)}`);
	return {
		status: res.status,
		data: (await res.json()) as T,
		etag: res.headers.get('etag'),
		next: /<([^>]+)>;\s*rel="next"/.exec(res.headers.get('link') ?? '')?.[1] ?? null
	};
}

export const comment = (owner: string, repo: string, number: number, body: string, token: string) =>
	gh(`/repos/${owner}/${repo}/issues/${number}/comments`, token, { method: 'POST', body: { body } });

export async function hasIssueComment(owner: string, repo: string, number: number, bodies: string | string[], token: string) {
	const wanted = new Set(Array.isArray(bodies) ? bodies : [bodies]);
	let path: string | null = `/repos/${owner}/${repo}/issues/${number}/comments?per_page=100`;
	while (path) {
		const page: GhResponse<{ body: string | null }[]> = await gh<{ body: string | null }[]>(path, token);
		if ((page.data ?? []).some((c) => c.body !== null && wanted.has(c.body))) return true;
		path = page.next;
	}
	return false;
}

type Assignees = { assignees: { login: string }[] };

export const assignIssue = async (owner: string, repo: string, number: number, login: string, token: string) =>
	!!(await gh<Assignees>(`/repos/${owner}/${repo}/issues/${number}/assignees`, token, { method: 'POST', body: { assignees: [login] } })).data?.assignees.some(
		(a) => a.login.toLowerCase() === login.toLowerCase()
	);

export const unassignIssue = (owner: string, repo: string, number: number, login: string, token: string) =>
	gh(`/repos/${owner}/${repo}/issues/${number}/assignees`, token, { method: 'DELETE', body: { assignees: [login] } });
