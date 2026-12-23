// Leser casebanken (PowerPoint, ett lysbilde per case) og deler teksten i utfordring, tiltak, suksessfaktorer og resultater.
// Teksten brukes ordrett. Tall som ikke er fylt ut («XX»), tas ikke med. Innholdet ligger bare i det private lageret.
import type { InternSektor, Tjeneste } from './typer';

export interface Case {
  id: string; tittel: string; sektor?: InternSektor; /** Virksomhetens id når den står i registeret */ kunde?: string; kundeNavn?: string;
  ingress?: string; utfordring?: string; tiltak: { navn: string; tekst: string }[]; nokler: string[]; resultater: { tall: string; tekst: string }[];
  /** Resultatene var ikke fylt ut i presentasjonen */
  mangler?: boolean; tjenester?: string[]; av?: string; dato?: string;
  /** Utdatert. Vises bare i arkivet, og foreslås ikke. */
  arkivert?: true; historikk?: { dato: string; av: string; hva: string; innlogget?: true }[];
  /** Casebeskrivelse som er skrevet på en tjeneste. Vises samlet med casebanken, men endres på tjenesten. */
  fraTjeneste?: { id: string; navn: string; url?: string };
}
export type NyCase = Omit<Case, 'id' | 'av' | 'dato' | 'arkivert' | 'historikk' | 'fraTjeneste'>;
/** Casebanken og casebeskrivelsene på tjenestene i én liste, uten de arkiverte */
export const alleCaser = (caser: Case[], tjenester: Pick<Tjeneste, 'id' | 'navn' | 'lenker'>[], navn: (kunde: string) => string | undefined): Case[] => [...caser.filter((c) => !c.arkivert),
  ...tjenester.flatMap((t) => t.lenker.filter((x) => x.type === 'case' && !caser.some((c) => c.tittel.toLowerCase() === x.tittel.toLowerCase())).map((x): Case => ({ id: `${t.id}:${x.id}`, tittel: x.tittel, kunde: x.kunde, kundeNavn: x.kunde && navn(x.kunde), ingress: x.tekst, tiltak: [], nokler: [], resultater: [], tjenester: [t.id], fraTjeneste: { id: t.id, navn: t.navn, url: x.url } })))];
interface Zip { file(n: string): { async(t: 'string'): Promise<string> } | null }

const tegn = (t: string) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([\da-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x)).replace(/&amp;/g, '&');
const avsnitt = (sp: string) => [...sp.matchAll(/<a:p>[\s\S]*?<\/a:p>/g)].map(([p]) => tegn([...p.matchAll(/<a:t>([^<]*)<\/a:t>|<a:br\b/g)].map((m) => m[1] ?? ' ').join('')).replace(/[\s\u00a0]+/g, ' ').trim()).filter(Boolean);
const OMRADE: [InternSektor, RegExp][] = [['helse', /WA Helse/i], ['maritim', /WA Maritim/i], ['kritisk', /WA Kritisk/i], ['pa', /WA (?:Public Affairs|PA)(?![\wæøå])/i]];

/** Tekstboksene på ett lysbilde, i rekkefølge. Gir null når lysbildet ikke er en case. */
export function tolkCase(tittel: string, bokser: string[][], sektor?: InternSektor): NyCase | null {
  const finn = (r: RegExp) => bokser.findIndex((b) => b.length === 1 && r.test(b[0]));
  const u = finn(/^utfordringen$/i), n = finn(/^nøkkelen til suksess$/i), r = finn(/^resultate(?:t|ne)$/i), forst = bokser.findIndex((b) => /^0?1$/.test(b[0]));
  if (!tittel || u < 0 || r < 0) return null;
  const tekst = (l: string[][]) => l.map((b) => b.join(' ')).join(' ') || undefined;
  const slutt = n > 0 ? n : r, tiltak = forst < 0 ? [] : bokser.slice(forst, slutt).filter((b) => !/^\d{1,2}$/.test(b[0])).map(([navn, ...t]) => ({ navn, tekst: t.join(' ') }));
  // Bildeteksten står sist i listen. Den er en hel setning, det er ikke punktene
  const nokler = n < 0 ? [] : bokser.slice(n + 1, r).map((b) => b.join(' ')).filter((x) => !/[.»!?]$/.test(x));
  const par = bokser.slice(r + 1).map((b) => b.join(' ')), alle: { tall: string; tekst: string }[] = [];
  for (let i = 0; i + 1 < par.length; i += 2) alle.push({ tall: par[i], tekst: par[i + 1] });
  const resultater = alle.filter((x) => !/(?<![A-ZÆØÅ])XX(?![A-ZÆØÅ])/.test(`${x.tall} ${x.tekst}`));
  // Overskriften over tiltakene («Slik …») er bare en ledetekst
  const midt = bokser.slice(u + 1, forst < 0 ? slutt : forst), utfordring = tekst(midt.length > 1 ? midt.slice(0, -1) : midt);
  return { tittel, sektor, ingress: tekst(bokser.slice(0, u)), utfordring, tiltak, nokler, resultater, mangler: resultater.length < alle.length || undefined };
}
export async function lesCasebank(zip: Zip): Promise<NyCase[]> {
  const ut: NyCase[] = []; let sektor: InternSektor | undefined;
  for (let i = 1; i <= 300; i++) {
    const f = zip.file(`ppt/slides/slide${i}.xml`);
    if (!f) break;
    const former = [...(await f.async('string')).matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map(([sp]) => ({ type: sp.match(/<p:ph\b[^>]*\btype="(\w+)"/)?.[1] || '', a: avsnitt(sp) })).filter((x) => x.a.length && !['dt', 'sldNum', 'ftr'].includes(x.type));
    const tittel = former.find((x) => /title$/i.test(x.type) && x.type !== 'subTitle')?.a.join(' ') || '';
    const c = tolkCase(tittel, former.filter((x) => !/title$/i.test(x.type)).map((x) => x.a), sektor);
    if (c) ut.push(c); else if (/casebank/i.test(tittel)) sektor = OMRADE.find(([, r]) => r.test(tittel))?.[0];
  }
  return ut;
}
export const casetekst = (c: NyCase) => [c.tittel, c.kundeNavn, c.ingress, c.utfordring, ...c.tiltak.flatMap((t) => [t.navn, t.tekst]), ...c.nokler].filter(Boolean).join('\n');
/** Casen som ren tekst til tilbud og e-post. */
export const tilUtklipp = (c: NyCase) => [c.tittel, c.ingress, c.utfordring && `Utfordringen\n${c.utfordring}`, c.tiltak.length && `Slik gjorde vi det\n${c.tiltak.map((t) => `– ${t.navn}: ${t.tekst}`).join('\n')}`, c.resultater.length && `Resultatet\n${c.resultater.map((r) => `– ${r.tall} ${r.tekst}`).join('\n')}`].filter(Boolean).join('\n\n');

/** Caser som ligner på behovet, med grunnen til hver. Samme kunde først, deretter bransje, tjenester og fagområde. */
export function relevanteCaser(caser: Case[], b: { kunde?: { id: string; navn: string; bransje?: string; tidligere?: string[] }; bransjeFor: (id: string) => string | undefined; tjenester: string[]; sektor?: string; navnFor: (t: string) => string }): { c: Case; grunner: string[] }[] {
  return caser.map((c) => {
    const grunner: string[] = []; let vekt = 0;
    if (b.kunde && c.kunde && (c.kunde === b.kunde.id || b.kunde.tidligere?.includes(c.kunde))) { vekt += 10; grunner.push('Samme kunde'); }
    else if (b.kunde?.bransje && c.kunde && b.bransjeFor(c.kunde) === b.kunde.bransje) { vekt += 4; grunner.push(`Samme bransje: ${b.kunde.bransje}`); }
    const t = (c.tjenester || []).filter((x) => b.tjenester.includes(x));
    if (t.length) { vekt += 2 * t.length; grunner.push(t.map(b.navnFor).join(', ')); }
    if (b.sektor && c.sektor === b.sektor) { vekt += 1; grunner.push('Samme fagområde'); }
    return { c, grunner, vekt };
  }).filter((x) => x.vekt > 0).sort((x, y) => y.vekt - x.vekt || x.c.tittel.localeCompare(y.c.tittel, 'nb'));
}
