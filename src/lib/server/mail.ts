import { ImapFlow } from 'imapflow';
import nodemailer, { type Transporter } from 'nodemailer';
import MailComposer from 'nodemailer/lib/mail-composer';
import { season } from '../season.ts';
import { get } from './db.ts';
import { env } from './env.ts';
import { rulesNow } from './settings.ts';

const e = process.env;
const enabled = e.MAIL_ENABLED === '1' && !!e.SMTP_PASSWORD;
const user = e.SMTP_USER ?? 'info@osdc.dev';
const from = e.SMTP_FROM ?? `OSDC Winter of Code <${user}>`;
type Imap = Pick<ImapFlow, 'connect' | 'list' | 'append' | 'logout' | 'close'>;
export const io: { transport: Pick<Transporter, 'sendMail'> | null; imap: () => Imap } = {
	transport: enabled
		? nodemailer.createTransport({
				host: e.SMTP_HOST ?? 'smtp.purelymail.com',
				port: Number(e.SMTP_PORT ?? 465),
				secure: Number(e.SMTP_PORT ?? 465) === 465,
				auth: { user, pass: e.SMTP_PASSWORD },
				pool: true,
				maxConnections: 2
			})
		: null,
	imap: () => new ImapFlow({ host: e.IMAP_HOST ?? 'imap.purelymail.com', port: 993, secure: true, auth: { user, pass: e.SMTP_PASSWORD ?? '' }, logger: false })
};

const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export type Block = string | { button: [label: string, path: string] } | { list: string[] };
export interface Mail {
	subject: string;
	title: string;
	blocks: Block[];
}

export const templates = {
	contributorWelcome: (v: { name: string }, r = rulesNow()): Mail => ({
		subject: 'Welcome to OSDC Winter of Code',
		title: `Welcome aboard, ${v.name}`,
		blocks: [
			'Your contributor application is in. Here is how the season works:',
			{
				list: [
					`Pick a project and claim an issue. You can hold ${r.maxClaims} claims at a time.`,
					'A mentor approves your claim, and it shows up on the GitHub issue.',
					'Open a pull request that says "Fixes #<issue number>".',
					`When it is merged you score points: easy ${r.points.easy}, medium ${r.points.medium}, hard ${r.points.hard}.`
				]
			},
			`Coding runs from ${day(season.codingStarts)} to ${day(season.codingEnds)}.`,
			{ button: ['Browse projects', '/projects'] },
			'Stuck or unsure where to start? Reply to this mail and we will help.'
		]
	}),
	mentorReceived: (v: { name: string }): Mail => ({
		subject: 'We got your mentor application',
		title: `Thanks for offering to mentor, ${v.name}`,
		blocks: [
			'The OSDC core team reviews every mentor application. We will mail you as soon as yours is approved, usually within two days.',
			'Meanwhile, make sure your repository has a few issues labelled easy, medium or hard, and a short CONTRIBUTING guide.',
			{ button: ['See the projects', '/projects'] }
		]
	}),
	mentorApproved: (v: { name: string }): Mail => ({
		subject: 'You are a Winter of Code mentor',
		title: `You are in, ${v.name}`,
		blocks: [
			'Your mentor application is approved. Your inbox on the site collects new claims and pull requests on your projects.',
			{
				list: [
					'Approve or decline claims. Approving posts a comment on the GitHub issue from your account.',
					'Review pull requests within a couple of days, so contributors keep their momentum.',
					'Label issues easy, medium or hard. The label decides the points.'
				]
			},
			{ button: ['Open your inbox', '/mentor'] }
		]
	}),
	projectReceived: (v: { name: string; repo: string }): Mail => ({
		subject: `Project proposal received: ${v.repo}`,
		title: `Thanks for proposing ${v.repo}`,
		blocks: [
			`Hi ${v.name}, the OSDC core team will look at ${v.repo} and mail you once it is listed.`,
			'Projects with a clear README, setup steps and a few labelled starter issues get listed fastest.'
		]
	}),
	projectListed: (v: { name: string; repo: string; path: string }): Mail => ({
		subject: `${v.repo} is live on Winter of Code`,
		title: `${v.repo} is listed`,
		blocks: [
			`Hi ${v.name}, ${v.repo} now appears on the projects page, and contributors can claim its open issues.`,
			{ button: ['View the project', v.path] }
		]
	}),
	mentorRequested: (v: { name: string; login: string; repo: string }): Mail => ({
		subject: `@${v.login} wants to co-mentor ${v.repo}`,
		title: 'A mentor wants to join your project',
		blocks: [
			`Hi ${v.name}, @${v.login} is an approved Winter of Code mentor and asked to co-mentor ${v.repo}. If you approve, they can approve claims and review pull requests on it with you.`,
			{ button: ['Review the request', '/mentor'] },
			'If you do nothing, an organiser may decide instead.'
		]
	}),
	mentorRequestApproved: (v: { name: string; repo: string; by: string }): Mail => ({
		subject: `You now co-mentor ${v.repo}`,
		title: `You are a mentor on ${v.repo}`,
		blocks: [
			`Hi ${v.name}, @${v.by} approved your request. Claims and pull requests on ${v.repo} now show up in your mentor inbox.`,
			{ button: ['Open your inbox', '/mentor'] }
		]
	}),
	mentorRequestDeclined: (v: { name: string; repo: string; by: string }): Mail => ({
		subject: `Your request to mentor ${v.repo}`,
		title: 'Request not approved',
		blocks: [`Hi ${v.name}, @${v.by} did not approve your request to co-mentor ${v.repo}. You can still ask to mentor another project.`, { button: ['Browse projects', '/projects'] }]
	}),
	claimApproved: (v: { name: string; repo: string; number: number; mentor: string }): Mail => ({
		subject: `You are assigned: ${v.repo}#${v.number}`,
		title: `${v.repo}#${v.number} is yours`,
		blocks: [
			`Hi ${v.name}, @${v.mentor} approved your claim. If you have not commented on the issue yet, leave a short comment there so GitHub lets the mentor assign you. Then fork the repository, make your change, and open a pull request that says "Fixes #${v.number}".`,
			{ button: ['Open the issue', `https://github.com/${v.repo}/issues/${v.number}`] },
			'If you cannot finish it, release the claim from your dashboard so someone else can pick it up.'
		]
	}),
	mentorDigest: (v: { name: string; claims: number; prs: number }): Mail => ({
		subject: `Waiting on you: ${v.claims} claims, ${v.prs} pull requests`,
		title: `Your weekly digest, ${v.name}`,
		blocks: [
			'Contributors on your projects are waiting for you:',
			{ list: [`${v.claims} claims to approve or decline`, `${v.prs} pull requests to review`] },
			'A quick answer keeps them going, even if it is a no.',
			{ button: ['Open your inbox', '/mentor'] }
		]
	}),
	unfinishedApplication: (v: { name: string; form: string }): Mail => {
		const what = { contributor: 'contributor application', mentor: 'mentor application', project: 'project proposal' }[v.form] ?? 'application';
		return {
			subject: `Your ${what} is not submitted yet`,
			title: `Finish your ${what}, ${v.name}`,
			blocks: [
				`You started your ${what} for Winter of Code but did not submit it. Your answers are saved, so it takes a minute to finish.`,
				`Applications close on ${day(season.applyCloses)}.`,
				{ button: ['Finish it', `/apply/${v.form}`] }
			]
		};
	},
	idleClaim: (v: { name: string; repo: string; number: number; releaseOn: string }): Mail => ({
		subject: `Still working on ${v.repo}#${v.number}?`,
		title: `How is ${v.repo}#${v.number} going?`,
		blocks: [
			`Hi ${v.name}, your claim was approved a while ago and we have not seen a pull request from you on ${v.repo} yet.`,
			`To keep the issue, open a pull request (a draft is fine) that says "Fixes #${v.number}". If there is still none on ${v.releaseOn}, the claim is released so someone else can pick it up.`,
			'Stuck? Ask on the issue or in the project help channel, your mentor will help.',
			{ button: ['Open your dashboard', '/dashboard'] }
		]
	}),
	results: (v: { name: string; points: number; rank: number | null; mentor: boolean; path: string }): Mail => ({
		subject: 'Winter of Code results and your certificate',
		title: `Thank you, ${v.name}`,
		blocks: [
			v.points
				? `Winter of Code is over and the scores are final. You finished with ${v.points} points${v.rank ? `, rank #${v.rank}` : ''}.`
				: 'Winter of Code is over and the scores are final.',
			...(v.mentor ? ['Thank you for mentoring. Contributors could not have done it without your reviews.'] : []),
			'Your certificate is ready. Open it and use Print to save it as a PDF.',
			{ button: ['Open your certificate', v.path] },
			{ button: ['See the final leaderboard', '/leaderboard'] }
		]
	}),
	claimExpired: (v: { name: string; repo: string; number: number }): Mail => ({
		subject: `Released: ${v.repo}#${v.number}`,
		title: 'Your claim was released',
		blocks: [
			`Hi ${v.name}, ${v.repo}#${v.number} had no pull request for a week, so it is open for others again. You can claim it or another issue again from the projects page.`,
			{ button: ['Find an issue', '/projects'] }
		]
	})
};

export type TemplateName = keyof typeof templates;

const url = (p: string) => (p.startsWith('http') ? p : env.origin + p);

export function render(m: Mail) {
	const text = [
		m.title,
		'',
		...m.blocks.map((b) => (typeof b === 'string' ? b : 'button' in b ? `${b.button[0]}: ${url(b.button[1])}` : b.list.map((l, i) => `${i + 1}. ${l}`).join('\n'))),
		'',
		'OSDC core team',
		'info@osdc.dev · Code of conduct: https://woc.osdc.dev/conduct · https://osdc.dev'
	].join('\n\n');
	const body = m.blocks
		.map((b) =>
			typeof b === 'string'
				? `<p style="margin:0 0 14px">${esc(b)}</p>`
				: 'button' in b
					? `<p style="margin:20px 0"><a href="${esc(url(b.button[1]))}" style="display:inline-block;background:#f57900;color:#2e1500;text-decoration:none;font-weight:700;padding:10px 18px;border:1px solid #ce5c00;border-radius:3px">${esc(b.button[0])}</a></p>`
					: `<ol style="margin:0 0 14px;padding-left:20px">${b.list.map((l) => `<li style="margin:0 0 6px">${esc(l)}</li>`).join('')}</ol>`
		)
		.join('');
	const html = `<!doctype html><html><body style="margin:0;background:#eeeeec;padding:24px 12px;font:15px/1.55 Cantarell,'Segoe UI',Helvetica,Arial,sans-serif;color:#2e3436">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border:1px solid #babdb6;border-radius:4px">
<tr><td style="background:#d3d7cf;border-bottom:1px solid #babdb6;padding:9px 16px;font-size:13px;font-weight:700;color:#2e3436">OSDC Winter of Code</td></tr>
<tr><td style="padding:24px 24px 8px"><h1 style="margin:0 0 16px;font-size:22px;line-height:1.3">${esc(m.title)}</h1>${body}</td></tr>
<tr><td style="padding:14px 24px;border-top:1px solid #d3d7cf;font-size:13px;color:#555753">OSDC core team · <a href="mailto:info@osdc.dev" style="color:#ce5c00">info@osdc.dev</a> · <a href="https://woc.osdc.dev/conduct" style="color:#ce5c00">Code of conduct</a> · <a href="https://osdc.dev" style="color:#ce5c00">osdc.dev</a></td></tr>
</table></td></tr></table></body></html>`;
	return { subject: m.subject, text, html };
}

export const emailOf = (userId: number) =>
	get<{ email: string }>(
		"SELECT json_extract(answers, '$.email') AS email FROM form_submissions WHERE userId = ? AND json_extract(answers, '$.email') IS NOT NULL ORDER BY id DESC LIMIT 1",
		userId
	)?.email ?? null;

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
export const mailEnabled = !!io.transport;

let session: Promise<{ c: Imap; box: string }> | null = null;
let chain: Promise<unknown> = Promise.resolve();
let queued = 0;
let idle: ReturnType<typeof setTimeout> | undefined;
const drop = (how: 'logout' | 'close') => {
	const s = session;
	session = null;
	void s?.then((x) => x.c[how]()).catch(() => {});
};
const openSent = async () => {
	const c = io.imap();
	await c.connect();
	return { c, box: e.IMAP_SENT ?? (await c.list()).find((b) => b.specialUse === '\\Sent')?.path ?? 'Sent' };
};

const archive = (raw: Buffer): Promise<boolean> => {
	queued++;
	clearTimeout(idle);
	const p = chain.then(async () => {
		try {
			const s = await (session ??= openSent());
			await s.c.append(s.box, raw, ['\\Seen']);
			return true;
		} catch (err) {
			console.error(`[mail] could not save to Sent: ${(err as Error).message}`);
			drop('close');
			return false;
		} finally {
			if (--queued === 0) idle = setTimeout(() => queued || drop('logout'), 5000).unref();
		}
	});
	chain = p;
	return p;
};

export type Delivery = { sent: boolean; archived: boolean };
export async function deliver(to: string, m: Mail): Promise<Delivery> {
	if (!io.transport) return console.log(`[mail] disabled, would send "${m.subject}" to ${to}`), { sent: true, archived: false };
	let raw: Buffer;
	try {
		raw = await new MailComposer({ from, to, replyTo: 'info@osdc.dev', ...render(m) }).compile().build();
		await io.transport.sendMail({ raw, envelope: { from: user, to } });
	} catch (err) {
		console.error(`[mail] ${m.subject} to ${to}: ${(err as Error).message}`);
		return { sent: false, archived: false };
	}
	return { sent: true, archived: await archive(raw) };
}

export function send<T extends TemplateName>(to: string | null, name: T, vars: Parameters<(typeof templates)[T]>[0]) {
	if (to) void deliver(to, templates[name](vars as never));
}
