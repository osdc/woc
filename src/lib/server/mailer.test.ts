import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
process.env.MAIL_ENABLED = '0';
const { formAction, table } = await import('./admin-api.ts');
const { run } = await import('./db.ts');
const { compose, recipients } = await import('./mailer.ts');
const { mailEnabled } = await import('./mail.ts');

const users = [
	['am', 'approved', 'contributor'],
	['pm', 'pending', 'mentor'],
	['lm', 'approved', 'mentor'],
	['c1', 'none', 'contributor'],
	['c2', 'none', 'contributor'],
	['bl', 'approved', 'contributor']
] as const;
users.forEach(([login, status, form], i) => {
	run('INSERT INTO users (githubId, login, mentorStatus, blocked) VALUES (?, ?, ?, ?)', i + 1, login, status, login === 'bl' ? 1 : 0);
	run("INSERT INTO form_submissions (userId, form, answers) VALUES (?, ?, json_object('email', ?))", i + 1, form, `${login}@x.org`);
});
run("INSERT INTO users (githubId, login) VALUES (99, 'noform')");
run("INSERT INTO projects (id, owner, repo, status) VALUES (1, 'osdc', 'demo', 'approved')");
run("INSERT INTO project_mentors (projectId, login) VALUES (1, 'lm')");
run("INSERT INTO issues (id, projectId, number, title, url, state, difficulty, author, createdAt, updatedAt) VALUES (1, 1, 1, 't', 'u', 'open', 'easy', 'o', '2026-12-01', '2026-12-01')");
run("INSERT INTO claims (issueId, contributor, status) VALUES (1, 'c1', 'approved'), (1, 'c2', 'released')");

const sorted = (r: string[] | string) => (typeof r === 'string' ? r : [...r].sort());

test('audiences pick the right people and skip blocked users', () => {
	assert.equal(mailEnabled, false);
	assert.deepEqual(sorted(recipients('Approved mentors')), ['am@x.org', 'lm@x.org']);
	assert.deepEqual(sorted(recipients('Pending mentors')), ['pm@x.org']);
	assert.deepEqual(sorted(recipients('Mentors without a project')), ['am@x.org']);
	assert.deepEqual(sorted(recipients('Contributors')), ['am@x.org', 'c1@x.org', 'c2@x.org']);
	assert.deepEqual(sorted(recipients('Contributors with no claim')), ['am@x.org', 'c2@x.org']);
	assert.deepEqual(sorted(recipients('Everyone who applied')), ['am@x.org', 'c1@x.org', 'c2@x.org', 'lm@x.org', 'pm@x.org']);
	assert.deepEqual(sorted(recipients('Specific people', '@PM, c1 , Guest@Else.org, pm')), ['c1@x.org', 'guest@else.org', 'pm@x.org']);
	assert.equal(recipients('Specific people', 'pm, noform, ghost'), 'No email for: noform, ghost');
	assert.equal(recipients('Nobody'), 'Pick an audience.');
});

test('the body turns into paragraphs, lists and a button', () => {
	const m = compose({ subject: 'S', body: 'Hi there,\nfolks.\n\nDo this:\n- one\n- two\n\nBye', button: 'Go', path: '/projects' });
	assert.deepEqual(m, { subject: 'S', title: 'S', blocks: ['Hi there, folks.', 'Do this:', { list: ['one', 'two'] }, 'Bye', { button: ['Go', '/projects'] }] });
});

test('sending needs a matching preview, is logged, and never mails the same subject twice unless forced', async () => {
	const f = { audience: 'Pending mentors', subject: 'Hello', body: 'Hi', mode: 'Send' };
	assert.equal((await formAction('mail', f, 'admin')).ok, false);
	const p = await formAction('mail', { ...f, mode: 'Preview' }, 'admin');
	assert.match(p.message!, /^Preview only, nothing sent\. 1 recipients/);
	assert.match(p.message!, /To: pm@x\.org/);
	assert.equal((await formAction('mail', { ...f, subject: 'Changed' }, 'admin')).ok, false);
	assert.equal((await formAction('mail', f, 'someone else')).ok, false);
	await formAction('mail', { ...f, mode: 'Preview' }, 'admin');
	assert.match((await formAction('mail', f, 'admin')).message!, /^Sent 1, failed 0 of 1\./);
	assert.equal((await formAction('mail', f, 'admin')).ok, false);

	await formAction('mail', { ...f, mode: 'Preview' }, 'admin');
	assert.match((await formAction('mail', f, 'admin')).message!, /Nobody left/);

	const all = { ...f, audience: 'Everyone who applied' };
	await formAction('mail', { ...all, mode: 'Preview' }, 'admin');
	assert.match((await formAction('mail', all, 'admin')).message!, /^Sent 4, failed 0 of 4, skipped 1 who already got it\./);

	const forced = { ...f, force: 'Yes' };
	await formAction('mail', { ...forced, mode: 'Preview' }, 'admin');
	assert.match((await formAction('mail', forced, 'admin')).message!, /^Sent 1, failed 0 of 1\./);

	const log = table('mailLog')!;
	assert.deepEqual(log.rows.map((r) => r.slice(1, 8)), [
		['admin', 'Pending mentors', 'Hello', 1, 1, 0, 0],
		['admin', 'Everyone who applied', 'Hello', 4, 4, 0, 1],
		['admin', 'Pending mentors', 'Hello', 1, 1, 0, 0]
	]);
});

test('templates fill the form, placeholders are filled per person, and unknown ones are refused', async () => {
	run("UPDATE users SET name = 'Lata Mehra' WHERE login = 'lm'");
	const t = { template: 'Mentors: give GitHub access', audience: 'Template default' };
	const p = await formAction('mail', { ...t, mode: 'Preview' }, 'admin');
	assert.match(p.message!, /^Preview only, nothing sent\. 1 recipients/);
	assert.match(p.message!, /To: lm@x\.org/);
	assert.match(p.message!, /Hi Lata,/);
	assert.match((await formAction('mail', { ...t, mode: 'Send' }, 'admin')).message!, /^Sent 1, failed 0 of 1\./);

	const own = { template: 'Final days', audience: 'Pending mentors', body: 'Hi {name}, {days_left} days, ends {ends}, grace {grace}.', mode: 'Preview' };
	assert.match((await formAction('mail', own, 'admin')).message!, /Hi pm, \d+ days, ends 1 January, grace 4 January\./);
	assert.match((await formAction('mail', { ...own, body: 'Hi {nmae}' }, 'admin')).message!, /Unknown placeholder \{nmae\}/);
	assert.match((await formAction('mail', { mode: 'Preview', template: 'None', audience: 'Template default', subject: 'S', body: 'B' }, 'admin')).message!, /Pick an audience/);
});
