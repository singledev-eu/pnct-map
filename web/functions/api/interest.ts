// /api/interest (Pages Function): POST only; the logic is in api/handlers.ts.
import { handleInterest, onlyPost, type Env } from "../../api/handlers";

export const onRequest = ({ request, env }: { request: Request; env: Env }): Promise<Response> => onlyPost(request, env, () => handleInterest(request, env));
