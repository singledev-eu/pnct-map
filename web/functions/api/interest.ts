// POST /api/interest (Pages Function): the logic is in api/handlers.ts.
import { handleInterest, type Env } from "../../api/handlers";

export const onRequestPost = (context: { request: Request; env: Env }): Promise<Response> => handleInterest(context.request, context.env);
