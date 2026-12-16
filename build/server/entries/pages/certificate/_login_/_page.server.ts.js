import { t as error } from "../../../../chunks/exports.js";
import { n as resultsAt, r as resultsOpen, t as certificateOf } from "../../../../chunks/results.js";
// src/routes/certificate/[login]/+page.server.ts
var load = ({ params }) => {
	if (!resultsOpen()) error(404, `Certificates are available from ${resultsAt().slice(0, 10)}, once the scores are final.`);
	const cert = certificateOf(params.login);
	if (!cert) error(404, "No certificate for this GitHub user.");
	return { cert };
};
export { load };

//# sourceMappingURL=_page.server.ts.js.map