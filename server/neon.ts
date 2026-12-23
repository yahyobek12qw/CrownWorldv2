import { neon } from '@neondatabase/serverless';
import type { Sql } from './store.js';

/** Baza manzili faqat Vercel sozlamasida turadi. Yo'q bo'lsa, o'yin baribir ishlaydi, faqat hisob yozilmaydi */
const db = process.env.DATABASE_URL ? neon(process.env.DATABASE_URL) : null;
export const sql: Sql | null = db && ((text, values) => db.query(text, values as unknown[]) as Promise<Record<string, unknown>[]>);
export const env = process.env.VERCEL_ENV ?? 'development';
