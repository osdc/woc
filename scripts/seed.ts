if (process.env.NODE_ENV === 'production') throw new Error('seed is for local development only');
import { get, run, tx } from '../src/lib/server/db.ts';
import { rescore } from '../src/lib/server/queries.ts';
import { difficultyFromLabels, linkedIssueNumber } from '../src/lib/server/rules.ts';

type P = [owner: string, repo: string, language: string, stack: string, difficulty: string, stars: number, tagline: string, description: string, setup: string];

const projects: P[] = [
	['osdc', 'Resrap', 'Go', 'Go, EBNF grammars', 'medium', 42, 'A parser, in reverse: grammar in, valid code out', 'Resrap reads a grammar and generates syntactically valid snippets from it. It powers code-shaped typing practice and is a gentle way into parsing, ASTs and randomised generation.', 'go build ./... && go test ./...'],
	['osdc', 'resrap-rs', 'Rust', 'Rust, cargo, criterion', 'hard', 18, 'Resrap rewritten in Rust, built for speed', 'A Rust port of Resrap focused on throughput and a clean library API. Good for anyone who wants to learn ownership, iterators and benchmarking on a real codebase.', 'cargo build && cargo test'],
	['osdc', 'mommy', 'Elixir', 'Elixir, OTP', 'medium', 12, 'A friendly Elixir service for the OSDC community', 'A small OTP application. Learn supervisors, GenServers and pattern matching while shipping features people actually use.', 'mix deps.get && mix test'],
	['osdc', 'minerva', 'Python', 'Python', 'easy', 9, 'Club knowledge, organised and searchable', 'Minerva collects the notes, resources and answers the club keeps repeating. A good first project for documentation, search and small backend tasks.', 'See README.md for setup'],
	['osdc', 'forum', 'JavaScript', 'JavaScript, Node.js', 'medium', 21, 'Discussion forum for the OSDC community', 'Threads, replies and moderation for club discussions. Touches routing, auth, database queries and UI, so there is an issue for every level.', 'npm install && npm run dev'],
	['osdc', 'type', 'Go', 'Go, terminal UI', 'easy', 35, 'Typing practice in the terminal, with real code', 'A terminal typing test that serves code instead of prose, using Resrap for snippets. Small, fun and easy to run.', 'go run .'],
	['osdc', 'osdweb', 'TypeScript', 'TypeScript, Svelte', 'easy', 27, 'The osdc.dev website', 'The public face of the club: events, projects and people. Frontend-friendly issues with visible results.', 'npm install && npm run dev'],
	['osdc', 'links', 'JavaScript', 'JavaScript, static site', 'easy', 8, 'links.osdc.dev, every club link in one place', 'A tiny static site that lists every OSDC link. The best place for a very first pull request.', 'npm install && npm run dev'],
	['life2harsh', 'ytuff', 'Rust', 'Rust, TUI', 'medium', 14, 'A terminal client for YouTube', 'Search and play from the terminal. Learn async Rust, HTTP and terminal rendering.', 'cargo run'],
	['life2harsh', 'stonepen', 'Rust', 'Rust, WebAssembly, wasm-bindgen', 'hard', 11, 'A drawing canvas in Rust compiled to WebAssembly', 'Pen and shape tools that run in the browser through WASM. For people curious about graphics, wasm-bindgen and the JS boundary.', 'wasm-pack build --target web'],
	['life2harsh', 'mess-schedular', 'JavaScript', 'JavaScript, HTML, CSS', 'easy', 6, 'The hostel mess menu, always one tap away', 'Shows the current and next meal from the mess schedule. Small codebase, quick wins, real users on campus.', 'npm install && npm start']
];

const areas: Record<string, string> = {
	Resrap: 'Systems and compilers,CLI tools',
	'resrap-rs': 'Systems and compilers',
	mommy: 'Backend,Machine learning',
	minerva: 'Documentation',
	forum: 'Frontend,Backend',
	type: 'Frontend,Backend',
	osdweb: 'Frontend,Design and UX',
	links: 'Frontend',
	ytuff: 'CLI tools',
	stonepen: 'WebAssembly,Systems and compilers',
	'mess-schedular': 'Frontend'
};

const users: [id: number, login: string, name: string, mentorStatus: string][] = [
	[-1, 'demo-admin', 'Demo Admin', 'approved'],
	[-2, 'demo-mentor', 'Demo Mentor', 'approved'],
	[-3, 'demo-mentor-2', 'Second Demo Mentor', 'approved'],
	[-4, 'demo-pending-mentor', 'Pending Demo Mentor', 'pending'],
	[-10, 'demo-ana', 'Ana Demo', 'none'],
	[-11, 'demo-ravi', 'Ravi Demo', 'none'],
	[-12, 'demo-kiran', 'Kiran Demo', 'none'],
	[-13, 'demo-meera', 'Meera Demo', 'none'],
	[-14, 'demo-neo', 'Neo Demo', 'none']
];

const issueTemplates: [title: string, labels: string[]][] = [
	['Add a --version flag', ['good first issue']],
	['Document local setup on Windows', ['documentation', 'easy']],
	['Write tests for the config loader', ['medium']],
	['Cache responses to avoid repeated work', ['difficulty: hard']],
	['Improve error messages for invalid input', ['enhancement']]
];

const at = (day: number, hour = 10) => new Date(Date.UTC(2026, 11, day, hour)).toISOString().replace('.000', '');

const contributorAnswers = (projects: string[]) => ({
	fullName: 'Demo Person',
	email: 'demo@example.com',
	year: '2nd year',
	branch: 'CSE',
	languages: ['Python', 'JavaScript'],
	areas: ['Frontend', 'Backend'],
	git: 3,
	goal: 'Level up: give me harder work',
	priorWork: 'A college club site in JavaScript.',
	learn: 'Ship a real feature end to end and get it reviewed.',
	hours: '5 to 10',
	projects
});

tx(() => {
	for (const [githubId, login, name, status] of users)
		run(
			`INSERT INTO users (githubId, login, name, avatarUrl, mentorStatus) VALUES (?, ?, ?, ?, ?)
			ON CONFLICT (githubId) DO UPDATE SET mentorStatus = excluded.mentorStatus`,
			githubId,
			login,
			name,
			`https://api.dicebear.com/9.x/identicon/svg?seed=${login}`,
			status
		);
	const uid = (login: string) => get<{ id: number }>('SELECT id FROM users WHERE login = ?', login)!.id;
	const submit = (login: string, form: string, answers: object) => {
		if (!get('SELECT 1 FROM form_submissions WHERE userId = ? AND form = ?', uid(login), form))
			run('INSERT INTO form_submissions (userId, form, answers) VALUES (?, ?, ?)', uid(login), form, JSON.stringify(answers));
	};
	for (const login of ['demo-ana', 'demo-ravi', 'demo-kiran', 'demo-meera']) submit(login, 'contributor', contributorAnswers(['osdc/forum', 'osdc/type']));
	submit('demo-pending-mentor', 'mentor', { fullName: 'Pending Demo Mentor', email: 'mentor@example.com', affiliation: 'JIIT alumni', projects: 'osdc/links', areas: ['Frontend'], languages: ['JavaScript'], hours: '2 to 4', turnaround: 'Within 2 days' });

	const ids: number[] = [];
	for (const [owner, repo, language, stack, difficulty, stars, tagline, description, setup] of [
		...projects,
		['demo-neo', 'tiny-shell', 'C', 'C, POSIX', 'medium', 0, 'A teaching shell in 500 lines of C', 'Pipes, redirection and job control, small enough to read in one sitting.', 'make && ./tsh'] as P
	]) {
		const status = owner === 'demo-neo' ? 'proposed' : 'approved';
		run(
			`INSERT INTO projects (owner, repo, tagline, description, language, stack, source, difficulty, stars, setup, status, proposedBy)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
			ON CONFLICT (owner, repo) DO UPDATE SET tagline = excluded.tagline, description = excluded.description, language = excluded.language,
			stack = excluded.stack, difficulty = excluded.difficulty, setup = excluded.setup`,
			owner, repo, tagline, description, language, stack, owner === 'osdc' ? 'org' : 'community', difficulty, stars, setup, status,
			status === 'proposed' ? uid('demo-neo') : null
		);
		const id = get<{ id: number }>('SELECT id FROM projects WHERE owner = ? AND repo = ?', owner, repo)!.id;
		run('UPDATE projects SET areas = ? WHERE id = ?', areas[repo] ?? '', id);
		const mentor = owner === 'osdc' ? 'demo-mentor' : owner === 'demo-neo' ? 'demo-neo' : 'demo-mentor-2';
		run('INSERT OR IGNORE INTO project_mentors (projectId, login) VALUES (?, ?)', id, mentor);
		if (status === 'approved') ids.push(id);
		issueTemplates.forEach(([title, labels], n) =>
			run(
				`INSERT OR IGNORE INTO issues (projectId, number, title, body, url, state, difficulty, labels, author, createdAt, updatedAt)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
				id, n + 1, title, `${title} in ${repo}. See CONTRIBUTING.md before starting.`,
				`https://github.com/${owner}/${repo}/issues/${n + 1}`, n === 4 && id % 2 ? 'closed' : 'open',
				difficultyFromLabels(labels), JSON.stringify(labels), mentor, at(1 + n), at(5 + n)
			)
		);
	}

	const issueId = (projectIdx: number, number: number) =>
		get<{ id: number }>('SELECT id FROM issues WHERE projectId = ? AND number = ?', ids[projectIdx], number)!.id;
	const claim = (p: number, n: number, contributor: string, status: string, mentor: string | null) => {
		const iid = issueId(p, n);
		if (get('SELECT 1 FROM claims WHERE issueId = ? AND contributor = ?', iid, contributor)) return;
		run('INSERT INTO claims (issueId, contributor, mentor, status, createdAt) VALUES (?, ?, ?, ?, ?)', iid, contributor, mentor, status, at(8, n));
		if (status === 'approved') run('UPDATE issues SET claimedBy = ? WHERE id = ?', contributor, iid);
	};
	claim(4, 1, 'demo-ana', 'approved', 'demo-mentor');
	claim(4, 3, 'demo-ravi', 'pending', null);
	claim(5, 2, 'demo-kiran', 'pending', null);
	claim(6, 1, 'demo-meera', 'approved', 'demo-mentor');
	claim(8, 1, 'demo-ravi', 'pending', null);
	claim(0, 2, 'demo-meera', 'declined', 'demo-mentor');

	const pr = (p: number, number: number, author: string, state: string, body: string, day: number, reviewState = 'none') => {
		const [owner, repo] = projects[p];
		run(
			`INSERT OR IGNORE INTO pull_requests (projectId, number, title, body, url, author, state, reviewState, linkedIssue, mergedAt, createdAt, updatedAt)
			VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			ids[p], number, `PR by ${author}`, body, `https://github.com/${owner}/${repo}/pull/${number}`, author, state, reviewState,
			linkedIssueNumber(body), state === 'merged' ? at(day) : null, at(day - 1), at(day)
		);
	};
	pr(0, 101, 'demo-ana', 'merged', 'Fixes #1', 23);
	pr(1, 102, 'demo-ana', 'merged', 'Closes #4', 27);
	pr(4, 103, 'demo-ravi', 'merged', 'Resolves #3', 26);
	pr(5, 104, 'demo-kiran', 'merged', 'fixes #2', 28);
	pr(7, 105, 'demo-meera', 'merged', 'Fixes #1', 29);
	pr(6, 106, 'demo-meera', 'open', 'Fixes #1', 30, 'changes_requested');
	pr(4, 107, 'demo-ana', 'open', 'Closes #1', 30);
	pr(9, 108, 'demo-ravi', 'open', 'Work in progress', 30);
	pr(2, 109, 'demo-kiran', 'closed', 'Fixes #3', 24);
	run(`UPDATE issues SET claimedBy = (SELECT author FROM pull_requests p WHERE p.projectId = issues.projectId AND p.linkedIssue = issues.number AND p.state = 'merged')
		WHERE claimedBy IS NULL AND EXISTS (SELECT 1 FROM pull_requests p WHERE p.projectId = issues.projectId AND p.linkedIssue = issues.number AND p.state = 'merged')`);
	ids.forEach(rescore);
});

console.log('Seeded. Dev login: DEV_LOGIN=1 then /login/dev?as=demo-mentor (also demo-admin, demo-ana, demo-ravi, ...)');
