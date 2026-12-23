// Politiske og kommersielle signaler til Kunder og salg: nye salgsmuligheter, saker og nyheter om egne kunder og saker for én
// virksomhet. Filtreres og deles i sider på serveren. Leser analyser som finnes fra før, uten KI-kjøring.
import { samletFor } from '@/lib/intern/data';
import { idagNorge, plussDager } from '@/lib/intern/kapasitet';
import { avvisteForslag, forslagFra, politiskeSaker, sakerFor, type SakKort } from '@/lib/intern/politikk';
import { lesNyheter } from '@/lib/nyheter/les';
import type { Tilgangsprofil } from '@/lib/tilgang/modell';
import { kunderAktivert } from '@/lib/kundeLager';
import { ALLE_PERSONER, finnTeam } from '@/lib/team';
import { tilgangsprofil } from '@/lib/tilgangServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const SIDE = 20;
const svar = (d: unknown) => Response.json(d, { headers: { 'Cache-Control': 'private, no-store' } });

type Kort = { id: string; navn: string; logo?: string };
/** Politiske saker og nyheter de siste 30 dagene for virksomhetene med status kunde som brukeren ser, nyeste først. */
async function nyttOmKundene(p: Tilgangsprofil) {
  const kunder = new Map((await samletFor(p)).virksomheter.filter((v) => v.orgnr && v.status === 'kunde').map((v) => [v.orgnr!, { id: v.id, navn: v.navn, logo: v.logo } as Kort]));
  if (!kunder.size) return { liste: [] };
  const fra = plussDager(idagNorge(), -30), idag = idagNorge();
  const [r, nyheter] = await Promise.all([politiskeSaker(p.omrader), lesNyheter(p.omrader)]);
  const per = new Map<string, { art: 'sak' | 'nyhet'; dato: string; tittel: string; id?: string; url?: string; kilde?: string; kunder: Kort[] }>();
  for (const x of r ? sakerFor(r.saker, new Set(kunder.keys()), fra) : []) {
    const rad = per.get(x.sak.id) || { art: 'sak' as const, dato: x.sak.dato || '', tittel: x.sak.tittel, id: x.sak.id, kunder: [] };
    if (!rad.kunder.some((y) => y.id === kunder.get(x.orgnr)!.id)) rad.kunder.push(kunder.get(x.orgnr)!);
    per.set(x.sak.id, rad);
  }
  // Høyst to nyheter per kunde, så én mye omtalt kunde ikke fyller listen
  const antall = new Map<string, number>();
  for (const n of nyheter) {
    if (n.dato.slice(0, 10) < fra || n.dato.slice(0, 10) > idag) continue;
    const treff = n.virksomheter.flatMap((v) => (v.orgnr && kunder.get(v.orgnr)) || []).filter((k) => (antall.get(k.id) || 0) < 2);
    if (!treff.length) continue;
    for (const k of treff) antall.set(k.id, (antall.get(k.id) || 0) + 1);
    per.set(n.url, { art: 'nyhet', dato: n.dato, tittel: n.tittel, url: n.url, kilde: n.kilde, kunder: treff });
  }
  return { liste: [...per.values()].sort((a, b) => b.dato.localeCompare(a.dato)).slice(0, SIDE) };
}

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams, p = await tilgangsprofil();
  if (!kunderAktivert()) return svar({ tilgang: false, liste: [], antall: 0 });
  const del = q.get('del');
  if (del === 'kunder') return svar(await nyttOmKundene(p));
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
