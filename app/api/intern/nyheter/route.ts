// Felles nyheter på tvers av fagområdene. Filtreres og deles i sider på serveren. Viser bare fagområder man har tilgang til.
import { lesKilder, lesNyeste, lesNyheter } from '@/lib/nyheter/les';
import type { InternSektor } from '@/lib/intern/typer';
import { tilgangsprofil } from '@/lib/tilgangServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;
const SIDE = 40;

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const har = (await tilgangsprofil()).omrader;
  const omrade = p.get('omrade') as InternSektor | null;
  const valgte = omrade ? har.filter((s) => s === omrade) : har;
  const q = (p.get('q') || '').trim().toLowerCase().slice(0, 100), kilde = p.get('kilde') || '', orgnr = p.get('orgnr') || '';
  const side = Math.max(0, Math.min(500, Number(p.get('side')) || 0));
  const ord = q.split(/\s+/).filter(Boolean);
  const start = side * SIDE, slutt = start + SIDE;
  const uten = !ord.length && !kilde && !orgnr && p.get('virksomhet') !== '1';
  const treff = uten ? null : (await lesNyheter(valgte)).filter((n) => (!kilde || n.kilde === kilde || n.ogsa?.includes(kilde))
    && (!orgnr || n.virksomheter.some((v) => v.orgnr === orgnr))
    && (p.get('virksomhet') !== '1' || n.virksomheter.length > 0)
    && (!ord.length || (() => { const t = `${n.tittel} ${n.ingress || ''} ${n.kilde} ${n.virksomheter.map((v) => v.navn).join(' ')}`.toLowerCase(); return ord.every((o) => t.includes(o)); })()));
  const { antall, liste: utvalg } = treff ? { antall: treff.length, liste: treff.slice(start, slutt) } : await lesNyeste(valgte, start, slutt);
  const liste = utvalg.map(({ nr: _, ...n }) => ({
    ...n, omrader: n.omrader.filter((s) => har.includes(s)),
    virksomheter: n.virksomheter.map((v) => ({ ...v, nokler: Object.fromEntries(Object.entries(v.nokler).filter(([s]) => har.includes(s as InternSektor))) })),
  }));
  return Response.json({ antall, flere: antall > slutt, liste, kilder: side ? undefined : await lesKilder() }, { headers: { 'Cache-Control': 'private, max-age=120' } });
}
