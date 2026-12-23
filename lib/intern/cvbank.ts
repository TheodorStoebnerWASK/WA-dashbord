// Leser CV-banken (PowerPoint, ett lysbilde per rådgiver) og deler teksten i omtale, fagkompetanse, erfaring, utdanning og
// kundeerfaring. Setningene brukes ordrett. Telefonnumre og e-postadresser tas aldri med. Innholdet ligger bare i det private lageret.
export interface CvPerson {
  navn: string; tittel?: string; omtale?: string; fag: string[]; erfaring?: string; utdanning?: string;
  /** Setninger som navngir kunder. Vises bare for dem som har tilgang til alle fagområdene. */
  kundeerfaring?: string; cv?: string; bekreft: string[];
}
/** Tjenester fagkompetansen tyder på. Forslag som brukeren godkjenner før de lagres. */
const TJENESTE_FAG: [string, RegExp][] = [
  ['public-affairs', /myndighetskontakt|samfunnskontakt|politisk|valgkamp|public affairs/i], ['pr', /(?<![\wæøå])pr(?![\wæøå])|presse|medie/i],
  ['strategisk', /kommunikasjon.*strategi|strategisk (?:kommunikasjon|posisjonering)|budskap/i], ['access', /markedstilgang|markedsadgang|(?<![\wæøå])access/i], ['krise', /krise|beredskap/i],
  ['film', /film|innhold|konsept/i], ['endring', /organisasjonsutvikling|endringsledelse|internkommunikasjon/i], ['arrangement', /event|arrangement/i],
];
export const tjenesterFraFag = (fag: string[]) => TJENESTE_FAG.filter(([, r]) => fag.some((f) => r.test(f))).map(([id]) => id);
interface Zip { file(n: string): { async(t: 'string'): Promise<string> } | null }

const KONTAKT = /[\w.+-]+@[\w-]+\.[\w.]+|(?:\+\d{2}[\s\u00a0]?)?(?:\d[\s\u00a0]?){8,}/;
/** Tar bort setninger og linjer med telefonnummer eller e-post. */
export const utenKontakt = (t?: string) => (t && KONTAKT.test(t) ? setninger(t).filter((s) => !KONTAKT.test(s)).join(' ') || undefined : t);
export const setninger = (t: string) => t.replace(/[\s\u00a0]+/g, ' ').trim().split(/(?<=(?:[a-zæøå0-9)]{3}|[A-ZÆØÅ]{2})[.!?]) (?=[A-ZÆØÅ])/).filter(Boolean);

const entiteter = (t: string) => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([\da-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(Number(x))).replace(/&amp;/g, '&');
const avsnitt = (sp: string) => [...sp.matchAll(/<a:p>[\s\S]*?<\/a:p>/g)].map(([p]) => entiteter([...p.matchAll(/<a:t>([^<]*)<\/a:t>|<a:br\b/g)].map((m) => m[1] ?? ' ').join('')).replace(/[\s\u00a0]+/g, ' ').trim()).filter(Boolean);
/** «SENIORRÅDGIVER OG PARTNER» → «Seniorrådgiver og partner» */
const tittelform = (t: string) => { const l = t.toLocaleLowerCase('nb'); return l.charAt(0).toLocaleUpperCase('nb') + l.slice(1); };

const UTDANNING = /(?<![\wæøå])(?:utdannet|bachelor\w*|master(?:grad\w*|en|studie\w*)?|MSc|årsenhet|årsstudium|lederprogram)(?![\wæøå])/i;
const navngirKunde = (s: string) => { const m = s.match(/kunder|oppdragsgiver\w*|utleid/i); return !!m && /\s[A-ZÆØÅ]/.test(s.slice(m.index! + m[0].length).replace(/Wergeland Apenes/g, '')); };

/** Fordeler avsnittene fra ett lysbilde. */
export function tolkCv(navn: string, tittel: string | undefined, linjer: string[], lenker: string[] = []): CvPerson {
  const i = linjer.findIndex((l) => /^kjernekompetanse$/i.test(l));
  const fag = i < 0 ? [] : linjer.slice(i + 1).join(' · ').split('·').map((x) => x.trim()).filter((x) => x && !KONTAKT.test(x));
  const tekst = (i < 0 ? linjer : linjer.slice(0, i)).filter((l) => !KONTAKT.test(l) && !/^les mer$/i.test(l));
  type Del = 'omtale' | 'erfaring' | 'utdanning' | 'kunder';
  let forrige: Del | '' = '';
  const del: Record<Del, string[]> = { omtale: [], erfaring: [], utdanning: [], kunder: [] };
  tekst.forEach((a, nr) => setninger(a).forEach((s) => {
    // «Her …», «Der …» og «I tillegg …» viser tilbake til setningen foran og følger den
    const hvor: Del = navngirKunde(s) ? 'kunder' : UTDANNING.test(s) ? 'utdanning' : forrige && /^(her|der|i tillegg) /i.test(s) ? forrige : nr === 0 && !/bakgrunn fra|^(tidligere|før) /i.test(s) ? 'omtale' : 'erfaring';
    del[hvor].push(s); forrige = hvor;
  }));
  const t = tittel && tittelform(tittel), bekreft: string[] = [];
  const iTeksten = tekst.join(' ').match(/\ber ((?:senior)?rådgiver|byråleder)(?![\wæøå])/i)?.[1].toLowerCase();
  if (t && iTeksten && t.split(' ')[0].toLowerCase() !== iTeksten) bekreft.push(`Tittelen: CV-en bruker både «${t}» og «${iTeksten}».`);
  // Lenken til den generelle ansattsiden er ikke en CV
  const cv = lenker.find((l) => /^https:\/\/.*\/ansatte\/[^/]+\/?$/.test(l));
  const samle = (l: string[]) => l.join(' ') || undefined;
  return { navn, tittel: t, omtale: samle(del.omtale), fag, erfaring: samle(del.erfaring), utdanning: samle(del.utdanning), kundeerfaring: samle(del.kunder), cv, bekreft };
}

export async function lesCvbank(zip: Zip): Promise<CvPerson[]> {
  const ut: CvPerson[] = [];
  for (let n = 1; n <= 200; n++) {
    const f = zip.file(`ppt/slides/slide${n}.xml`);
    if (!f) break;
    const xml = await f.async('string');
    const former = [...xml.matchAll(/<p:sp>[\s\S]*?<\/p:sp>/g)].map(([sp]) => ({ type: sp.match(/<p:ph\b[^>]*\btype="(\w+)"/)?.[1], navn: sp.match(/<p:cNvPr\b[^>]*\bname="([^"]*)"/)?.[1] || '', a: avsnitt(sp) })).filter((x) => x.a.length);
    const under = former.find((x) => /subtitle/i.test(x.navn) || x.type === 'subTitle'), tittel = former.find((x) => x !== under && (/^title/i.test(x.navn) || /^(ctrT|t)itle$/.test(x.type || '')));
    const rest = former.filter((x) => x !== tittel && x !== under).flatMap((x) => x.a);
    // Forsider og skilleark mangler kompetanselisten
    if (!tittel || !rest.some((l) => /^kjernekompetanse$/i.test(l))) continue;
    const rel = (await zip.file(`ppt/slides/_rels/slide${n}.xml.rels`)?.async('string')) || '';
    ut.push(tolkCv(tittel.a.join(' '), under?.a.join(' '), rest, [...rel.matchAll(/Target="(https:[^"]+)"/g)].map((m) => entiteter(m[1]))));
  }
  return ut;
}
