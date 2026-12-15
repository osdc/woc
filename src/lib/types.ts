export type Role = 'contributor' | 'mentor' | 'admin';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type ProjectSource = 'org' | 'community';

export interface User {
	id: number;
	githubId: number;
	login: string;
	name: string | null;
	avatarUrl: string;
	roles: Role[];
	mentorStatus: 'none' | 'pending' | 'approved' | 'rejected';
}

export interface Project {
	id: number;
	owner: string;
	repo: string;
	tagline: string;
	description: string;
	language: string;
	stack: string;
	areas: string[];
	source: ProjectSource;
	difficulty: Difficulty;
	stars: number;
	setup: string;
	status: 'proposed' | 'approved' | 'rejected';
	mentors: string[];
	openIssues: number;
}

export interface Issue {
	id: number;
	projectId: number;
	number: number;
	title: string;
	body: string;
	url: string;
	state: 'open' | 'closed';
	difficulty: Difficulty | null;
	labels: string[];
	author: string;
	claimedBy: string | null;
	githubAssignees: string[];
	updatedAt: string;
}

export type ClaimStatus = 'pending' | 'approved' | 'declined' | 'released';

export interface Claim {
	id: number;
	issueId: number;
	contributor: string;
	mentor: string | null;
	status: ClaimStatus;
	ghAssigned: number;
	createdAt: string;
}

export interface PullRequest {
	id: number;
	projectId: number;
	number: number;
	title: string;
	url: string;
	author: string;
	state: 'open' | 'merged' | 'closed';
	reviewState: 'none' | 'changes_requested' | 'approved';
	linkedIssue: number | null;
	points: number;
	mergedAt: string | null;
	createdAt: string;
	updatedAt: string;
}

export type InboxKind = 'claim' | 'mentor_request' | 'new_issue' | 'pr_review';

export interface InboxItem {
	kind: InboxKind;
	id: number;
	project: string;
	title: string;
	from: string;
	unread: boolean;
	createdAt: string;
	url: string;
}

export type QuestionType = 'short' | 'long' | 'choice' | 'multi' | 'scale' | 'url' | 'email';

export interface Question {
	id: string;
	type: QuestionType;
	label: string;
	help?: string;
	required?: boolean;
	options?: string[];
	other?: boolean;
	max?: number;
}

export interface FormSchema {
	id: 'mentor' | 'contributor' | 'project';
	title: string;
	intro: string;
	questions: Question[];
}

export interface LeaderRow {
	login: string;
	avatarUrl: string;
	merged: number;
	points: number;
}
