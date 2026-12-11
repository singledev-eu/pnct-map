// POST /api/click (Pages Function): the logic is in api/handlers.ts.
import { handleClick, type Env } from "../../api/handlers";

export const onRequestPost = (context: { request: Request; env: Env }): Promise<Response> => handleClick(context.request, context.env);
