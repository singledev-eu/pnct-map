// Any other /api/* path (Pages Function): 405 for non-POST, 404 for POST, never the site's HTML.
import { unknownEndpoint } from "../../api/handlers";

export const onRequest = ({ request }: { request: Request }): Response => unknownEndpoint(request);
