// Felles søk på plattformen: virksomheter, salgsmuligheter, politiske saker, artikler, rådgivere og oppdrag.
// Tilgangen kontrolleres her. Søket er rent tekstsøk i det som alt er hentet, uten KI.
import { samletFor } from '@/lib/intern/data';
import { politiskeSaker, STEG_NAVN, stegFor } from '@/lib/intern/politikk';
import { INTERN_SEKTORER, PROSJEKT_STATUS, MULIGHET_STATUS, sektorInfo, type InternSektor } from '@/lib/intern/typer';
import { kunderAktivert } from '@/lib/kundeLager';
import { lesNyheter } from '@/lib/nyheter/les';
import { ALLE_PERSONER } from '@/lib/team';
import { kanSeOmrade } from '@/lib/tilgang/modell';
import { tilgangsprofil } from '@/lib/tilgangServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const visDato = (d?: string) => (d ? new Date(`${d.slice(0, 10)}T12:00`).toLocaleDateString('nb-NO', { day: 'numeric', month: 'short', year: 'numeric' }) : undefined);
interface Treff { tittel: string; under?: string; href: string; ekstern?: boolean; logo?: string }
interface Gruppe { id: string; navn: string; antall: number; treff: Treff[] }

export async function GET(req: Request) {
  const p = await tilgangsprofil(), q = (new URL(req.url).searchParams.get('q') || '').trim().toLowerCase().slice(0, 80);
  const ord = q.split(/\s+/).filter(Boolean), svar = (grupper: Gruppe[]) => Response.json({ q, grupper }, { headers: { 'Cache-Control': 'private, no-store' } });
  if (q.length < 2 || !p.omrader.length || !kunderAktivert()) return svar([]);
  const har = (...t: (string | undefined)[]) => { const x = t.filter(Boolean).join(' ').toLowerCase(); return ord.every((o) => x.includes(o)); };
  const [s, pol] = await Promise.all([samletFor(p), politiskeSaker(p.omrader).catch((e) => { console.error('Søk i saker:', (e as Error).message); return null; })]);
  const grupper: Gruppe[] = [];
  const legg = (id: string, navn: string, liste: Treff[], maks = 8) => { if (liste.length) grupper.push({ id, navn, antall: liste.length, treff: liste.slice(0, maks) }); };

  const iListe = new Set(s.virksomheter.map((v) => v.orgnr).filter(Boolean));
  const forst = (a: { navn: string }, b: { navn: string }) => Number(b.navn.toLowerCase().startsWith(q)) - Number(a.navn.toLowerCase().startsWith(q)) || a.navn.localeCompare(b.navn, 'nb');
  const siffer = q.replace(/\s/g, '');
  legg('virksomheter', 'Virksomheter', [
    ...s.virksomheter.filter((v) => har(v.navn, v.orgnr) || v.orgnr === siffer).sort(forst).map((v) => ({ tittel: v.navn, logo: v.logo, under: [v.status ? { kunde: 'Kunde', prospekt: 'Prospekt', tidligere: 'Tidligere kunde' }[v.status] : 'I salgsprosess', ...v.deler.map((d) => sektorInfo(d.sektor)!.kort)].filter((x, i, l) => l.indexOf(x) === i).join(' · '), href: `/intern#kunder/profil/${encodeURIComponent(v.id)}` })),
    ...s.katalog.rader.filter((r) => r.orgnr && !iListe.has(r.orgnr) && Object.keys(r.nokler).some((o) => kanSeOmrade(p, o)) && (har(r.navn, r.orgnr) || r.orgnr === siffer)).sort(forst).map((r) => ({ tittel: r.navn, logo: r.logo, under: ['Markedsregisteret', r.bransje].filter(Boolean).join(' · '), href: `/intern#kunder/profil/${r.orgnr}` })),
  ]);
  legg('muligheter', 'Salgsmuligheter', s.muligheter.filter((m) => har(m.navn, m.virksomhetNavn, m.behov)).map((m) => ({ tittel: m.navn, under: `${m.virksomhetNavn} · ${MULIGHET_STATUS[m.status]}`, href: `/intern#kunder/profil/${encodeURIComponent(m.virksomhet)}` })));
  legg('prosjekter', 'Oppdrag', s.prosjekter.filter((x) => har(x.navn, x.kundeNavn)).map((x) => ({ tittel: x.navn, under: [x.kundeNavn, PROSJEKT_STATUS[x.status]].filter(Boolean).join(' · '), href: `/intern#prosjekter/oppdrag/${x.id}` })));
  legg('radgivere', 'Rådgivere', ALLE_PERSONER.filter((x) => har(x.fullt, s.lager.radgivere[x.id]?.tittel || x.tittel, ...(s.lager.radgivere[x.id]?.fag || []))).map((x) => ({ tittel: x.fullt, under: s.lager.radgivere[x.id]?.tittel || x.tittel, href: `/intern#kapasitet/radgivere/${x.id}` })));
  if (pol) {
    const rot = p.omrader.includes('pa') ? '/pa#signaler/ovsignaler/' : '/maritim#kunder/signaler/';
    legg('saker', 'Politiske saker', pol.saker.filter((x) => har(x.tittel, x.dokTittel, x.hva)).sort((a, b) => (b.dato || '').localeCompare(a.dato || '')).map((x) => ({ tittel: x.tittel, under: [STEG_NAVN[stegFor(x)], visDato(x.dato)].filter(Boolean).join(' · '), href: rot + encodeURIComponent(x.id) })));
  }
  const omr = new Set<InternSektor>(INTERN_SEKTORER.map((x) => x.id).filter((x) => kanSeOmrade(p, x)));
  legg('artikler', 'Artikler', (await lesNyheter([...omr])).filter((n) => har(n.tittel, n.ingress, ...n.virksomheter.map((v) => v.navn))).map((n) => ({ tittel: n.tittel, under: `${n.kilde} · ${visDato(n.dato)}`, href: n.url, ekstern: true })));
  return svar(grupper);
}
