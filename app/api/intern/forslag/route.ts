// Politiske og kommersielle signaler til Kunder og salg: nye salgsmuligheter og saker for én virksomhet. Filtreres og deles i sider på serveren. Leser analyser som finnes fra før, uten KI-kjøring.
import { avvisteForslag, forslagFra, politiskeSaker, sakerFor, type SakKort } from '@/lib/intern/politikk';
import { kunderAktivert } from '@/lib/kundeLager';
import { ALLE_PERSONER, finnTeam } from '@/lib/team';
import { tilgangsprofil } from '@/lib/tilgangServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const SIDE = 20;
const svar = (d: unknown) => Response.json(d, { headers: { 'Cache-Control': 'private, no-store' } });

type Kort = { id: string; navn: string; logo?: string };
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, p = await tilgangsprofil();
  if (!kunderAktivert()) return svar({ tilgang: false, liste: [], antall: 0 });
  const del = q.get('del');
  const r = await politiskeSaker(p.omrader);
  if (!r) return svar({ tilgang: false, liste: [], antall: 0 });
  const side = Math.max(0, Math.min(200, Number(q.get('side')) || 0));

  if (del === 'virksomhet') return svar({ tilgang: true, liste: sakerFor(r.saker, new Set([q.get('orgnr') || ''])).slice(0, 30) });
  if (del === 'saker') { // nye forslag samlet per sak, i samme rekkefølge som listen
    const per = new Map<string, { sak: SakKort; virksomheter: Map<string, Kort> }>();
    for (const f of forslagFra(r.saker, p.omrader, r.radar)) {
      const x = per.get(f.sak.id) || { sak: f.sak, virksomheter: new Map() };
      x.virksomheter.set(f.orgnr, { id: f.orgnr, navn: f.navn, logo: f.logo });
      per.set(f.sak.id, x);
    }
    return svar({ tilgang: true, antall: per.size, liste: [...per.values()].slice(0, SIDE).map((x) => ({ sak: x.sak, antall: x.virksomheter.size, virksomheter: [...x.virksomheter.values()].slice(0, 3) })) });
  }

  const omrade = q.get('omrade'), ansvarlig = q.get('ansvarlig'), steg = q.get('steg'), sok = (q.get('q') || '').toLowerCase().slice(0, 80);
  const alle = (q.get('avviste') === '1' ? avvisteForslag : forslagFra)(r.saker, p.omrader, r.radar);
  const treff = alle.filter((x) => (!omrade || x.omrader.some((o) => o === omrade)) && (!steg || x.sak.steg === steg)
    && (!ansvarlig || (ansvarlig === 'uten' ? !x.ansvarlig : finnTeam(x.ansvarlig || '')?.id === ansvarlig))
    && (!sok || `${x.navn} ${x.sak.tittel} ${x.orgnr}`.toLowerCase().includes(sok)));
  return svar({ tilgang: true, antall: treff.length, flere: treff.length > (side + 1) * SIDE, liste: treff.slice(side * SIDE, (side + 1) * SIDE).map((x) => ({ ...x, ansvarlig: ALLE_PERSONER.find((y) => y.id === x.ansvarlig)?.navn || x.ansvarlig })) });
}
