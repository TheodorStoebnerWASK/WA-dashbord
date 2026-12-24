// Nattlig sikkerhetskopi, også når ingen har brukt siden. Kalles av Vercel Cron (vercel.json) med CRON_SECRET. Svaret inneholder ikke kundedata.
import { likeTekster } from '@/lib/innloggingsvern';
import { kunderAktivert } from '@/lib/kundeLager';
import { dagligKopi, speil } from '@/lib/sikkerhetskopi';

export const dynamic = 'force-dynamic';
export const maxDuration = 300;

export async function GET(req: Request) {
  const hemmelig = process.env.CRON_SECRET;
  if (!hemmelig || !likeTekster(req.headers.get('authorization') ?? '', `Bearer ${hemmelig}`)) return new Response('Ikke tilgang', { status: 401 });
  if (!kunderAktivert()) return Response.json({ ok: false, feil: 'Lagring er ikke aktivert' }, { status: 503 });
  try { await dagligKopi(); return Response.json({ ok: true, ...(await speil(Date.now() + 240_000)) }); }
  catch (e) { console.error('Nattlig sikkerhetskopi feilet:', e); return Response.json({ ok: false, feil: 'Sikkerhetskopien feilet' }, { status: 500 }); }
}
