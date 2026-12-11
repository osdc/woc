import type { Result } from '../admin-contract.ts';
import type { FormDef } from './admin-tools.ts';
import { all, db, get, run, tx } from './db.ts';
import { type Block, deliver, emailOf, isEmail, type Mail, mailEnabled, render } from './mail.ts';

const CONTRIBUTOR = "EXISTS (SELECT 1 FROM form_submissions s WHERE s.userId = u.id AND s.form = 'contributor')";
const SPECIFIC = 'Specific people';
export const audiences: Record<string, string> = {
	'Approved mentors': "u.mentorStatus = 'approved'",
	'Pending mentors': "u.mentorStatus = 'pending'",
	'Mentors without a project': `u.mentorStatus = 'approved' AND NOT EXISTS (SELECT 1 FROM project_mentors m JOIN projects p ON p.id = m.projectId AND p.status != 'rejected' WHERE m.login = u.login)`,
	Contributors: CONTRIBUTOR,
	'Contributors with no claim': `${CONTRIBUTOR} AND NOT EXISTS (SELECT 1 FROM claims c WHERE c.contributor = u.login AND c.status IN ('pending', 'approved'))`,
	'Everyone who applied': 'EXISTS (SELECT 1 FROM form_submissions s WHERE s.userId = u.id)',
	[SPECIFIC]: ''
};

export function recipients(audience: string, people = ''): string[] | string {
	const where = audiences[audience];
	if (where == null) return 'Pick an audience.';
	if (where) return [...new Set(all<{ id: number }>(`SELECT u.id FROM users u WHERE u.blocked = 0 AND ${where} ORDER BY u.id`).map((u) => emailOf(u.id)?.toLowerCase()).filter((e) => !!e && isEmail(e)))] as string[];
	const out = new Set<string>(), unknown: string[] = [];
	for (const p of people.split(/[\s,]+/).filter(Boolean)) {
		const u = p.includes('@') && !p.startsWith('@') ? null : get<{ id: number }>('SELECT id FROM users WHERE login = ? COLLATE NOCASE', p.replace(/^@/, ''));
		const e = u ? emailOf(u.id) : isEmail(p) ? p : null;
		if (e) out.add(e.toLowerCase());
		else unknown.push(p);
	}
	return unknown.length ? `No email for: ${unknown.join(', ')}` : out.size ? [...out] : 'List GitHub logins or email addresses.';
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

async function mail(f: Record<string, string>, actor: string): Promise<Result> {
	if (!f.subject || !f.body?.trim()) return fail('Give a subject and a body.');
	if (!f.button !== !f.path) return fail('Give both a button label and a path, or neither.');
	if (f.path && !/^(\/|https:\/\/)/.test(f.path)) return fail('The button path starts with / or https://.');
	const to = recipients(f.audience ?? '', f.people);
	if (typeof to === 'string') return fail(to);
	const fresh = f.force === 'Yes' ? to : to.filter((e) => !already(f.subject, e));
	const skipped = to.length - fresh.length;
	const m = compose(f);
	const key = JSON.stringify(['audience', 'people', 'subject', 'heading', 'body', 'button', 'path', 'force'].map((k) => f[k] ?? ''));
	const off = mailEnabled ? '' : ' Mail is disabled on this server, so nothing will leave it.';
	if (f.mode !== 'Send') {
		previewed.set(actor, key);
		return {
			ok: true,
			message: [
				`Preview only, nothing sent. ${fresh.length} recipients${skipped ? `, ${skipped} skipped because they already got this subject` : ''}.${off}`,
				`To: ${fresh.slice(0, 5).join(', ')}${fresh.length > 5 ? `, and ${fresh.length - 5} more` : ''}`,
				`Subject: ${m.subject}`,
				render(m).text,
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
			const r = await deliver(e, m);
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
			{ name: 'audience', label: 'Audience', options: Object.keys(audiences) },
			{ name: 'people', label: 'Specific people', placeholder: 'GitHub logins or emails, comma separated' },
			{ name: 'subject', label: 'Subject', required: true },
			{ name: 'heading', label: 'Heading', placeholder: 'Defaults to the subject' },
			{ name: 'body', label: 'Body', long: true, placeholder: 'A blank line starts a paragraph. Lines starting with "- " become a list.' },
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
