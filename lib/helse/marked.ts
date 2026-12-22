// Vurdering av regnskapstall i markedsoversikten: hvilke tall som er sammenlignbare, når endring kan beregnes, og hvilke
// forbehold som gjelder. Reglene er generelle og bygger på feltene i Regnskapsregisteret (periode, valuta, foretaksform).
import type { MarkedData, Regnskap, Selskap } from '../types';
import { offisiellKurs, tilNok } from '../valuta';

export interface Regnskapsvurdering {
  /** Siste pålitelige regnskapsår */
  r?: Regnskap;
  omsetning: number | null; resultat: number | null; margin: number | null;
  /** Endring i omsetning fra året før i prosent, eller grunnen til at den ikke er beregnet */
  endring: number | null; endringGrunn?: string;
  forbehold: string[];
  /** Kan tas med i samlet omsetning for sektoren */
  iSum: boolean;
}

const dager = (r: Regnskap) => (r.fra && r.til ? Math.round((Date.parse(r.til) - Date.parse(r.fra)) / 864e5) + 1 : 365);
const helt = (r: Regnskap) => { const d = dager(r); return d >= 350 && d <= 380; };
const d = (iso: string) => new Date(iso).toLocaleDateString('nb-NO', { day: 'numeric', month: 'short', year: 'numeric' });
const kalender = (r: Regnskap) => !r.til || r.til.endsWith('12-31');

/** År der beløpene trolig er ført i tusen: om lag 1000 ganger lavere enn et naboår, både for omsetning og lønn. */
export function troligTusen(alle: Regnskap[]) {
  const ut = new Set<number>();
  for (let i = 0; i < alle.length; i++) {
    for (const n of [alle[i - 1], alle[i + 1]]) {
      const r = alle[i];
      if (!n || n.valuta !== r.valuta || !r.omsetning || !n.omsetning || n.omsetning < 5e6) continue;
      const lav = (a?: number | null, b?: number | null) => !a || !b || Math.abs(b / a) > 300;
      if (n.omsetning / r.omsetning > 300 && lav(r.lonn, n.lonn) && lav(r.resultat, n.resultat)) ut.add(r.aar);
    }
  }
  return ut;
}

export function vurderRegnskap(s: Selskap): Regnskapsvurdering {
  const alle = s.regnskap || [];
  const tusen = troligTusen(alle);
  const i = alle.findIndex((x) => !tusen.has(x.aar));
  const r = i < 0 ? undefined : alle[i];
  const f: string[] = [];
  const tom = { omsetning: null, resultat: null, margin: null, endring: null, forbehold: f, iSum: false };
  if (!r) return tom;
  const omsetning = tilNok(r.omsetning, r.valuta, r.aar);
  const resultat = tilNok(r.resultat, r.valuta, r.aar);
  const margin = r.omsetning && r.driftsresultat != null && r.omsetning >= 1e6 ? (100 * r.driftsresultat) / r.omsetning : null;

  let endring: number | null = null; let grunn: string | undefined;
  const p = alle[i + 1];
  if (r.omsetning == null) grunn = 'Omsetning er ikke oppgitt';
  else if (!p || p.omsetning == null) grunn = 'Mangler sammenligningsår';
  else if (tusen.has(p.aar)) grunn = `Regnskapet for ${p.aar} er trolig ført i tusen kroner`;
  else if (r.aar - p.aar !== 1) grunn = `Forrige regnskap gjelder ${p.aar}`;
  else if (!helt(r) || !helt(p)) grunn = 'Regnskapsperiodene er ulikt lange';
  else if (r.valuta !== p.valuta) grunn = `Regnskapsvalutaen er endret fra ${p.valuta} til ${r.valuta}`;
  else if (p.omsetning < 1e6) grunn = `Omsetningen i ${p.aar} var under 1 million`;
  else endring = (r.omsetning / p.omsetning - 1) * 100;

  if (r.valuta !== 'NOK') f.push(`Regnskapet er ført i ${r.valuta} og regnet om til kroner med ${offisiellKurs(r.valuta, r.aar) ? `Norges Banks årsgjennomsnitt for ${r.aar}` : 'omtrentlig kurs'}.`);
  if (s.form === 'NUF') f.push(r.valuta !== 'NOK'
    ? 'Norsk avdeling av utenlandsk foretak. Regnskapet gjelder hele det utenlandske selskapet, ikke bare Norge.'
    : 'Norsk avdeling av utenlandsk foretak. Regnskapet kan omfatte virksomhet utenfor Norge.');
  if (!helt(r)) f.push(`Regnskapsperioden er ${d(r.fra!)} til ${d(r.til!)}.`);
  else if (!kalender(r)) f.push(`Avvikende regnskapsår, avsluttet ${d(r.til!)}.`);
  if (s.bred) f.push(`${s.bred}. Omsetningen er derfor ikke bare helseomsetning.`);
  if (/^(21|26\.6|32\.5)/.test(s.bransje || '')) f.push('Produksjonsvirksomhet. Omsetningen kan omfatte eksport og viser ikke salget i Norge.');
  if (s.konsernregnskap?.length) f.push('Morselskap med eget konsernregnskap. Tallene her gjelder bare selskapet.');
  if (endring !== null && (endring > 100 || endring < -50)) f.push('Stor endring i omsetning. Den kan skyldes fusjon, fisjon eller endret virksomhet.');
  if (i > 0) f.push(`Regnskapet for ${alle[0].aar} er trolig ført i tusen kroner og er utelatt.`);
  const iAar = new Date().getFullYear();
  return { r, omsetning, resultat, margin, endring, endringGrunn: grunn, forbehold: f,
    iSum: omsetning != null && !s.bred && !(s.form === 'NUF' && r.valuta !== 'NOK') && r.aar >= iAar - 3 };
}

export interface Sektorsum { id: string; navn: string; antall: number; ansatte: number; medAnsatte: number; omsetning: number; medOmsetning: number; nok: boolean; grupper: [string, number][] }
export function sektorsummer(marked: MarkedData, v: Map<string, Regnskapsvurdering>): Sektorsum[] {
  return marked.sektorer.map((sek) => {
    const l = marked.selskaper.filter((s) => s.sektor === sek.id);
    const med = l.filter((s) => v.get(s.nokkel)?.iSum);
    const ans = l.filter((s) => s.ansatte != null && !s.bred);
    const g = new Map<string, number>();
    for (const s of l) if (s.gruppe) g.set(s.gruppe, (g.get(s.gruppe) || 0) + 1);
    return { id: sek.id, navn: sek.navn, antall: l.length, ansatte: ans.reduce((a, s) => a + s.ansatte!, 0), medAnsatte: ans.length,
      omsetning: med.reduce((a, s) => a + v.get(s.nokkel)!.omsetning!, 0), medOmsetning: med.length,
      // Samlet omsetning vises bare når minst halvparten av virksomhetene har sammenlignbare tall
      nok: med.length >= 3 && med.length / l.length >= 0.5, grupper: [...g].sort((a, b) => b[1] - a[1]) };
  });
}

/** Organisasjoner er med i registeret, men holdes utenfor økonomiske sammenligninger av selskaper. */
export const erOrganisasjon = (s: Selskap) => s.sektor === 'organisasjoner';

/** 1 135 275 404 → «1,1 mrd.», 24 547 212 → «25 mill.» */
export function belop(n: number | null | undefined) {
  if (n == null) return 'Mangler data';
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toLocaleString('nb-NO', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} mrd.`;
  return `${(n / 1e6).toLocaleString('nb-NO', { maximumFractionDigits: a < 1e7 ? 1 : 0 })} mill.`;
}

/** Sektorer fra den gamle inndelingen, for selskaper teamet har lagt til selv. */
const GAMMEL: [RegExp, string][] = [[/tann/i, 'tannhelse'], [/trening/i, 'trening'], [/forsikring/i, 'forsikring']];
export function nySektor(s: Selskap): Selskap {
  if (s.sektor === 'tjenester' && /^(47\.73|46\.46)/.test(s.bransje || '')) return { ...s, sektor: 'apotek' };
  if (s.sektor !== 'andre') return s;
  const tekst = `${s.gruppe || ''} ${s.bransje || ''}`;
  return { ...s, sektor: GAMMEL.find(([rx]) => rx.test(tekst))?.[1] || 'tjenester' };
}
