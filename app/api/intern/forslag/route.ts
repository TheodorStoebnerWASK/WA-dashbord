// Politiske og kommersielle signaler til Kunder og salg: nye salgsmuligheter, saker for egne kunder og saker for én
// virksomhet. Filtreres og deles i sider på serveren. Leser analyser som finnes fra før, uten KI-kjøring.
import { samletFor } from '@/lib/intern/data';
import { idagNorge, plussDager } from '@/lib/intern/kapasitet';
import { avvisteForslag, forslagFra, politiskeSaker, sakerFor } from '@/lib/intern/politikk';
import { kunderAktivert } from '@/lib/kundeLager';
import { ALLE_PERSONER, finnTeam } from '@/lib/team';
import { tilgangsprofil } from '@/lib/tilgangServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const SIDE = 20;
const svar = (d: unknown) => Response.json(d, { headers: { 'Cache-Control': 'private, no-store' } });

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, p = await tilgangsprofil();
  if (!kunderAktivert()) return svar({ tilgang: false, liste: [], antall: 0 });
  const r = await politiskeSaker(p.omrader);
  if (!r) return svar({ tilgang: false, liste: [], antall: 0 });
  const side = Math.max(0, Math.min(200, Number(q.get('side')) || 0));

  if (q.get('del') === 'virksomhet') return svar({ tilgang: true, liste: sakerFor(r.saker, new Set([q.get('orgnr') || ''])).slice(0, 30) });
  if (q.get('del') === 'kunder') {
    // Siste 30 dager for virksomhetene med status kunde som brukeren ser. Én rad per sak, med kundene den gjelder.
    const kunder = new Map((await samletFor(p)).virksomheter.filter((v) => v.orgnr && v.status === 'kunde').map((v) => [v.orgnr!, v]));
    const per = new Map<string, { sak: ReturnType<typeof sakerFor>[number]['sak']; kunder: { id: string; navn: string; logo?: string; ansvarlig?: string }[] }>();
    for (const x of sakerFor(r.saker, new Set(kunder.keys()), plussDager(idagNorge(), -30))) {
      const v = kunder.get(x.orgnr)!, rad = per.get(x.sak.id) || { sak: x.sak, kunder: [] };
      if (!rad.kunder.some((y) => y.id === v.id)) rad.kunder.push({ id: v.id, navn: v.navn, logo: v.logo, ansvarlig: v.ansvarlige[0] });
      per.set(x.sak.id, rad);
    }
    return svar({ tilgang: true, antall: per.size, liste: [...per.values()].slice(0, SIDE) });
  }

  const omrade = q.get('omrade'), ansvarlig = q.get('ansvarlig'), steg = q.get('steg'), sok = (q.get('q') || '').toLowerCase().slice(0, 80);
  const alle = (q.get('avviste') === '1' ? avvisteForslag : forslagFra)(r.saker, p.omrader, r.radar);
  const treff = alle.filter((x) => (!omrade || x.omrader.some((o) => o === omrade)) && (!steg || x.sak.steg === steg)
    && (!ansvarlig || (ansvarlig === 'uten' ? !x.ansvarlig : finnTeam(x.ansvarlig || '')?.id === ansvarlig))
    && (!sok || `${x.navn} ${x.sak.tittel} ${x.orgnr}`.toLowerCase().includes(sok)));
  return svar({ tilgang: true, antall: treff.length, flere: treff.length > (side + 1) * SIDE, liste: treff.slice(side * SIDE, (side + 1) * SIDE).map((x) => ({ ...x, ansvarlig: ALLE_PERSONER.find((y) => y.id === x.ansvarlig)?.navn || x.ansvarlig })) });
}
