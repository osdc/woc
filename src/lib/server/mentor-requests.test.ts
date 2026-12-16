import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.DATABASE_PATH = ':memory:';
process.env.MAIL_ENABLED = '0';
const { get, run } = await import('./db.ts');
const { inbox } = await import('./queries.ts');
const { queueAction } = await import('./admin-api.ts');
const { decideMentorRequest, mentorAsk, requestToMentor } = await import('./mentor-requests.ts');
import type { User } from '../types.ts';

const user = (id: number, login: string, mentorStatus: User['mentorStatus']) => {
	run('INSERT INTO users (id, githubId, login, mentorStatus) VALUES (?, ?, ?, ?)', id, id, login, mentorStatus);
	return { id, login, mentorStatus, roles: [] } as unknown as User;
};
const owner = user(1, 'owner', 'approved');
const helper = user(2, 'helper', 'approved');
const kid = user(3, 'kid', 'none');
const other = user(4, 'other', 'approved');
run("INSERT INTO projects (id, owner, repo, status) VALUES (1, 'o', 'r', 'approved'), (2, 'o', 'gone', 'rejected')");
run("INSERT INTO project_mentors (projectId, login) VALUES (1, 'owner')");
const mentors = () => get<{ n: number }>('SELECT count(*) AS n FROM project_mentors WHERE projectId = 1')!.n;

test('approved mentors request, the maintainer approves', () => {
	assert.equal(mentorAsk(kid, 1), null);
	assert.equal(requestToMentor(kid, 1).ok, false);
	assert.equal(requestToMentor(helper, 2).ok, false);
	assert.equal(requestToMentor(owner, 1).ok, false);
	assert.deepEqual(requestToMentor(helper, 1), { ok: true });
	assert.equal(mentorAsk(helper, 1), 'pending');
	assert.equal(requestToMentor(helper, 1).ok, false);
	const item = inbox([1]).find((m) => m.kind === 'mentor_request')!;
	assert.equal(item.from, 'helper');
	assert.equal(decideMentorRequest(other, item.id, true).ok, false);
	assert.deepEqual(decideMentorRequest(owner, item.id, true), { ok: true });
	assert.equal(mentors(), 2);
	assert.equal(mentorAsk(helper, 1), 'mentor');
	assert.equal(decideMentorRequest(owner, item.id, false).ok, false);
});

test('admins decide from the queue', async () => {
	assert.deepEqual(requestToMentor(other, 1), { ok: true });
	const id = inbox([1]).find((m) => m.kind === 'mentor_request')!.id;
	assert.deepEqual(await queueAction('mentorRequests', 'decline', id, {}, 'admin'), { ok: true });
	assert.equal(mentors(), 2);
	assert.equal(mentorAsk(other, 1), 'can');
});
