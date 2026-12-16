import { releaseClaim } from '#lib/server/claims.ts';
import { get } from '#lib/server/db.ts';
import { hasSubmitted } from '#lib/server/forms.ts';
import { field, requireUser, toAction } from '#lib/server/guards.ts';
import { activeClaimCount, avatarOf, claims, issueById, prNote, pulls, standing } from '#lib/server/queries.ts';
import { recommend } from '#lib/server/recommend.ts';
import { certificateOf, resultsOpen } from '#lib/server/results.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	const user = requireUser(event);
	const mine = claims('c.contributor = ?', user.login).map((c) => ({
		...c,
		completed:
			c.status === 'approved' &&
			!!get(
				`SELECT 1 FROM issues i
				WHERE i.id = ? AND (
					i.state = 'closed' OR EXISTS (
						SELECT 1 FROM pull_requests pr
						WHERE pr.projectId = i.projectId AND pr.linkedIssue = i.number
							AND pr.author = ? COLLATE NOCASE AND pr.points > 0
					)
				)`,
				c.issueId,
				user.login
			),
		issue: issueById(c.issueId)!,
		project: get<{ slug: string }>(
			"SELECT p.owner || '/' || p.repo AS slug FROM projects p JOIN issues i ON i.projectId = p.id WHERE i.id = ?",
			c.issueId
		)!.slug
	}));
	const mentor = mine.find((c) => c.status === 'approved' && c.mentor)?.mentor;
	return {
		mentor: mentor ? { login: mentor, avatarUrl: avatarOf(mentor) } : null,
		claims: mine,
		activeClaims: activeClaimCount(user.login),
		prs: pulls('author = ?', user.login).map((p) => ({ ...p, note: prNote(p) })),
		certificate: resultsOpen() && !!certificateOf(user.login),
		discordLinked: !!get('SELECT 1 FROM users WHERE id = ? AND discordId IS NOT NULL', user.id),
		...standing(user.login),
		applied: hasSubmitted(user.id, 'contributor'),
		picks: recommend(user.id)
	};
};

export const actions: Actions = {
	release: async (event) => {
		const user = requireUser(event);
		const [claimId] = await field(event.request, 'claimId');
		return toAction(releaseClaim(user, Number(claimId)));
	}
};
