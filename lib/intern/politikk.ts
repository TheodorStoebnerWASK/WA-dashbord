// Politiske og kommersielle signaler til Kunder og salg. Bruker sakene, analysene og selskapskoblingene som WA Public
// Affairs alt har laget. Ingen KI-kjøring og ingen ny innhenting. WA Public Affairs ser alle sakene, WA Maritim de maritime
// og WA Kritisk infrastruktur sakene om forsvar, energi og samferdsel.
import { erKritisk } from '../kritisk/radar';
import { erMaritim } from '../maritim/radar';
import { alleSaker } from '../radar/saker';
import { AVSLUTTET_HORING, FASENAVN, type KoblingStatus, type Sak, type SakSelskap } from '../radar/sak';
import { bygg, lesRadar } from '../radar/visning';
import { fasteSelskaper } from './lager';
import type { RadarFil } from '../radar/typer';
import type { InternSektor } from './typer';

/** Stegene i en politisk prosess. Gjennomføring er vedtak der dokumentet oppgir en ikrafttredelse som er vedtatt. */
export type Steg = 'tidlig' | 'forslag' | 'vedtatt' | 'gjennomforing';
export const STEG_NAVN: Record<Steg, string> = { ...FASENAVN, tidlig: 'Tidlig signal', forslag: 'Formelt forslag', vedtatt: 'Vedtak', gjennomforing: 'Gjennomføring' };
export const stegFor = (s: Pick<Sak, 'fase' | 'ikraft'>): Steg => (s.fase === 'vedtatt' && s.ikraft?.vedtatt ? 'gjennomforing' : s.fase);

export interface SakKort {
  id: string; tittel: string; steg: Steg; dato?: string; type: string; url?: string; dokTittel?: string;
  frist?: { dato?: string; tekst: string; dager?: number };
  /** Rådgivningsbehovet. «analysert» er falskt når behovet følger av sakstypen og ikke av en analyse av saken. */
  behov?: string; analysert: boolean; betydning?: string; begrenset?: boolean;
}
export interface Forslag { id: string; orgnr: string; navn: string; logo?: string; omrader: InternSektor[]; kobling: KoblingStatus; grunn: string; status: string; ansvarlig?: string; sak: SakKort }
export interface KundeSak { orgnr: string; navn: string; kobling: KoblingStatus; grunn: string; sak: SakKort }

const kort = (s: Sak): SakKort => ({
  id: s.id, tittel: s.tittel, steg: stegFor(s), dato: s.dato, type: s.type, url: s.dokUrl, dokTittel: s.dokTittel, frist: s.frist && { dato: s.frist.dato, tekst: s.frist.tekst, dager: s.frist.dager },
  behov: s.behov === AVSLUTTET_HORING ? undefined : s.behov, analysert: s.behovAnalysert, betydning: s.betydning, begrenset: s.kildegrunnlag?.status === 'begrenset' || undefined,
});
let omraderPer: Map<string, InternSektor[]> | null = null;
const omraderFor = (orgnr: string) => (omraderPer ??= new Map(fasteSelskaper().filter((r) => r.orgnr).map((r) => [r.orgnr!, Object.keys(r.nokler) as InternSektor[]]))).get(orgnr) || (['pa'] as InternSektor[]);

export const harPolitikk = (har: InternSektor[]) => har.includes('pa') || har.includes('maritim') || har.includes('kritisk');
export async function politiskeSaker(har: InternSektor[]) {
  if (!harPolitikk(har)) return null;
  const radar = await lesRadar(), data = await bygg(radar);
  // Kundekoblingene bygger på registrene i alle fagområdene. De vises bare der brukeren ser virksomheten fra før.
  const saker = alleSaker(data, radar, har.includes('pa')).filter((s) => har.includes('pa') || (har.includes('maritim') && erMaritim(s)) || (har.includes('kritisk') && erKritisk(s)));
  return { radar, data, saker };
}

/** Nye salgsmuligheter: virksomheter med dokumentert eller sannsynlig kobling til en sak med konkret rådgivningsbehov. */
export function forslagFra(saker: Sak[], har: InternSektor[], radar: RadarFil): Forslag[] {
  const ut: Forslag[] = [];
  const avvist = (s: Sak, orgnr: string) => s.ider.some((i) => radar.muligheter[`${i}~${orgnr}`]?.status === 'avvist'); // gjelder hele saken
  const rang: Record<Steg, number> = { tidlig: 0, forslag: 0, vedtatt: 1, gjennomforing: 1 };
  const liste = saker.filter((s) => s.salg && s.tittelGod && s.behov && s.behov !== AVSLUTTET_HORING).sort((a, b) => Number(b.prioritert) - Number(a.prioritert) || rang[stegFor(a)] - rang[stegFor(b)] || b.vekt - a.vekt);
  for (const s of liste) for (const x of s.selskaper) {
    if (x.kunde || !x.mulighet || x.status === 'uavklart' || x.tilstand === 'overfort' || avvist(s, x.orgnr)) continue;
    const omrader = omraderFor(x.orgnr).filter((o) => har.includes(o));
    if (!omrader.length) continue;
    ut.push({ id: x.mulighet, orgnr: x.orgnr, navn: x.navn, logo: x.logo, omrader, kobling: x.status, grunn: x.grunn, status: x.tilstand || 'ny', ansvarlig: x.ansvarlig, sak: kort(s) });
  }
  return ut;
}
/** Forslagene en rådgiver har avvist, nyeste først. Saksmodellen utelater dem, så de hentes fra vurderingene. */
export function avvisteForslag(saker: Sak[], har: InternSektor[], radar: RadarFil): Forslag[] {
  const perSignal = new Map(saker.flatMap((s) => s.ider.map((i) => [i, s] as const)));
  const navn = new Map(fasteSelskaper().filter((r) => r.orgnr).map((r) => [r.orgnr!, r]));
  return Object.entries(radar.muligheter).filter(([, m]) => m.status === 'avvist').sort(([, a], [, b]) => (b.dato || '').localeCompare(a.dato || '')).flatMap(([id, m]) => {
    const i = id.lastIndexOf('~'), orgnr = id.slice(i + 1), s = perSignal.get(id.slice(0, i)), v = navn.get(orgnr), omrader = omraderFor(orgnr).filter((o) => har.includes(o));
    return s && v && omrader.length ? [{ id, orgnr, navn: v.navn, logo: v.logo, omrader, kobling: 'uavklart' as const, grunn: m.av ? `Avvist av ${m.av}` : 'Avvist', status: 'avvist', ansvarlig: m.ansvarlig, sak: kort(s) }] : [];
  });
}
/** Saker for virksomheter man ser i Kunder og salg. Bransjetreff alene er ikke med. */
export function sakerFor(saker: Sak[], orgnr: Set<string>, siden = ''): KundeSak[] {
  const ut: KundeSak[] = [];
  const treff = (x: SakSelskap) => orgnr.has(x.orgnr) && x.status !== 'uavklart';
  for (const s of saker) if ((s.dato || '') >= siden) for (const x of s.selskaper) if (treff(x)) ut.push({ orgnr: x.orgnr, navn: x.navn, kobling: x.status, grunn: x.grunn, sak: kort(s) });
  return ut.sort((a, b) => (b.sak.dato || '').localeCompare(a.sak.dato || ''));
}
