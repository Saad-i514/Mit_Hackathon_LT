// Fixed-window rate limiting on Upstash Redis (REST). Fails OPEN — a limiter outage must never take
// the app down. Used to cap per-session request rate and a global daily ceiling on paid endpoints.
const URL = process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.UPSTASH_REDIS_REST_TOKEN;

async function hit(key: string, windowSec: number): Promise<number | null> {
  if (!URL || !TOKEN) return null;
  const auth = { Authorization: `Bearer ${TOKEN}` };
  try {
    const r = await fetch(`${URL}/incr/${encodeURIComponent(key)}`, { headers: auth, cache: 'no-store' });
    const { result } = await r.json();
    if (result === 1) await fetch(`${URL}/expire/${encodeURIComponent(key)}/${windowSec}`, { headers: auth, cache: 'no-store' });
    return result;
  } catch { return null; }
}

/** True if the request is allowed. Checks a per-caller window and a global daily ceiling. */
export async function allow(caller: string, scope: string, perMin = 30, dailyGlobal = 1500): Promise<boolean> {
  const day = new Date().toISOString().slice(0, 10);
  const [c, g] = await Promise.all([
    hit(`rl:${scope}:${caller}`, 60),
    hit(`rl:${scope}:global:${day}`, 86400),
  ]);
  if (c !== null && c > perMin) return false;
  if (g !== null && g > dailyGlobal) return false;
  return true;
}

export const callerFrom = (req: Request, sessionId?: string | null) =>
  sessionId || req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anon';
