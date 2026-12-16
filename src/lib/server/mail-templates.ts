export type Template = { audience: string; subject: string; heading?: string; body: string; button?: string; path?: string };

export const templates: Record<string, Template> = {
	'Coding has started': {
		audience: 'Contributors',
		subject: 'The project list is final: start contributing',
		heading: 'Winter of Code has started',
		body: `Hi {name},

The project list for Winter of Code is final. {projects} projects are live, and coding runs until {ends}.

How to get started:
- Browse the projects and pick one or two that match what you know or want to learn.
- Read the issue, then claim it on the site. You can hold up to 2 active claims at a time.
- After claiming, leave a short comment on the GitHub issue so the mentor can assign you there.
- Wait for the mentor to approve your claim before you start, so two people don't build the same thing.
- Open a pull request with "Fixes #<issue number>" in its description, so it counts towards your score.

You earn points when a pull request is merged during the event: 10 for easy, 25 for medium and 50 for hard.

If you get stuck, ask in the project's help channel or reply to this mail.`,
		button: 'Pick a project',
		path: '/projects'
	},
	'No claim yet': {
		audience: 'Contributors with no claim',
		subject: 'You have not claimed an issue yet',
		heading: '{days_left} days of coding left',
		body: `Hi {name},

You signed up for Winter of Code but haven't claimed an issue yet. There are {projects} live projects with easy issues that make a good first pull request.

Pick one, claim it on the site, and leave a short comment on the GitHub issue so the mentor can assign you. Coding ends on {ends}.`,
		button: 'Find an issue',
		path: '/projects'
	},
	'Final days': {
		audience: 'Contributors',
		subject: 'Winter of Code ends on {ends}',
		heading: '{days_left} days left',
		body: `Hi {name},

Winter of Code coding ends on {ends}. A pull request opened by then still scores if it is merged by {grace}.

Before the end:
- Open a pull request for any issue you are working on, even as a draft.
- Make sure its description says "Fixes #<issue number>".
- Release claims you can't finish, so someone else can pick them up.

Check your dashboard to see which pull requests have points and why.`,
		button: 'Open dashboard',
		path: '/dashboard'
	},
	'Mentors without a project': {
		audience: 'Mentors without a project',
		subject: 'Pick a project to mentor for Winter of Code',
		heading: 'Pick a project to mentor',
		body: `Hi {name},

You're an approved Winter of Code mentor, but you aren't mentoring a live project yet. Contributors can only see projects that have a mentor, so please choose one of these:

- Add your own project. Fill in the project form with a public repository, an open-source licence and at least 3 issues labelled easy, medium or hard.
- Co-mentor a live project. Open any project on the site and press Mentor this project. Its maintainer approves the request, and you get an email either way.

Coding runs until {ends}.`,
		button: 'Add your project',
		path: '/apply/project'
	},
	'Mentors: give GitHub access': {
		audience: 'Mentors without GitHub access',
		subject: 'Give the WoC site GitHub access for your project',
		heading: 'One click so approvals reach GitHub',
		body: `Hi {name},

Your project is live on Winter of Code, but the site can't act on GitHub for it yet. Please open your mentor inbox and click Give GitHub access.

After that, when you approve a claim, the site assigns the contributor on the GitHub issue and leaves a comment there. Without it, approvals only show on the site.

GitHub asks for access to your public repositories. The site only uses it to assign contributors and comment on issues, and you can revoke it from your GitHub settings at any time.`,
		button: 'Open mentor inbox',
		path: '/mentor'
	},
	'Mentors: review before the end': {
		audience: 'Approved mentors',
		subject: 'Review and merge Winter of Code pull requests by {grace}',
		heading: 'Pull requests need your review',
		body: `Hi {name},

Coding ends on {ends}. Pull requests opened by then still score if you merge them by {grace}, so please clear your inbox before that.

Open claims and pull requests waiting on you are in your mentor inbox.`,
		button: 'Open mentor inbox',
		path: '/mentor'
	}
};

export const PLACEHOLDERS = ['name', 'login', 'projects', 'today', 'ends', 'grace', 'days_left'];
