// Leser en timeliste (Excel eller CSV) og samler den til hvem som har jobbet for hvilken kunde, med hva og når.
// Filen leses i nettleseren. Timene brukes bare til å velge ut linjer, og lagres ikke.
import { lesArkene, type Zip } from '../xlsx';

export type Celle = string | number | undefined;
export const KOLONNER = [
  { id: 'ansatt', navn: 'Ansatt', treff: [/^(ansatt|medarbeider|ansattnavn|navn på ansatt|employee)$/, /ansatt|medarbeider|employee/] },
  { id: 'kunde', navn: 'Kunde', treff: [/^(kunde|kundenavn|customer)$/, /kunde|customer/] },
  { id: 'prosjekt', navn: 'Prosjekt', treff: [/^(prosjekt|prosjektnavn|project)$/, /prosjekt|project/] },
  { id: 'dato', navn: 'Dato', treff: [/^(dato|date)$/, /dato|date|måned|periode|^år$/] },
  { id: 'timer', navn: 'Timer', treff: [/^(timer|antall timer|hours)$/, /timer|hours|^antall$/] },
] as const;
export type KolonneId = (typeof KOLONNER)[number]['id'];
export type Valg = Partial<Record<KolonneId, number>>;
const IKKE = /nummer|(?:^|[\s.])nr\b|\bid\b|leder|ansvarlig|kategori|sats|type|gruppe|avdeling/;
const t = (c: Celle) => (c == null ? '' : String(c)).replace(/[\s\u00a0]+/g, ' ').trim();

export interface Tabell { kolonner: string[]; rader: Celle[][]; valg: Valg }
/** Finner overskriftsraden og foreslår kolonner. Brukeren kan endre valget. */
export function finnTabell(alle: Celle[][]): Tabell | null {
  for (let i = 0; i < Math.min(alle.length, 40); i++) {
    const kolonner = Array.from(alle[i], t), navn = kolonner.map((x) => x.toLowerCase());
    const valg: Valg = {};
    for (const k of KOLONNER) for (const r of k.treff) if (valg[k.id] == null) { const j = navn.findIndex((n, x) => r.test(n) && !IKKE.test(n) && !Object.values(valg).includes(x)); if (j >= 0) valg[k.id] = j; }
    if (valg.ansatt != null && (valg.kunde != null || valg.prosjekt != null)) return { kolonner, rader: alle.slice(i + 1), valg };
  }
  return null;
}
const kolNr = (b: string) => [...b].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
/** Første ark som har en overskriftsrad med ansatt og kunde eller prosjekt. */
export async function lesExcel(zip: Zip): Promise<Tabell | null> {
  for (const a of await lesArkene(zip)) {
    const rader: Celle[][] = [];
    for (const [k, v] of Object.entries(await a.celler())) { const [, b, n] = /^([A-Z]+)(\d+)$/.exec(k)!; (rader[Number(n) - 1] ||= [])[kolNr(b)] = v; }
    const tab = finnTabell(Array.from(rader, (r) => r || []));
    if (tab) return tab;
  }
  return null;
}
/** CSV med semikolon, komma eller tabulator. Eldre filer uten UTF-8 leses også. */
export function lesCsv(b: Uint8Array): Tabell | null {
  let s: string;
  try { s = new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { s = new TextDecoder('windows-1252').decode(b); }
  const forst = s.slice(0, 5000), skille = [';', '\t', ','].sort((x, y) => forst.split(y).length - forst.split(x).length)[0];
  const rader: Celle[][] = [[]]; let felt = '', sitat = false;
  const slutt = () => { rader[rader.length - 1].push(felt); felt = ''; };
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (sitat) { if (c !== '"') felt += c; else if (s[i + 1] === '"') { felt += '"'; i++; } else sitat = false; }
    else if (c === '"' && !felt.trim()) { sitat = true; felt = ''; }
    else if (c === skille) slutt();
    else if (c === '\n') { slutt(); rader.push([]); }
    else if (c !== '\r') felt += c;
  }
  slutt();
  return finnTabell(rader);
}

const arstall = (c: Celle) => {
  const n = typeof c === 'number' ? c : /^\d{5}$/.test(t(c)) ? Number(c) : NaN;
  if (n > 30000 && n < 80000) return new Date(Math.round((n - 25569) * 864e5)).toISOString().slice(0, 4);
  return /(?<!\d)((?:19|20)\d\d)(?!\d)/.exec(t(c))?.[1] || (/(?<!\d)\d{1,2}[./]\d{1,2}[./](\d\d)(?!\d)/.exec(t(c)) || []).slice(1).map((x) => `20${x}`)[0];
};
const tall = (c: Celle) => { if (typeof c === 'number') return c; const n = Number(t(c).replace(/\s/g, '').replace(',', '.')); return t(c) && Number.isFinite(n) ? n : 0; };

export interface Linje { ansatt: string; kunde: string; prosjekt: string; fra?: string; til?: string; timer?: number }
/** Én linje per ansatt, kunde og prosjekt. Rader uten ansatt eller kunde, som summer og internt arbeid, er ikke med. */
export function samleTimer(tab: Tabell, valg: Valg): Linje[] {
  // Tripletex kan sette nummer foran navnet. Det tas bort når hele kolonnen er slik, så «24SevenOffice» beholdes.
  const kol = (id: KolonneId) => { const j = valg[id]; if (j == null) return () => ''; const l = tab.rader.map((r) => t(r[j])).filter(Boolean), nr = l.length > 0 && l.every((x) => /^\d+[\s:.–-]+\S/.test(x)); return (r: Celle[]) => (nr ? t(r[j]).replace(/^\d+[\s:.–-]+/, '') : t(r[j])); };
  const ansatt = kol('ansatt'), kunde = kol('kunde'), prosjekt = kol('prosjekt'), m = new Map<string, Linje>();
  for (const r of tab.rader) {
    const a = ansatt(r), p = prosjekt(r), k = valg.kunde == null ? p : kunde(r);
    if (!a || !k || /^(sum|total)/i.test(a) || /^(sum|totalt?)(?:$|[ :])/i.test(k)) continue;
    const n = [a, k, p].join('\n').toLowerCase(), x = m.get(n) || { ansatt: a, kunde: k, prosjekt: valg.kunde == null ? '' : p, ...(valg.timer == null ? {} : { timer: 0 }) };
    const ar = valg.dato == null ? undefined : arstall(r[valg.dato]);
    if (ar) { if (!x.fra || ar < x.fra) x.fra = ar; if (!x.til || ar > x.til) x.til = ar; }
    if (valg.timer != null) x.timer! += tall(r[valg.timer]);
    m.set(n, x);
  }
  return [...m.values()];
}
/** Samme person når første og siste navn er like. «Etternavn, Fornavn» snus. Bare fornavn holder ikke. */
export function finnAnsatt<T extends { fullt: string }>(liste: T[], navn: string): T | undefined {
  const ledd = (n: string) => { const [a, b] = n.split(','); const l = (b ? `${b} ${a}` : n).toLowerCase().trim().split(/\s+/); return l.length > 1 ? `${l[0]} ${l[l.length - 1]}` : ''; };
  const x = ledd(navn), treff = x ? liste.filter((r) => ledd(r.fullt) === x) : [];
  return treff.length === 1 ? treff[0] : undefined;
}
