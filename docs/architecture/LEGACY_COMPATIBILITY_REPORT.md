# Legacy compatibility

The cleanup audit's alias groups are handled as follows:

1. Lawyer plural auth URLs redirect to `/lawyer/...`. Public discovery stays on `/lawyers`.
2. Organizer edit-profile redirects to profile completion. Host dashboard redirects to the organizer dashboard.
3. QR check-in accepts the documented POST aliases in the API dispatcher.
4. Investor create-order accepts the singular and plural POST paths. GET is not a create.
5. Doctor and Glow profile updates accept POST and PUT.
6. Fitness package deletion by GET returns 405. POST is the supported method.

JSP files named in the audit are not in this repository. They were not deleted. Creator Hub, commerce, jobs, and financial literacy are not linked. SOS is absent because this is a new codebase, not because an emergency feature was switched off.

Mobile clients that call the documented API families can use the same paths. Responses use the `{ success, data }` envelope from this application, which may differ from the historical Java payloads. That difference should be checked before pointing an existing Flutter build at this server.
