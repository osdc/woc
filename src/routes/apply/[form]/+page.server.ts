import { error, fail } from '@sveltejs/kit';
import { draftOf, hasSubmitted, isFormId, schemaOf, submitForm } from '#lib/server/forms.ts';
import { requireUser } from '#lib/server/guards.ts';
import type { Actions, PageServerLoad } from './$types';

const formId = (form: string) => {
	if (!isFormId(form)) error(404, 'Unknown form');
	return form;
};

export const load: PageServerLoad = (event) => {
	const form = formId(event.params.form);
	const user = requireUser(event);
	return { schema: schemaOf(form), draft: draftOf(user.id, form), submitted: form !== 'project' && hasSubmitted(user.id, form) };
};

export const actions: Actions = {
	submit: async (event) => {
		const form = formId(event.params.form);
		let posted: Record<string, unknown> = {};
		try {
			const v = JSON.parse(String((await event.request.formData()).get('answers') ?? '{}'));
			if (v && typeof v === 'object' && !Array.isArray(v)) posted = v;
		} catch {}
		const r = submitForm(requireUser(event), form, posted);
		return 'errors' in r ? fail(400, { errors: r.errors }) : { success: true };
	}
};
