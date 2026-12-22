// Markedsregisteret: alle kjente virksomheter i fagområdene, delt i sider på serveren. Skiller mellom virksomheter som
// bare står i registeret, pitchlisten og faktiske kunder. Kundeinformasjonen følger tilgangen til fagområdene.
import { samletFor } from '@/lib/intern/data';
import type { InternSektor } from '@/lib/intern/typer';
import { kunderAktivert } from '@/lib/kundeLager';
import { kanSeOmrade } from '@/lib/tilgang/modell';
import { tilgangsprofil } from '@/lib/tilgangServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;
const SIDE = 50;
const svar = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, p = await tilgangsprofil();
  if (!kunderAktivert()) return svar({ antall: 0, liste: [], bransjer: [] });
  const s = await samletFor(p);
  const per = new Map(s.virksomheter.filter((v) => v.orgnr).map((v) => [v.orgnr!, v]));
  const rad = (r: (typeof s.katalog.rader)[number]) => {
    const v = r.orgnr ? per.get(r.orgnr) : undefined;
    return { orgnr: r.orgnr, navn: r.navn, logo: r.logo, bransje: r.bransje, omrader: (Object.keys(r.nokler) as InternSektor[]).filter((o) => kanSeOmrade(p, o)), nokler: Object.fromEntries(Object.entries(r.nokler).filter(([o]) => kanSeOmrade(p, o))), id: v?.id, status: v?.status, fase: v?.fase };
  };
  const orgnr = q.get('orgnr');
  if (orgnr) { const r = s.katalog.perOrgnr.get(orgnr), ut = r && rad(r); return ut?.omrader.length ? svar({ virksomhet: ut }) : svar({ feil: 'Fant ikke virksomheten' }, 404); }
  const omrade = q.get('omrade'), bransje = q.get('bransje'), sok = (q.get('q') || '').trim().toLowerCase().slice(0, 80), side = Math.max(0, Math.min(500, Number(q.get('side')) || 0));
  const alle = s.katalog.rader.map(rad).filter((r) => r.omrader.length && (!omrade || r.omrader.some((o) => o === omrade)));
  const treff = alle.filter((r) => (!bransje || r.bransje === bransje) && (!sok || r.navn.toLowerCase().includes(sok) || r.orgnr?.startsWith(sok.replace(/\s/g, ''))) && (q.get('ny') !== '1' || !r.id)).sort((a, b) => a.navn.localeCompare(b.navn, 'nb'));
  return svar({ antall: treff.length, flere: treff.length > (side + 1) * SIDE, liste: treff.slice(side * SIDE, (side + 1) * SIDE), bransjer: side ? undefined : [...new Set(alle.map((r) => r.bransje).filter(Boolean))].sort((a, b) => a!.localeCompare(b!, 'nb')) });
}
