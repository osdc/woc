import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
const { run, get } = await import('./db.ts');
const { levelOf, recommend } = await import('./recommend.ts');

const user = (login: string) => {
	run('INSERT INTO users (githubId, login) VALUES (?, ?)', Math.floor(Math.random() * 1e9), login);
	return get<{ id: number }>('SELECT id FROM users WHERE login = ?', login)!.id;
};
const project = (repo: string, language: string, difficulty: string, areas: string, stack = '') => {
	run("INSERT INTO projects (owner, repo, language, stack, difficulty, areas, status) VALUES ('osdc', ?, ?, ?, ?, ?, 'approved')", repo, language, stack, difficulty, areas);
	const id = get<{ id: number }>('SELECT id FROM projects WHERE repo = ?', repo)!.id;
	for (const [n, d] of [[1, 'easy'], [2, 'medium'], [3, 'hard']] as const)
		run("INSERT INTO issues (projectId, number, title, url, state, difficulty, author, createdAt, updatedAt) VALUES (?, ?, 't', 'u', 'open', ?, 'm', '2026-12-01', '2026-12-01')", id, n, d);
	return id;
};
const apply = (id: number, a: object) => run("INSERT INTO form_submissions (userId, form, answers) VALUES (?, 'contributor', ?)", id, JSON.stringify(a));

test('level comes from git skill and past work, and level-up asks for one notch harder', () => {
	assert.deepEqual(levelOf({ git: 2, priorWork: true, levelUp: false }), { level: 'easy', target: 'easy' });
	assert.deepEqual(levelOf({ git: 4, priorWork: false, levelUp: false }), { level: 'easy', target: 'easy' });
	assert.deepEqual(levelOf({ git: 4, priorWork: true, levelUp: false }), { level: 'medium', target: 'medium' });
	assert.deepEqual(levelOf({ git: 3, priorWork: true, levelUp: true }), { level: 'medium', target: 'hard' });
	assert.deepEqual(levelOf({ git: 5, priorWork: false, levelUp: true }), { level: 'hard', target: 'hard' });
});

test('picks rank language and area matches at the right level, and nothing without an application', () => {
	project('rusty', 'Rust', 'medium', 'Systems and compilers,CLI tools', 'Rust, cargo');
	project('webby', 'TypeScript', 'easy', 'Frontend');
	project('pyth', 'Python', 'medium', 'Machine learning');
	const none = user('nobody');
	assert.equal(recommend(none), null);

	const me = user('rustacean');
	apply(me, { languages: ['Rust'], areas: ['Systems and compilers'], git: 4, priorWork: 'a CLI', goal: 'Ship things I can already do', projects: [] });
	const r = recommend(me)!;
	assert.equal(r.target, 'medium');
	assert.equal(r.projects[0].project.repo, 'rusty');
	assert.deepEqual(r.projects[0].reasons.slice(0, 3), ['You know Rust', 'You want Systems and compilers', 'Medium, your level']);
	assert.ok(r.issues.every((i) => i.difficulty === 'medium'));

	const climber = user('climber');
	apply(climber, { languages: ['TypeScript'], areas: ['Frontend'], git: 2, goal: 'Level up: give me harder work', projects: [] });
	const c = recommend(climber)!;
	assert.equal(c.target, 'medium');
	assert.equal(c.projects[0].project.repo, 'webby');
	assert.ok(c.projects[0].reasons.includes('Easy, a warm-up'));
});
