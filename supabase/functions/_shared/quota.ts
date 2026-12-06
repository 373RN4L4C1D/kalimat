// Daily limits for paid analysis, in characters: per user and for everyone together. Even a leaked
// token can cost at most one day's limit. Table and function: supabase/schema.sql.
import postgres from 'npm:postgres@3.4.5';

export const USER_CHARS = 40_000;  // about 15 pages a day per person
export const TOTAL_CHARS = 150_000;

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 1, prepare: false });

/** Books `n` characters for `who` today; false (and nothing booked) if a limit would be exceeded. */
export async function useQuota(who: string, n: number): Promise<boolean> {
  const cap = who === 'ci' ? TOTAL_CHARS : USER_CHARS;
  const [row] = await sql`select public.use_quota(${who}, ${n}, ${cap}, ${TOTAL_CHARS}) as ok`;
  return row.ok === true;
}

/** Gives the characters back when the analysis failed. */
export async function refund(who: string, n: number) {
  await sql`update public.quota set chars = greatest(chars - ${n}, 0) where day = current_date and who in (${who}, '*')`;
}
