// Sikkerhetskopi av alt teamet har registrert (kunder, møter, kontakter, notater, pitch og egne selskaper).
// Kopiene lagres privat i det samme Vercel Blob-lageret under sikkerhetskopi/<tidspunkt>/, aldri i repoet.
// Det tas en kopi automatisk første gang dataene leses eller endres hver dag, før noe skrives, og de siste
// 60 kopiene beholdes. Oversikten viser bare antall (selskaper, møter, kontakter, notater), ikke innholdet.
import { copy, list, put, del } from '@vercel/blob';
import { TESTFIL } from './kundeLager';
import { endreJson, lesJson } from './blobJson';
import { filId } from './intern/fil';
import { ALLE_PERSONER } from './team';
import type { KundeInfo } from './types';

const SEKTORFILER = ['kunder/kunder.json', 'kunder/maritim.json', 'kunder/kritisk.json', 'kunder/pa.json', 'kunder/annet.json', 'marked/ekstra.json', 'marked/ekstra-maritim.json', 'marked/ekstra-kritisk.json', 'intern/data.json', 'politikk/team.json', 'politikk/team-maritim.json', 'politikk/team-kritisk.json'];
/** Overvåkingen har én fil per rådgiver, i tillegg til de felles. Kodene (brukere.json) er med i kopien. */
export const FILER = [...SEKTORFILER, ...['delt', 'radar', 'brukere', ...ALLE_PERSONER.map((p) => `bruker-${p.id}`)].map((n) => `overvaking/${n}.json`)];
/** Registrene en administrator kan tilbakestille fra Administrasjon. */
export const GJENOPPRETTES: Record<string, string> = { 'kunder/kunder.json': 'Kunder i WA Helse', 'kunder/maritim.json': 'Kunder i WA Maritim', 'kunder/kritisk.json': 'Kunder i WA Kritisk infrastruktur', 'kunder/pa.json': 'Kunder i WA Public Affairs', 'kunder/annet.json': 'Kunder utenfor fagområdene', 'intern/data.json': 'Oppdrag, rådgivere, caser og Arendalsuka' };
const PREFIKS = 'sikkerhetskopi/';
const BEHOLD = 60;

export interface Telling { selskaper: number; medStatus: number; medAnsvarlig: number; moter: number; kontakter: number; notater: number; egne: number }
export interface Kopi { id: string; tidspunkt: string; grunn?: string; filer: Record<string, Telling | { selskaper: number }> }

/** Antall registreringer i én kundefil. */
export function tell(data: Record<string, KundeInfo> | null): Telling {
  const v = Object.entries(data || {});
  return {
    selskaper: v.length,
    medStatus: v.filter(([, k]) => k.status).length,
    medAnsvarlig: v.filter(([, k]) => k.ansvarlig).length,
    moter: v.reduce((a, [, k]) => a + (k.moter?.length || 0), 0),
    kontakter: v.reduce((a, [, k]) => a + (k.kontakter?.length || 0), 0),
    notater: v.reduce((a, [, k]) => a + (k.notater?.length || 0), 0),
    egne: v.filter(([n]) => n.startsWith('egen-')).length,
  };
}

/** Leser fra lageret som er i bruk (Blob eller Supabase). Kopiene lagres alltid i Blob, adskilt fra Supabase. */
async function lesRaa(sti: string): Promise<string | null> {
  const { data } = await lesJson<unknown>(sti).catch(() => ({ data: null }));
  return data == null ? null : JSON.stringify(data);
}

// Bare ved lokal testing: samme filnavn som kundeLager og intern/lager bruker
const testfil = (f: string) => (f === 'kunder/kunder.json' ? TESTFIL! : TESTFIL!.replace(/\.json$/, `-${f === 'intern/data.json' ? 'intern' : f.replace(/^kunder\/|\.json$/g, '')}.json`));

/** Tar en full kopi nå. Returnerer oversikten over hva som ble kopiert. */
export async function taKopi(grunn: string): Promise<Kopi> {
  const tidspunkt = new Date().toISOString();
  const id = tidspunkt.replace(/[:.]/g, '-');
  const kopi: Kopi = { id, tidspunkt, grunn, filer: {} };
  if (TESTFIL) {
    const fs = await import('node:fs');
    for (const f of Object.keys(GJENOPPRETTES)) if (fs.existsSync(testfil(f))) {
      fs.copyFileSync(testfil(f), `${testfil(f)}.kopi-${id}`);
      kopi.filer[f] = f.startsWith('kunder/') ? tell(JSON.parse(fs.readFileSync(testfil(f), 'utf8'))) : { selskaper: 0 };
    }
    fs.writeFileSync(`${TESTFIL}.oversikt-${id}`, JSON.stringify(kopi));
    return kopi;
  }
  for (const f of FILER) {
    const tekst = await lesRaa(f);
    if (tekst == null) continue;
    await put(`${PREFIKS}${id}/${f}`, tekst, { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'application/json' });
    const data = JSON.parse(tekst);
    kopi.filer[f] = f.startsWith('kunder/') ? tell(data) : { selskaper: Object.keys(data || {}).length };
  }
  await put(`${PREFIKS}${id}/oversikt.json`, JSON.stringify(kopi), { access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json' });
  return kopi;
}

/** Alle kopiene, nyeste først (bare oversikten, ikke innholdet). */
export async function kopier(): Promise<Kopi[]> {
  if (TESTFIL) {
    const fs = await import('node:fs'), path = await import('node:path'), dir = path.dirname(TESTFIL), start = `${path.basename(TESTFIL)}.oversikt-`;
    return fs.readdirSync(dir).filter((x) => x.startsWith(start)).map((x) => JSON.parse(fs.readFileSync(path.join(dir, x), 'utf8')) as Kopi).sort((a, b) => b.tidspunkt.localeCompare(a.tidspunkt));
  }
  const ut: Kopi[] = [];
  let cursor: string | undefined;
  do {
    const r = await list({ prefix: PREFIKS, cursor, limit: 1000 });
    for (const b of r.blobs.filter((x) => x.pathname.endsWith('/oversikt.json'))) {
      const t = await lesRaa(b.pathname);
      if (t) ut.push(JSON.parse(t));
    }
    cursor = r.hasMore ? r.cursor : undefined;
  } while (cursor);
  return ut.sort((a, b) => b.tidspunkt.localeCompare(a.tidspunkt));
}

/** Setter ett register tilbake til en kopi. Dagens innhold kopieres først, så tilbakestillingen kan angres. */
export async function gjenopprett(kopi: string, fil: string): Promise<boolean> {
  if (!/^[\dTZ-]{10,40}$/.test(kopi) || !(fil in GJENOPPRETTES)) return false;
  if (TESTFIL) {
    const fs = await import('node:fs'), fra = `${testfil(fil)}.kopi-${kopi}`;
    if (!fs.existsSync(fra)) return false;
    await taKopi('før gjenoppretting'); fs.copyFileSync(fra, testfil(fil));
    return true;
  }
  const tekst = await lesRaa(`${PREFIKS}${kopi}/${fil}`);
  if (tekst == null) return false;
  await taKopi('før gjenoppretting');
  await endreJson<Record<string, unknown>, void>(fil, {}, (d) => { for (const n of Object.keys(d)) delete d[n]; Object.assign(d, JSON.parse(tekst)); });
  return true;
}

// ---------- Opplastede dokumenter ----------
// En lagret fil endres aldri, så det holder med én kopi av hver. Kopiene ryddes ikke.
const DOK = 'intern/filer/', DOKKOPI = 'sikkerhetskopi-filer/';
async function stier(prefiks: string) {
  const ut = new Set<string>(); let cursor: string | undefined;
  do { const r = await list({ prefix: prefiks, cursor, limit: 1000 }); for (const x of r.blobs) ut.add(x.pathname.slice(prefiks.length)); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
  return ut;
}
/** Kopierer dokumentene som ikke er kopiert. Det som ikke rekkes, tas neste dag. */
export async function kopierDokumenter(maks = 200) {
  if (TESTFIL) return;
  const [alle, har] = await Promise.all([stier(DOK), stier(DOKKOPI)]), mangler = [...alle].filter((x) => !har.has(x)).slice(0, maks);
  for (let i = 0; i < mangler.length; i += 8) await Promise.all(mangler.slice(i, i + 8).map((x) => copy(DOK + x, DOKKOPI + x, { access: 'private', addRandomSuffix: false })));
}
export interface Dokumentstatus { antall: number; borte: number; utenKopi: number }
/** Dokumentene som er i bruk: om filen finnes i lageret, og om den er kopiert. */
export async function dokumentstatus(adresser: string[]): Promise<Dokumentstatus> {
  const ider = [...new Set(adresser.map(filId).filter((x): x is string => !!x))];
  if (!ider.length) return { antall: 0, borte: 0, utenKopi: 0 };
  if (TESTFIL) { const fs = await import('node:fs'); return { antall: ider.length, borte: ider.filter((x) => !fs.existsSync(`${TESTFIL}.filer-${x}-info.json`)).length, utenKopi: 0 }; }
  const [alle, har] = await Promise.all([stier(DOK), stier(DOKKOPI)]);
  return { antall: ider.length, borte: ider.filter((x) => !alle.has(`${x}/info.json`)).length, utenKopi: ider.filter((x) => [...alle].some((y) => y.startsWith(`${x}/`) && !har.has(y))).length };
}

let sjekketDag = '';
/** Tar dagens kopi hvis den ikke finnes ennå. Kalles før lesing og lagring, så det alltid finnes en kopi fra før en endring. */
export async function dagligKopi() {
  const dag = new Date().toISOString().slice(0, 10);
  if (sjekketDag === dag) return;
  if (TESTFIL) { sjekketDag = dag; return; }
  const dagens = await list({ prefix: `${PREFIKS}${dag}`, limit: 1 });
  if (!dagens.blobs.length) {
    await taKopi('daglig');
    await kopierDokumenter().catch((e) => console.error('Kopi av dokumentene feilet:', (e as Error).message));
    // Rydd: behold de siste kopiene
    const alle = await kopier();
    for (const gammel of alle.slice(BEHOLD)) {
      const r = await list({ prefix: `${PREFIKS}${gammel.id}/` });
      if (r.blobs.length) await del(r.blobs.map((b) => b.url));
    }
  }
  sjekketDag = dag;
}
