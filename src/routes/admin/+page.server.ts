import { fail } from '@sveltejs/kit';
import { usersWhere } from '#lib/server/auth.ts';
import { all, get, run, tx } from '#lib/server/db.ts';
import { emailOf, send } from '#lib/server/mail.ts';
import { linkMentorToProjects } from '#lib/server/forms.ts';
import { field, requireAdmin } from '#lib/server/guards.ts';
import { addProject, removeProject } from '#lib/server/projects.ts';
import { projects } from '#lib/server/queries.ts';
import { recoverReleasedClaimAs } from '#lib/server/claims.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	requireAdmin(event);
	const counts = all<{ k: string; n: number }>(
		`SELECT 'users' AS k, count(*) AS n FROM users
		UNION ALL SELECT 'contributors', count(DISTINCT userId) FROM form_submissions WHERE form = 'contributor'
		UNION ALL SELECT 'mentors_' || mentorStatus, count(*) FROM users WHERE mentorStatus != 'none' GROUP BY mentorStatus
		UNION ALL SELECT 'projects_' || status, count(*) FROM projects GROUP BY status
		UNION ALL SELECT 'issues_open', count(*) FROM issues WHERE state = 'open'
		UNION ALL SELECT 'claims_' || status, count(*) FROM claims GROUP BY status
		UNION ALL SELECT 'prs_' || state, count(*) FROM pull_requests GROUP BY state
		UNION ALL SELECT 'sync_errors', count(*) FROM sync_state WHERE error IS NOT NULL`
	);
	return {
		pendingMentors: usersWhere("u.mentorStatus = 'pending'"),
		pendingProjects: projects("p.status = 'proposed'"),
		liveProjects: projects("p.status = 'approved'"),
		releasedClaims: all<{ id: number; contributor: string; repo: string; number: number; title: string; state: string }>(
			`SELECT c.id, c.contributor, p.owner || '/' || p.repo AS repo, i.number, i.title, i.state
			FROM claims c JOIN issues i ON i.id = c.issueId JOIN projects p ON p.id = i.projectId AND p.status = 'approved'
			WHERE c.status = 'released' AND (i.state = 'closed' OR EXISTS (
				SELECT 1 FROM pull_requests pr
				WHERE pr.projectId = i.projectId AND pr.linkedIssue = i.number
					AND lower(pr.author) = lower(c.contributor) AND pr.state = 'merged'
			)) ORDER BY c.id DESC`
		),
		counts: Object.fromEntries(counts.map((r) => [r.k, r.n]))
	};
};

const notify = (userId: number, fn: (to: string | null, name: string) => void) => {
	const u = get<{ login: string; name: string | null }>('SELECT login, name FROM users WHERE id = ?', userId);
	if (u) fn(emailOf(userId), u.name?.split(' ')[0] || u.login);
};

const act = (fn: (id: number) => unknown): Actions[string] => async (event) => {
	requireAdmin(event);
	const id = Number((await field(event.request, 'id'))[0]);
	if (!Number.isInteger(id) || id <= 0) return fail(400, { message: 'Missing id.' });
	tx(() => fn(id));
	return { success: true };
};

export const actions: Actions = {
	approveMentor: act((id) => {
		run("UPDATE users SET mentorStatus = 'approved' WHERE id = ?", id);
		linkMentorToProjects(id);
		notify(id, (to, name) => send(to, 'mentorApproved', { name }));
	}),
	rejectMentor: act((id) => run("UPDATE users SET mentorStatus = 'rejected' WHERE id = ?", id)),
	approveProject: act((id) => {
		run("UPDATE projects SET status = 'approved' WHERE id = ?", id);
		run("UPDATE users SET mentorStatus = 'approved' WHERE id = (SELECT proposedBy FROM projects WHERE id = ?)", id);
		const p = get<{ owner: string; repo: string; proposedBy: number | null }>('SELECT owner, repo, proposedBy FROM projects WHERE id = ?', id);
		if (p?.proposedBy) notify(p.proposedBy, (to, name) => send(to, 'projectListed', { name, repo: `${p.owner}/${p.repo}`, path: `/projects/${p.owner}/${p.repo}` }));
	}),
	rejectProject: act(removeProject),
	recoverClaim: async (event) => {
		requireAdmin(event);
		const id = Number((await field(event.request, 'id'))[0]);
		if (!Number.isInteger(id) || id <= 0) return fail(400, { message: 'Missing id.' });
		const result = recoverReleasedClaimAs('admin', id);
		return result.ok ? { success: true } : fail(result.status, { message: result.message });
	},
	addProject: async (event) => {
		requireAdmin(event);
		const [slug, difficulty, tagline, stack] = await field(event.request, 'slug', 'difficulty', 'tagline', 'stack');
		const r = addProject(slug, difficulty, tagline, stack);
		return r.ok ? { success: true } : fail(400, { message: r.message });
	}
};
