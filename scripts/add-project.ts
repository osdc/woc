import { addProject } from '../src/lib/server/projects.ts';

const [slug, difficulty = 'medium', tagline = '', stack = ''] = process.argv.slice(2);
if (!slug) {
	console.error('usage: npm run add-project -- owner/repo [easy|medium|hard] [tagline] [stack]');
	process.exit(1);
}
const r = addProject(slug, difficulty, tagline, stack);
console.log(r.ok ? `approved ${r.owner}/${r.repo}` : r.message);
process.exit(r.ok ? 0 : 1);
