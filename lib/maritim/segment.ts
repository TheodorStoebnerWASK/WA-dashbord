// Segmenter i WA Maritim og eksempler på virksomheter som bør vurderes for en sak. Vanlig kode, ingen KI.
// Samme endring kan treffe to sider: et utslippskrav er en kostnad for rederiet og et marked for teknologileverandøren.
// Hvert eksempel får en egen begrunnelse fra selskapets virksomhet (om-teksten) og mekanismen i saken. Selskaper der
// om-teksten selv treffer saken, rangeres først; segmenttilhørighet alene gir lavere rang.
import cfg from '@/config/maritim/segmenter.json';
import reg from '@/config/maritim/selskaper.json';
import { univers } from '@/lib/pa/univers';

export type Rolle = 'kostnad' | 'marked' | 'berort';
export interface Segment { id: string; navn: string; om: string; ord: string; treff: { kategori?: string[]; under?: string[] } }
interface Mekanisme { id: string; navn: string; re: string; roller: { segment: string; rolle: Rolle; grunn: string }[] }
interface Fartoy { re: string; under?: string[]; segment?: string; navn: string }
interface RegSelskap { id: string; navn: string; orgnr: string; kategori: string; under: string; om: string }

export const SEGMENTER = cfg.segmenter as Segment[];
const MEK = (cfg.mekanismer as Mekanisme[]).map((m) => ({ ...m, rx: new RegExp(m.re, 'giu') }));
const FARTOY = (cfg.fartoy as Fartoy[]).map((f) => ({ ...f, rx: new RegExp(f.re, 'iu') }));
const REG = (reg as unknown as { selskaper: RegSelskap[] }).selskaper;
export const ROLLENAVN: Record<Rolle, string> = { kostnad: 'Får kostnaden', marked: 'Får et marked', berort: 'Berøres' };

/** Segmentene et selskap i registeret hører til */
export function segmenterFor(s: { kategori: string; under: string }): string[] {
  return SEGMENTER.filter((g) => g.treff.kategori?.includes(s.kategori) || g.treff.under?.includes(s.under)).map((g) => g.id);
}
const PER_ORGNR = new Map(REG.map((s) => [s.orgnr, { ...s, segmenter: segmenterFor(s) }]));
export const registerSelskap = (orgnr: string) => PER_ORGNR.get(orgnr);

const forsteSetning = (t: string) => (t.match(/^.*?[.!?](?=\s|$)/)?.[0] || t).trim();

export interface Eksempel { orgnr: string; navn: string; logo?: string; segment: string; segmentNavn: string; rolle: Rolle; grunn: string; /** Om-teksten treffer saken direkte */ direkte: boolean }
export interface Eksponering { mekanismer: { id: string; navn: string }[]; segmenter: { id: string; navn: string; rolle: Rolle; grunn: string }[]; eksempler: Eksempel[] }

/** Hvilke segmenter saken treffer, med rolle (kostnad eller marked), og eksempler på virksomheter som bør vurderes */
export function eksponering(tekst: string, { utelat = new Set<string>(), maks = 6 }: { utelat?: Set<string>; maks?: number } = {}): Eksponering {
  const treff = MEK.map((m) => ({ m, n: (tekst.match(m.rx) || []).length })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 2);
  if (!treff.length) return { mekanismer: [], segmenter: [], eksempler: [] };
  const fartoy = FARTOY.filter((f) => f.rx.test(tekst));
  const roller = new Map<string, { rolle: Rolle; grunn: string }>();
  // Et segment regnes bare som berørt når saken også nevner det (mekanismen alene er ikke nok)
  const nevnt = new Set(SEGMENTER.filter((g) => new RegExp(g.ord, 'iu').test(tekst)).map((g) => g.id));
  for (const f of fartoy) if (f.segment) nevnt.add(f.segment); else if (/fartøy|båt|skip|rederi/iu.test(tekst)) nevnt.add('rederi');
  for (const { m } of treff) for (const r of m.roller) if (nevnt.has(r.segment) && !roller.has(r.segment)) roller.set(r.segment, { rolle: r.rolle, grunn: r.grunn });
  // Fiskeflåten nevnt: fiskebåtrederiene får kostnadsrollen i stedet for rederier generelt
  if (fartoy.some((f) => f.segment === 'fiskeri') && roller.has('rederi') && !roller.has('fiskeri')) { roller.set('fiskeri', roller.get('rederi')!); roller.delete('rederi'); }
  const under = fartoy.flatMap((f) => f.under || []);
  const U = univers();
  const segNavn = (id: string) => SEGMENTER.find((g) => g.id === id)?.navn || id;
  const perSegment: Eksempel[][] = [];
  for (const [seg, r] of roller) {
    let kandidater = REG.filter((s) => PER_ORGNR.get(s.orgnr)!.segmenter.includes(seg) && !utelat.has(s.orgnr) && U.per.get(s.orgnr)?.salg !== false);
    // Rederier: smal inn til fartøystypen saken gjelder, når den er nevnt
    if (seg === 'rederi' && under.length) { const smal = kandidater.filter((s) => under.includes(s.under)); if (smal.length) kandidater = smal; }
    const rx = new RegExp(`${treff.map((x) => x.m.re).join('|')}${fartoy.length ? `|${fartoy.map((f) => f.re).join('|')}` : ''}`, 'iu');
    // Uten direkte treff i selskapets egen beskrivelse tas bare det største selskapet i segmentet med
    const alle = kandidater.map((s) => ({ s, direkte: rx.test(s.om), oms: U.per.get(s.orgnr)?.omsetningNok || 0 })).sort((a, b) => Number(b.direkte) - Number(a.direkte) || b.oms - a.oms);
    const rangert = alle.filter((x) => x.direkte).slice(0, 2);
    if (!rangert.length && alle[0]) rangert.push(alle[0]);
    perSegment.push(rangert.map(({ s, direkte }) => ({ orgnr: s.orgnr, navn: s.navn, logo: U.per.get(s.orgnr)?.logo, segment: seg, segmentNavn: segNavn(seg), rolle: r.rolle, direkte,
      grunn: `${forsteSetning(s.om)} ${r.grunn}` })));
  }
  // Fletter segmentene, slik at både kostnads- og markedssiden kommer med
  const eksempler: Eksempel[] = [];
  perSegment.sort((a, b) => Number(!!b[0]?.direkte) - Number(!!a[0]?.direkte));
  for (let i = 0; eksempler.length < maks && perSegment.some((l) => l[i]); i++) for (const l of perSegment) if (l[i] && eksempler.length < maks) eksempler.push(l[i]);
  return {
    mekanismer: treff.map(({ m }) => ({ id: m.id, navn: m.navn })),
    segmenter: [...roller].map(([id, r]) => ({ id, navn: segNavn(id), ...r })),
    eksempler,
  };
}
