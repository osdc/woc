// src/lib/server/github.ts
var API = "https://api.github.com";
async function gh(path, token, init = {}) {
	const res = await fetch(path.startsWith("http") ? path : API + path, {
		method: init.method ?? "GET",
		headers: {
			accept: "application/vnd.github+json",
			"x-github-api-version": "2022-11-28",
			"user-agent": "osdc-woc",
			...token && { authorization: `Bearer ${token}` },
			...init.etag && { "if-none-match": init.etag },
			...init.body !== void 0 && { "content-type": "application/json" }
		},
		body: init.body === void 0 ? void 0 : JSON.stringify(init.body),
		signal: AbortSignal.timeout(2e4)
	});
	if (res.status === 304) return {
		status: 304,
		data: null,
		etag: init.etag ?? null,
		next: null
	};
	if (!res.ok) throw new Error(`GitHub ${res.status} ${path}: ${(await res.text()).slice(0, 200)}`);
	return {
		status: res.status,
		data: await res.json(),
		etag: res.headers.get("etag"),
		next: /<([^>]+)>;\s*rel="next"/.exec(res.headers.get("link") ?? "")?.[1] ?? null
	};
}
var comment = (owner, repo, number, body, token) => gh(`/repos/${owner}/${repo}/issues/${number}/comments`, token, {
	method: "POST",
	body: { body }
});
export { gh as n, comment as t };

//# sourceMappingURL=github.js.map