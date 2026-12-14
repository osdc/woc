import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
process.env.MAIL_ENABLED = '0';
const { get, run } = await import('./db.ts');
const { submitForm } = await import('./forms.ts');
const { issues } = await import('./queries.ts');
import type { User } from '../types.ts';

run("INSERT INTO users (id, githubId, login) VALUES (1, 1, 'mentor1')");
run("INSERT INTO projects (owner, repo, status) VALUES ('osdc', 'old', 'rejected'), ('osdc', 'live', 'approved')");
const user = { id: 1, login: 'mentor1', name: 'Mentor One' } as User;
const answers = (repo: string) => ({
	repoUrl: `https://github.com/osdc/${repo}`,
	tagline: 't',
	pitch: 'p',
	language: 'C',
	stack: 's',
	areas: ['Backend'],
	difficulty: 'easy',
	setup: 's',
	starterIssues: 'i',
	email: 'm@x.org',
	license: 'Yes'
});
const status = (repo: string) => get<{ status: string; proposedBy: number }>('SELECT status, proposedBy FROM projects WHERE repo = ?', repo);

test('one mentor can propose several projects', () => {
	assert.deepEqual(submitForm(user, 'project', answers('one')), { ok: true });
	assert.deepEqual(submitForm(user, 'project', answers('two')), { ok: true });
	assert.equal(get<{ n: number }>("SELECT count(*) AS n FROM project_mentors WHERE login = 'mentor1'")!.n, 2);
});

test('starter issues are listed before issues synced from GitHub', () => {
	assert.deepEqual(
		submitForm(user, 'project', {
			...answers('curated'),
			starterIssues: 'https://github.com/osdc/curated/issues/8\nhttps://github.com/osdc/curated/issues/3\nhttps://github.com/other/repo/issues/99'
		}),
		{ ok: true }
	);
	const project = get<{ id: number }>("SELECT id FROM projects WHERE repo = 'curated'")!;
	run(
		`INSERT INTO issues (projectId, number, title, url, state, difficulty, labels, author, createdAt, updatedAt)
		VALUES (?, 12, 'Synced issue', 'https://github.com/osdc/curated/issues/12', 'open', NULL, '[]', 'github', '2026-12-01', '2026-12-01')`,
		project.id
	);
	const listed = issues('projectId = ?', project.id);
	assert.deepEqual(listed.map((issue) => issue.number), [8, 3, 12]);
	assert.equal(listed[0].difficulty, null);
	assert.equal(get<{ curated: number }>('SELECT curated FROM issues WHERE projectId = ? AND number = 8', project.id)!.curated, 1);
});

test('a rejected repo can be proposed again, a listed one cannot', () => {
	assert.deepEqual(submitForm(user, 'project', answers('old')), { ok: true });
	assert.deepEqual({ ...status('old') }, { status: 'proposed', proposedBy: 1 });
	assert.ok('errors' in submitForm(user, 'project', answers('live')));
	assert.ok('errors' in submitForm(user, 'project', answers('one')));
});
