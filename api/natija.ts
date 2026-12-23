import { results } from '../server/handle.js';
import { env, sql } from '../server/neon.js';

export const GET = (req: Request): Promise<Response> => results(req, sql, env, process.env.RESULTS_KEY);
