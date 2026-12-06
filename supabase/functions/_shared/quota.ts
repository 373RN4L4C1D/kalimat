// Daily limit for paid analysis, counted in characters across all users. Even if the app secret is
// extracted from an APK, abuse costs at most one day's limit. Table and function: supabase/schema.sql.
import postgres from 'npm:postgres@3.4.5';

export const DAILY_CHARS = 60_000; // about 25 pages a day

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 1, prepare: false });

/** Books `n` characters for today; false (and nothing booked) if the limit would be exceeded. */
export async function useQuota(n: number): Promise<boolean> {
  const [row] = await sql`select public.use_quota(${n}, ${DAILY_CHARS}) as ok`;
  return row.ok === true;
}
