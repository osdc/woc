import { n as fail, t as error } from "../../../../chunks/exports.js";
import { c as submitForm, n as hasSubmitted, o as schemaOf, r as isFormId, t as draftOf } from "../../../../chunks/forms.js";
import { i as requireUser } from "../../../../chunks/guards.js";
// src/routes/apply/[form]/+page.server.ts
var formId = (form) => {
	if (!isFormId(form)) error(404, "Unknown form");
	return form;
};
var load = (event) => {
	const form = formId(event.params.form);
	const user = requireUser(event);
	return {
		schema: schemaOf(form),
		draft: draftOf(user.id, form),
		submitted: form !== "project" && hasSubmitted(user.id, form)
	};
};
var actions = { submit: async (event) => {
	const form = formId(event.params.form);
	let posted = {};
	try {
		const v = JSON.parse(String((await event.request.formData()).get("answers") ?? "{}"));
		if (v && typeof v === "object" && !Array.isArray(v)) posted = v;
	} catch {}
	const r = submitForm(requireUser(event), form, posted);
	return "errors" in r ? fail(400, { errors: r.errors }) : { success: true };
} };
export { actions, load };

//# sourceMappingURL=_page.server.ts.js.map