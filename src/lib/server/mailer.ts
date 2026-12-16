import type { Result } from '../admin-contract.ts';
import type { FormDef } from './admin-tools.ts';
import { all, db, get, run, tx } from './db.ts';
import { season } from '../season.ts';
import { type Block, deliver, emailOf, isEmail, type Mail, mailEnabled, render } from './mail.ts';
import { PLACEHOLDERS, templates } from './mail-templates.ts';
import { scoringClosesAt } from './rules.ts';

const CONTRIBUTOR = "EXISTS (SELECT 1 FROM form_submissions s WHERE s.userId = u.id AND s.form = 'contributor')";
const SPECIFIC = 'Specific people';
const DEFAULT = 'Template default';
const NO_TEMPLATE = 'None';
const LIVE_MENTOR = "EXISTS (SELECT 1 FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status = 'approved' WHERE m.login = u.login)";
export const audiences: Record<string, string> = {
	'Approved mentors': "u.mentorStatus = 'approved'",
	'Pending mentors': "u.mentorStatus = 'pending'",
	'Mentors without a project': `u.mentorStatus = 'approved' AND NOT EXISTS (SELECT 1 FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status != 'rejected' WHERE m.login = u.login)`,
	Contributors: CONTRIBUTOR,
	'Contributors with no claim': `${CONTRIBUTOR} AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.contributor = u.login AND c.status IN ('pending', 'approved'))`,
	'Mentors without GitHub access': `${LIVE_MENTOR} AND u.canComment = 0`,
	'Everyone who applied': 'EXISTS (SELECT 1 FROM form_submissions s WHERE s.userId = u.id)',
	[SPECIFIC]: ''
};

type User = { id: number; login: string; name: string | null };
type Person = { login: string; name: string };
const person = (u?: User): Person => ({ login: u?.login ?? '', name: u?.name?.trim().split(/\s+/)[0] || u?.login || 'there' });

function people(audience: string, list = ''): Map<string, Person> | string {
	const where = audiences[audience];
	if (where == null) return 'Pick an audience.';
	const out = new Map<string, Person>(), unknown: string[] = [];
	const add = (e: string | null | undefined, u?: User) => e && isEmail(e) && !out.has(e.toLowerCase()) && out.set(e.toLowerCase(), person(u));
	if (where) {
		for (const u of all<User>(`SELECT u.id, u.login, u.name FROM users u WHERE u.blocked = 0 AND ${where} ORDER BY u.id`)) add(emailOf(u.id), u);
		return out;
	}
	for (const p of list.split(/[\s,]+/).filter(Boolean)) {
		const u = p.includes('@') && !p.startsWith('@') ? undefined : get<User>('SELECT id, login, name FROM users WHERE login = ? COLLATE NOCASE', p.replace(/^@/, ''));
		const e = u ? emailOf(u.id) : isEmail(p) ? p : null;
		if (e) add(e, u);
		else unknown.push(p);
	}
	return unknown.length ? `No email for: ${unknown.join(', ')}` : out.size ? out : 'List GitHub logins or email addresses.';
}

export function recipients(audience: string, list = ''): string[] | string {
	const r = people(audience, list);
	return typeof r === 'string' ? r : [...r.keys()];
}

const istDay = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' });
export function globals(now = new Date()): Record<string, string> {
	const live = get<{ n: number }>("SELECT count(*) AS n FROM projects WHERE status = 'approved'")!.n;
	const left = Math.max(0, Math.ceil((Date.parse(season.codingEnds) - now.getTime()) / 86400000));
	return { projects: String(live), today: istDay(now.toISOString()), ends: istDay(season.codingEnds), grace: istDay(scoringClosesAt(season)), days_left: String(left) };
}

const fill = (s: string, v: Record<string, string>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in v ? JSON.stringify(v[k]).slice(1, -1) : m));
const personal = (m: Mail, p: Person): Mail => JSON.parse(fill(JSON.stringify(m), p));

function withTemplate(f: Record<string, string>): Record<string, string> {
	const t = templates[f.template ?? ''];
	const given = Object.fromEntries(Object.entries(f).filter(([k, v]) => v && !(k === 'audience' && v === DEFAULT)));
	return t ? { ...t, ...given } : given;
}

export function compose(f: Record<string, string>): Mail {
	const blocks: Block[] = [];
	for (const para of (f.body ?? '').split(/\n\s*\n/)) {
		let prev: Block | null = null;
		for (const l of para.split('\n').map((s) => s.trim()).filter(Boolean)) {
			const item = l.startsWith('- ') ? l.slice(2) : null;
			if (item != null && prev && typeof prev === 'object' && 'list' in prev) prev.list.push(item);
			else if (item == null && typeof prev === 'string') blocks[blocks.length - 1] = prev = `${prev} ${l}`;
			else blocks.push((prev = item == null ? l : { list: [item] }));
		}
	}
	if (f.button && f.path) blocks.push({ button: [f.button, f.path] });
	return { subject: f.subject, title: f.heading || f.subject, blocks };
}

const already = (subject: string, email: string) =>
	!!get("SELECT 1 FROM mail_recipients r JOIN mail_log l ON l.id = r.logId WHERE l.subject = ? AND r.email = ? AND r.status != 'failed'", subject, email);
const previewed = new Map<string, string>();
const fail = (message: string): Result => ({ ok: false, message });
const counts = (id: number) => get<{ sent: number; failed: number; recipients: number; archived: number }>('SELECT sent, failed, recipients, archived FROM mail_log WHERE id = ?', id)!;

async function mail(input: Record<string, string>, actor: string): Promise<Result> {
	const f = withTemplate(input);
	if (!f.subject || !f.body?.trim()) return fail('Pick a template, or give a subject and a body.');
	if (!f.button !== !f.path) return fail('Give both a button label and a path, or neither.');
	if (f.path && !/^(\/|https:\/\/)/.test(f.path)) return fail('The button path starts with / or https://.');
	const who = people(f.audience ?? '', f.people);
	if (typeof who === 'string') return fail(who);
	const m = JSON.parse(fill(JSON.stringify(compose(f)), globals())) as Mail;
	const odd = [...new Set(JSON.stringify(m).match(/\{\w+\}/g) ?? [])].filter((p) => !['{name}', '{login}'].includes(p));
	if (odd.length) return fail(`Unknown placeholder ${odd.join(', ')}. Use ${PLACEHOLDERS.map((p) => `{${p}}`).join(', ')}.`);
	if (/\{\w+\}/.test(m.subject)) return fail('The subject can only use the shared placeholders, not {name} or {login}.');
	const to = [...who.keys()];
	const fresh = f.force === 'Yes' ? to : to.filter((e) => !already(m.subject, e));
	const skipped = to.length - fresh.length;
	const key = JSON.stringify(['template', 'audience', 'people', 'subject', 'heading', 'body', 'button', 'path', 'force'].map((k) => input[k] ?? ''));
	const off = mailEnabled ? '' : ' Mail is disabled on this server, so nothing will leave it.';
	if (f.mode !== 'Send') {
		previewed.set(actor, key);
		return {
			ok: true,
			message: [
				`Preview only, nothing sent. ${fresh.length} recipients${skipped ? `, ${skipped} skipped because they already got this subject` : ''}.${off}`,
				`To: ${fresh.slice(0, 5).join(', ')}${fresh.length > 5 ? `, and ${fresh.length - 5} more` : ''}`,
				`Subject: ${m.subject}`,
				render(fresh.length ? personal(m, who.get(fresh[0])!) : m).text,
				'To send it, set Mode to Send and submit again without changing anything else.'
			].join('\n\n')
		};
	}
	if (previewed.get(actor) !== key) return fail('Preview this exact mail first, then send it unchanged.');
	if (!fresh.length) return fail('Nobody left to send to. Everyone already got this subject.');
	previewed.delete(actor);
	const audience = f.audience === SPECIFIC ? `${SPECIFIC}: ${f.people}`.slice(0, 300) : f.audience;
	const id = tx(() => {
		const id = Number(run('INSERT INTO mail_log (actor, audience, subject, recipients, skipped) VALUES (?, ?, ?, ?, ?)', actor, audience, m.subject, fresh.length, skipped).lastInsertRowid);
		const ins = db.prepare('INSERT INTO mail_recipients (logId, email) VALUES (?, ?)');
		for (const e of fresh) ins.run(id, e);
		return id;
	});
	const done = Promise.all(
		fresh.map(async (e) => {
			const r = await deliver(e, personal(m, who.get(e)!));
			const status = r.sent ? 'sent' : 'failed';
			run('UPDATE mail_recipients SET status = ? WHERE logId = ? AND email = ?', status, id, e);
			run(`UPDATE mail_log SET ${status} = ${status} + 1, archived = archived + ? WHERE id = ?`, r.archived ? 1 : 0, id);
		})
	);
	const finished = await Promise.race([done.then(() => true), new Promise<boolean>((r) => setTimeout(r, 20000, false).unref())]);
	const c = counts(id);
	return {
		ok: true,
		message: `Sent ${c.sent}, failed ${c.failed} of ${c.recipients}${skipped ? `, skipped ${skipped} who already got it` : ''}.${mailEnabled ? ` Saved ${c.archived} to Sent.` : ''}${finished ? '' : ' Still sending: watch the Mail log table.'}${off}`
	};
}

export const mailForm: FormDef = {
	form: {
		title: 'Send mail',
		submit: 'Go',
		fields: [
			{ name: 'mode', label: 'Mode', options: ['Preview', 'Send'] },
			{ name: 'template', label: 'Template', options: [NO_TEMPLATE, ...Object.keys(templates)] },
			{ name: 'audience', label: 'Audience', options: [DEFAULT, ...Object.keys(audiences)] },
			{ name: 'people', label: 'Specific people', placeholder: 'GitHub logins or emails, comma separated' },
			{ name: 'subject', label: 'Subject', placeholder: 'Leave empty to use the template' },
			{ name: 'heading', label: 'Heading', placeholder: 'Defaults to the subject' },
			{ name: 'body', label: 'Body', long: true, placeholder: `Leave empty to use the template. A blank line starts a paragraph, "- " starts a list item. Placeholders: ${PLACEHOLDERS.map((p) => `{${p}}`).join(' ')}` },
			{ name: 'button', label: 'Button label', placeholder: 'Optional' },
			{ name: 'path', label: 'Button path', placeholder: 'Optional, e.g. /projects' },
			{ name: 'force', label: 'Resend to people who already got this subject', options: ['No', 'Yes'] }
		]
	},
	run: mail
};

export const MAIL_LOG = `SELECT l.createdAt, l.actor, l.audience, l.subject, l.recipients, l.sent, l.failed, l.skipped, l.archived,
	(SELECT group_concat(email, ', ') FROM mail_recipients r WHERE r.logId = l.id AND r.status = 'failed') AS failedTo
	FROM mail_log l ORDER BY l.id DESC`;
