import { mkdirSync, writeFileSync } from 'node:fs';
import { render, templates } from '../src/lib/server/mail.ts';

const out = process.argv[2] ?? 'mail-preview';
const sample = { name: 'Ana', repo: 'osdc/Resrap', number: 12, mentor: 'mentor-handle', claims: 3, prs: 2, form: 'contributor', path: '/projects/osdc/Resrap' };
mkdirSync(out, { recursive: true });
const index: string[] = [];
for (const [name, fn] of Object.entries(templates)) {
	const m = render(fn(sample as never));
	writeFileSync(`${out}/${name}.html`, m.html);
	writeFileSync(`${out}/${name}.txt`, `Subject: ${m.subject}\n\n${m.text}\n`);
	index.push(`${name}: ${m.subject}`);
}
console.log(index.join('\n'));
