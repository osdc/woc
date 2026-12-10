export interface Season {
	name: string;
	applyOpens: string;
	applyCloses: string;
	codingStarts: string;
	codingEnds: string;
}

const defaults: Season = {
	name: 'OSDC Winter of Code 2026',
	applyOpens: '2026-12-11T00:00:00+05:30',
	applyCloses: '2026-12-14T23:59:59+05:30',
	codingStarts: '2026-12-15T00:00:00+05:30',
	codingEnds: '2027-01-01T23:59:59+05:30'
};

function load(): Season {
	if (typeof process === 'undefined') return defaults;
	try {
		process.loadEnvFile();
	} catch {}
	try {
		return { ...defaults, ...JSON.parse(process.env.SEASON_JSON || '{}') };
	} catch {
		return defaults;
	}
}

export const season = load();
