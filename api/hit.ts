import { hit } from '../server/handle.js';
import { env, sql } from '../server/neon.js';

export const POST = (req: Request): Promise<Response> => hit(req, sql, env);
