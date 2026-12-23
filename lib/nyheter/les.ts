// Leser den ferdig sammenslåtte nyhetslisten. Den lages én gang ved bygging (scripts/nyheter-bygg.ts) av de samme lagrede
// artiklene, slik at ingen side venter på klassifisering. Filene er delt etter hvilke fagområder artiklene gjelder,
// så bare områdene det spørres etter leses. Mangler filene, som i utviklingsmodus, beregnes listen her.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import type { InternSektor } from '../intern/typer';
import type { FellesNyhet } from './felles';

export const MAPPE = path.join(process.cwd(), 'generert', 'nyheter');
export type Rad = FellesNyhet & { nr: number };
/** «deler» er antall artikler per kombinasjon av fagområder. «siste» er de nyeste artiklene fra alle. */
export interface Indeks { deler: Record<string, number>; siste: Rad[]; kilder: string[] }
export const delFor = (n: Pick<FellesNyhet, 'omrader'>) => n.omrader.join('-');
const SISTE = 400;
export function delOpp(alle: FellesNyhet[], kilder: string[]): { indeks: Indeks; deler: Record<string, Rad[]> } {
  const deler: Record<string, Rad[]> = {};
  const rader = alle.map((n, nr) => ({ ...n, nr }));
  for (const n of rader) (deler[delFor(n)] ||= []).push(n);
  return { indeks: { deler: Object.fromEntries(Object.entries(deler).map(([k, l]) => [k, l.length])), siste: rader.slice(0, SISTE), kilder }, deler };
}

let beregnet: Promise<ReturnType<typeof delOpp>> | undefined;
const beregn = () => (beregnet ||= import('./felles').then((m) => delOpp(m.fellesNyheter(), m.nyhetskilder())));
let INDEKS: Promise<Indeks> | undefined;
const DELER = new Map<string, Promise<Rad[]>>();
const json = async <T,>(fil: string) => JSON.parse(await readFile(path.join(MAPPE, `${fil}.json`), 'utf8')) as T;
const lesIndeks = () => (INDEKS ||= json<Indeks>('indeks').catch(async () => (await beregn()).indeks));
const lesDel = (d: string) => { let x = DELER.get(d); if (!x) DELER.set(d, (x = json<Rad[]>(d).catch(async () => (await beregn()).deler[d] || []))); return x; };
const gjelder = (d: string, omrader: InternSektor[]) => d.split('-').some((s) => omrader.includes(s as InternSektor));

/** Alle artikler som gjelder minst ett av områdene, nyeste først. */
export async function lesNyheter(omrader: InternSektor[]): Promise<Rad[]> {
  const deler = Object.keys((await lesIndeks()).deler).filter((d) => gjelder(d, omrader));
  return (await Promise.all(deler.map(lesDel))).flat().sort((a, b) => a.nr - b.nr);
}
/** De første artiklene uten filter. Leser bare indeksen når de finnes der. */
export async function lesNyeste(omrader: InternSektor[], fra: number, til: number): Promise<{ antall: number; liste: Rad[] }> {
  const i = await lesIndeks();
  const antall = Object.entries(i.deler).reduce((a, [d, n]) => a + (gjelder(d, omrader) ? n : 0), 0);
  const treff = i.siste.filter((n) => n.omrader.some((s) => omrader.includes(s)));
  return { antall, liste: (treff.length >= Math.min(til, antall) ? treff : await lesNyheter(omrader)).slice(fra, til) };
}
export const lesKilder = async () => (await lesIndeks()).kilder;
