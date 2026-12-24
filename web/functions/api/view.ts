// /api/view (Pages Function): POST only; the logic is in api/handlers.ts.
import { handleView, onlyPost, type Env } from "../../api/handlers";

export const onRequest = ({ request, env }: { request: Request; env: Env }): Promise<Response> => onlyPost(request, env, () => handleView(request, env));
