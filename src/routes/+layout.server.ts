import { season } from '#lib/season.ts';
import { rulesNow } from '#lib/server/settings.ts';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals }) => ({ user: locals.user, season, rules: rulesNow() });
