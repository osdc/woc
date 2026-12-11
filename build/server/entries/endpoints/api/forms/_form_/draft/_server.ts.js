import { i as json, t as error } from "../../../../../../chunks/exports.js";
import { a as saveDraft, r as isFormId } from "../../../../../../chunks/forms.js";
// src/routes/api/forms/[form]/draft/+server.ts
var POST = async ({ params, locals, request }) => {
	if (!locals.user) error(401, "Sign in first");
	if (!isFormId(params.form)) error(404, "Unknown form");
	const body = await request.json().catch(() => null);
	if (!body || typeof body.questionId !== "string") error(400, "Expected {questionId, value}");
	const err = saveDraft(locals.user.id, params.form, body.questionId, body.value);
	return err ? json({
		ok: false,
		error: err
	}, { status: 400 }) : json({ ok: true });
};
export { POST };

//# sourceMappingURL=_server.ts.js.map