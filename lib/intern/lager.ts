// WA Intern: privat lagring (Vercel Blob eller Supabase, som kunderegistrene) og oppslag i selskapsregistrene.
import helseMarked from '@/data/marked.json';
import maritimCfg from '@/config/maritim/selskaper.json';
import kritiskCfg from '@/config/kritisk/selskaper.json';
import maritimTall from '@/data/maritim/marked.json';
import kritiskTall from '@/data/kritisk/marked.json';
import { univers } from '@/lib/pa/univers';
import { HOVEDNAVN } from '@/lib/radar/sektorer';
import { endreJson, lesJson } from '../blobJson';
import { TESTFIL, sammeNavn } from '../kundeLager';
import { lesEkstra, type EkstraSektor } from '../markedEkstra';
import type { Selskap } from '../types';
import type { Oppslag } from './samle';
import { TOMT_LAGER, type InternLager, type InternSektor } from './typer';

export const INTERN_STI = 'intern/data.json';
const testfil = () => TESTFIL!.replace(/\.json$/, '') + '-intern.json';
const hel = (d: Partial<InternLager> | null): InternLager => ({ ...structuredClone(TOMT_LAGER), ...(d || {}) });

export async function lesIntern(): Promise<InternLager> {
  if (TESTFIL) { const fs = await import('node:fs'); return hel(fs.existsSync(testfil()) ? JSON.parse(fs.readFileSync(testfil(), 'utf8')) : null); }
  return hel((await lesJson<InternLager>(INTERN_STI)).data);
}
export async function endreIntern<R>(f: (d: InternLager) => R): Promise<R> {
  const g = (d: InternLager) => { Object.assign(d, hel(d)); return f(d); };
  if (TESTFIL) { const fs = await import('node:fs'); const d = await lesIntern(); const r = g(d); fs.writeFileSync(testfil(), JSON.stringify(d)); return r; }
  return endreJson<InternLager, R>(INTERN_STI, TOMT_LAGER, g);
}

// ---------- Selskapsregistrene ----------
export interface KatalogRad { orgnr?: string; navn: string; logo?: string; bransje?: string; nokler: Partial<Record<InternSektor, string>> }
interface Katalog { rader: KatalogRad[]; perOrgnr: Map<string, KatalogRad>; perNokkel: Map<string, KatalogRad>; perNavn: Map<string, KatalogRad | null> }
type Cfg = { selskaper: { id: string; navn: string; orgnr?: string }[] };
type Tall = { selskaper: { id: string; logo?: string }[] };

let FAST: KatalogRad[] | null = null;
export function fasteSelskaper(): KatalogRad[] {
  if (FAST) return FAST;
  const per = new Map<string, KatalogRad>();
  const ut: KatalogRad[] = [];
  const legg = (sektor: InternSektor, nokkel: string, navn: string, orgnr?: string, logo?: string, bransje?: string) => {
    const har = orgnr ? per.get(orgnr) : undefined;
    if (har) { har.nokler[sektor] ??= nokkel; har.logo ??= logo; if (sektor === 'pa') har.bransje = bransje || har.bransje; return; }
    const r: KatalogRad = { orgnr, navn, logo, bransje, nokler: { [sektor]: nokkel } };
    ut.push(r); if (orgnr) per.set(orgnr, r);
  };
  for (const s of (helseMarked as unknown as { selskaper: Selskap[] }).selskaper) legg('helse', s.nokkel, s.navn, s.orgnr, s.logo || undefined);
  for (const [sektor, cfg, tall] of [['maritim', maritimCfg, maritimTall], ['kritisk', kritiskCfg, kritiskTall]] as const) {
    const t = new Map((tall as unknown as Tall).selskaper.map((x) => [x.id, x]));
    for (const s of (cfg as unknown as Cfg).selskaper) legg(sektor, s.id, s.navn, s.orgnr, t.get(s.id)?.logo);
  }
  for (const s of univers().liste) legg('pa', s.orgnr, s.navn, s.orgnr, s.logo, HOVEDNAVN[s.hoved[0]]);
  return (FAST = ut);
}
/** Alle kjente selskaper: de faste registrene og det teamet har lagt til. */
export async function katalog(): Promise<Katalog> {
  const rader = fasteSelskaper().map((r) => ({ ...r, nokler: { ...r.nokler } }));
  const perOrgnr = new Map(rader.filter((r) => r.orgnr).map((r) => [r.orgnr!, r]));
  const ekstra = await Promise.all((['helse', 'maritim', 'kritisk'] as EkstraSektor[]).map(async (s) => [s, (await lesEkstra(s).catch(() => ({ data: {} as Record<string, Selskap> }))).data] as const));
  for (const [sektor, d] of ekstra) for (const s of Object.values(d)) {
    const har = s.orgnr ? perOrgnr.get(s.orgnr) : undefined;
    if (har) { har.nokler[sektor] ??= s.nokkel; continue; }
    const r: KatalogRad = { orgnr: s.orgnr, navn: s.navn, logo: s.logo || undefined, nokler: { [sektor]: s.nokkel } };
    rader.push(r); if (s.orgnr) perOrgnr.set(s.orgnr, r);
  }
  const perNokkel = new Map<string, KatalogRad>();
  const perNavn = new Map<string, KatalogRad | null>();
  for (const r of rader) {
    for (const [s, n] of Object.entries(r.nokler)) perNokkel.set(`${s}:${n}`, r);
    const n = sammeNavn(r.navn);
    if (n) perNavn.set(n, perNavn.has(n) ? null : r); // null: navnet passer til flere
  }
  return { rader, perOrgnr, perNokkel, perNavn };
}
export const slaaOppI = (k: Katalog) => (sektor: InternSektor, nokkel: string, navn?: string): Oppslag => {
  const r = k.perNokkel.get(`${sektor}:${nokkel}`) || (/^\d{9}$/.test(nokkel) ? k.perOrgnr.get(nokkel) : undefined);
  if (r) return r;
  if (/^\d{9}$/.test(nokkel)) return { orgnr: nokkel, navn };
  const n = navn || (nokkel.startsWith('egen-') ? nokkel.slice(5).replace(/-/g, ' ') : '');
  return (n && k.perNavn.get(sammeNavn(n))) || { navn };
};
