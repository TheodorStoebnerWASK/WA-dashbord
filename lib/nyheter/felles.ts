// Felles nyhetsbase for plattformen. Artiklene hentes én gang per kilde i de faste jobbene. Her slås de sammen til én
// rad per artikkel, med fagområdene og virksomhetene den gjelder. Ingen KI, og ingenting hentes ved sidevisning.
import helse from '@/data/nyheter.json';
import maritim from '@/data/maritim/nyheter.json';
import kritisk from '@/data/kritisk/nyheter.json';
import pa from '@/data/pa/nyheter.json';
import tHelse from '@/config/taksonomi.json';
import tMaritim from '@/config/maritim/taksonomi.json';
import tKritisk from '@/config/kritisk/taksonomi.json';
import { vaskTekst } from '@/scripts/lib/klassifiser.mjs';
import { KILDER, KILDER_PER_SEKTOR } from '@/scripts/lib/nyheter.mjs';
import { fasteSelskaper } from '../intern/lager';
import type { InternSektor } from '../intern/typer';
import { lagNavnesok } from './navn';
import { lagOrdtreff } from './ordtreff';

interface Raa { k: string; t: string; i?: string; d: string; kat?: string | null; tem?: string[]; p?: unknown }
export interface FellesNyhet {
  url: string; tittel: string; ingress?: string; dato: string; kilde: string; betalt?: boolean;
  /** Andre medier med samme artikkel. Regionavisene deler mange saker. */
  ogsa?: string[];
  /** Fagområdene artikkelen gjelder. «fra» er området kilden hører til. */
  omrader: InternSektor[]; fra: InternSektor;
  virksomheter: { orgnr?: string; navn: string; logo?: string; nokler: Partial<Record<InternSektor, string>> }[];
}

const KILDENAVN = new Map([...KILDER, ...Object.values(KILDER_PER_SEKTOR).flat()].map((k) => [k.id, k.navn]));
/** Sektorord som ofte betyr noe annet i vanlig språk («havner på», «på vei til»). De må følges av et annet sektorord. */
const TVETYDIG = new Set(['vei', 'havn', 'havne', 'havner', 'hamn', 'beredskap', 'infrastruktur', 'laks', 'skip', 'torsk']);
const sikre = (l: Set<string>) => [...l].some((o) => !TVETYDIG.has(o.replace(/\\b|\*/g, '')));
const gjelder = (treff: (t: string) => Set<string>, tittel: string, alt: string) => { if (sikre(treff(tittel))) return true; const t = treff(alt); return t.size > 1 && sikre(t); };
const REKKE: InternSektor[] = ['helse', 'maritim', 'kritisk', 'pa'];
/** Samme artikkel med ulik sporing eller skråstrek til slutt er én artikkel. */
const nokkelFor = (url: string) => { try { const u = new URL(url); u.hash = ''; for (const k of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/.test(k)) u.searchParams.delete(k); return u.href.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, ''); } catch { return url; } };

let BASE: FellesNyhet[] | null = null;
export function fellesNyheter(): FellesNyhet[] {
  if (BASE) return BASE;
  const regler = ([['helse', tHelse], ['maritim', tMaritim], ['kritisk', tKritisk]] as const).map(([s, t]) => [s as InternSektor, lagOrdtreff((t as { sektorord?: string[]; helseord?: string[] }).sektorord || (t as { helseord?: string[] }).helseord || [])] as const);
  const sok = lagNavnesok(fasteSelskaper(), new Set([...KILDENAVN.values()].map((k) => k.toLowerCase())));
  const per = new Map<string, FellesNyhet>();
  const kilder: [InternSektor, Record<string, Raa>][] = [['helse', helse as Record<string, Raa>], ['maritim', maritim as Record<string, Raa>], ['kritisk', kritisk as Record<string, Raa>], ['pa', pa as Record<string, Raa>]];
  for (const [sektor, d] of kilder) for (const [url, n] of Object.entries(d)) {
    if (!n.t) continue;
    const id = nokkelFor(url);
    const har = per.get(id);
    if (har) { if (!har.omrader.includes(sektor)) har.omrader.push(sektor); continue; }
    const tekst = `${n.t}. ${n.i || ''}`;
    const tittel = vaskTekst(n.t).toLowerCase(), alt = `${tittel}. ${vaskTekst(n.i).toLowerCase()}`;
    const omrader = new Set<InternSektor>([sektor]);
    // Riksmediene dekker alle fagområdene. Sektorordet må stå i tittelen, eller to ulike sektorord i teksten:
    // ett ord i en ingress er ofte tilfeldig.
    for (const [s, treff] of regler) if (s !== sektor && (gjelder(treff, tittel, alt) || (s === 'helse' && n.kat === 'helse' && treff(alt).size))) omrader.add(s);
    per.set(id, {
      url, tittel: n.t, ingress: n.i?.replace(/\s*(Les mer|Les også|Les saken)\.?\s*$/i, '') || undefined, dato: n.d, kilde: KILDENAVN.get(n.k) || n.k, betalt: n.p ? true : undefined,
      omrader: REKKE.filter((s) => omrader.has(s)), fra: sektor,
      virksomheter: sok.finn(tekst).slice(0, 6).map(({ orgnr, navn, logo, nokler }) => ({ orgnr, navn, logo, nokler })),
    });
  }
  const ut: FellesNyhet[] = [];
  const perTittel = new Map<string, FellesNyhet>();
  for (const n of [...per.values()].sort((a, b) => b.dato.localeCompare(a.dato))) {
    const t = n.tittel.toLowerCase().replace(/[^\p{L}\d]+/gu, ' ').trim();
    const lik = t.length > 25 ? perTittel.get(t) : undefined;
    if (lik && Date.parse(lik.dato) - Date.parse(n.dato) < 3 * 864e5) {
      if (n.kilde !== lik.kilde && !lik.ogsa?.includes(n.kilde)) (lik.ogsa ||= []).push(n.kilde);
      for (const s of n.omrader) if (!lik.omrader.includes(s)) lik.omrader = REKKE.filter((x) => x === s || lik.omrader.includes(x));
      continue;
    }
    ut.push(n); perTittel.set(t, n);
  }
  return (BASE = ut);
}
export const nyhetskilder = () => [...KILDENAVN.values()].sort((a, b) => a.localeCompare(b, 'nb'));
