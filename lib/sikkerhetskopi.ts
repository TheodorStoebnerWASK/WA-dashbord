// Sikkerhetskopi av alt teamet har registrert (kunder, møter, kontakter, notater, pitch og egne selskaper) og av opplastede dokumenter.
// Kopiene ligger to steder: i det samme private Blob-lageret som dataene, og i et eget lager når SIKKERHETSKOPI_READ_WRITE_TOKEN er satt.
// Det egne lageret berøres ikke om hovedlageret slettes. Innholdet kan bare settes tilbake, aldri lastes ned herfra.
// Det tas en kopi automatisk hver dag, før noe skrives. De siste 60 beholdes i hovedlageret og de siste 120 i det egne.
import { copy, del, get, list, put } from '@vercel/blob';
import { TESTFIL } from './kundeLager';
import { endreJson, lesJson } from './blobJson';
import { filId } from './intern/fil';
import { ALLE_PERSONER } from './team';
import type { Filinfo } from './intern/fillager';
import type { KundeInfo } from './types';

const SEKTORFILER = ['kunder/kunder.json', 'kunder/maritim.json', 'kunder/kritisk.json', 'kunder/pa.json', 'kunder/annet.json', 'marked/ekstra.json', 'marked/ekstra-maritim.json', 'marked/ekstra-kritisk.json', 'intern/data.json', 'politikk/team.json', 'politikk/team-maritim.json', 'politikk/team-kritisk.json'];
/** Overvåkingen har én fil per rådgiver, i tillegg til de felles. Kodene (brukere.json) er med i kopien. */
export const FILER = [...SEKTORFILER, ...['delt', 'radar', 'brukere', ...ALLE_PERSONER.map((p) => `bruker-${p.id}`)].map((n) => `overvaking/${n}.json`)];
/** Registrene en administrator kan tilbakestille fra Administrasjon. */
export const GJENOPPRETTES: Record<string, string> = { 'kunder/kunder.json': 'Kunder i WA Helse', 'kunder/maritim.json': 'Kunder i WA Maritim', 'kunder/kritisk.json': 'Kunder i WA Kritisk infrastruktur', 'kunder/pa.json': 'Kunder i WA Public Affairs', 'kunder/annet.json': 'Kunder utenfor fagområdene', 'intern/data.json': 'Oppdrag, rådgivere, caser og Arendalsuka' };
const PREFIKS = 'sikkerhetskopi/';
const BEHOLD = 60, BEHOLD_EGET = 120;

export interface Telling { selskaper: number; medStatus: number; medAnsvarlig: number; moter: number; kontakter: number; notater: number; egne: number }
export interface Kopi { id: string; tidspunkt: string; grunn?: string; filer: Record<string, Telling | { selskaper: number }>; /** Registre som ikke kunne leses da kopien ble tatt */ feilet?: string[] }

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

// ---------- Lagrene ----------
interface Lager { les(sti: string): Promise<Buffer | null>; skriv(sti: string, data: Buffer | string): Promise<unknown>; stier(prefiks: string): Promise<string[]>; slett(stier: string[]): Promise<unknown> }
const type = (sti: string) => (sti.endsWith('.json') ? 'application/json' : 'application/octet-stream');
const blob = (v: { token?: string; storeId?: string }): Lager => ({
  async les(sti) { const r = await get(sti, { ...v, access: 'private', useCache: false }); return r?.statusCode === 200 ? Buffer.from(await new Response(r.stream).arrayBuffer()) : null; },
  skriv: (sti, data) => put(sti, data, { ...v, access: 'private', addRandomSuffix: false, allowOverwrite: true, contentType: type(sti) }),
  async stier(prefiks) {
    const ut: string[] = []; let cursor: string | undefined;
    do { const r = await list({ ...v, prefix: prefiks, cursor, limit: 1000 }); ut.push(...r.blobs.map((x) => x.pathname)); cursor = r.hasMore ? r.cursor : undefined; } while (cursor);
    return ut;
  },
  slett: (stier) => (stier.length ? del(stier, v) : Promise.resolve()),
});
/** Bare ved lokal testing: lageret som filer på disk. «plass» gir filnavnet, «finn» stiene som finnes under et prefiks. */
const disk = (plass: (sti: string) => string, finn: (prefiks: string) => Promise<string[]>): Lager => ({
  async les(sti) { const fs = await import('node:fs'), f = plass(sti); return fs.existsSync(f) ? fs.readFileSync(f) : null; },
  async skriv(sti, data) { const fs = await import('node:fs'), f = plass(sti); fs.mkdirSync(f.replace(/[^/]*$/, ''), { recursive: true }); fs.writeFileSync(f, data); },
  stier: finn,
  async slett(stier) { const fs = await import('node:fs'); for (const x of stier) fs.rmSync(plass(x)); },
});
const mappe = (rot: string): Lager => disk((x) => `${rot}/${x}`, async (prefiks) => {
  const fs = await import('node:fs');
  return fs.existsSync(rot) ? fs.readdirSync(rot, { recursive: true, withFileTypes: true }).filter((x) => x.isFile()).map((x) => `${x.parentPath}/${x.name}`.slice(rot.length + 1)).filter((x) => x.startsWith(prefiks)) : [];
});

const DOK = 'intern/filer/', DOKKOPI = 'sikkerhetskopi-filer/';
/** Samme filnavn som kundeLager, intern/lager og fillager bruker ved lokal testing. Alt annet ligger i en egen mappe. */
function testlager(): Lager {
  const annet = mappe(`${TESTFIL}.lager`), start = `${TESTFIL}.filer-`;
  const plass = (f: string) => (f === 'kunder/kunder.json' ? TESTFIL! : /^(kunder\/\w+|intern\/data)\.json$/.test(f) ? TESTFIL!.replace(/\.json$/, `-${f === 'intern/data.json' ? 'intern' : f.slice(7, -5)}.json`)
    : f.startsWith(DOK) ? start + f.slice(DOK.length).replace('/', '-') : `${TESTFIL}.lager/${f}`);
  return disk(plass, async (prefiks) => {
    if (prefiks !== DOK) return annet.stier(prefiks);
    const fs = await import('node:fs'), dir = start.replace(/[^/]*$/, ''), navn = start.slice(dir.length);
    return fs.readdirSync(dir).filter((x) => x.startsWith(navn)).map((x) => DOK + x.slice(navn.length, navn.length + 36) + '/' + x.slice(navn.length + 37));
  });
}
const hoved = (): Lager => (TESTFIL ? testlager() : blob({}));
const lagerId = (token?: string) => token?.split('_')[3]?.toLowerCase();
/** Det egne lageret for sikkerhetskopier, med egen nøkkel. Peker nøkkelen på hovedlageret, er det ikke en separat kopi. */
function eget(): Lager | null {
  if (TESTFIL) return process.env.SIKKERHETSKOPI_TESTMAPPE ? mappe(process.env.SIKKERHETSKOPI_TESTMAPPE) : null;
  const token = process.env.SIKKERHETSKOPI_READ_WRITE_TOKEN?.trim(), storeId = process.env.SIKKERHETSKOPI_STORE_ID?.trim();
  const id = lagerId(token) || storeId?.replace(/^store_/, '').toLowerCase();
  if (!id || id === lagerId(process.env.BLOB_READ_WRITE_TOKEN) || id === process.env.BLOB_STORE_ID?.trim().replace(/^store_/, '').toLowerCase()) return null;
  return blob(token ? { token } : { storeId });
}
export const harEget = () => !!eget();

/** Leser et register fra lageret som er i bruk (Blob eller Supabase). null når det ikke finnes. Kaster når lageret ikke svarer. */
async function lesRegister(f: string): Promise<string | null> {
  if (TESTFIL) return (await hoved().les(f))?.toString('utf8') ?? null;
  const { data } = await lesJson<unknown>(f);
  return data == null ? null : JSON.stringify(data);
}

/** Tar en full kopi nå. Returnerer oversikten over hva som ble kopiert. */
export async function taKopi(grunn: string): Promise<Kopi> {
  const tidspunkt = new Date().toISOString(), id = tidspunkt.replace(/[:.]/g, '-'), kopi: Kopi = { id, tidspunkt, grunn, filer: {} };
  const innhold: [string, string][] = [];
  await Promise.all(FILER.map(async (f) => {
    try { const t = await lesRegister(f); if (t != null) innhold.push([f, t]); } catch (e) { console.error(`Sikkerhetskopi: ${f} kunne ikke leses:`, (e as Error).message); (kopi.feilet ||= []).push(f); }
  }));
  for (const [f, t] of innhold) { const data = JSON.parse(t); kopi.filer[f] = f.startsWith('kunder/') ? tell(data) : { selskaper: Object.keys(data || {}).length }; }
  // Oversikten skrives til slutt, så en avbrutt kopi aldri vises som en hel
  const skriv = async (l: Lager) => { await Promise.all(innhold.map(([f, t]) => l.skriv(`${PREFIKS}${id}/${f}`, t))); await l.skriv(`${PREFIKS}${id}/oversikt.json`, JSON.stringify(kopi)); };
  await skriv(hoved());
  const e = eget();
  if (e) await skriv(e).catch((x) => console.error('Den separate sikkerhetskopien feilet:', (x as Error).message)); // tas igjen av speil()
  return kopi;
}

const lesOversikter = async (l: Lager) => (await Promise.all((await l.stier(PREFIKS)).filter((x) => x.endsWith('/oversikt.json')).map(async (x) => { const b = await l.les(x); return b && (JSON.parse(b.toString('utf8')) as Kopi); }))).filter((x): x is Kopi => !!x);
/** Alle kopiene, nyeste først (bare oversikten, ikke innholdet). «egen» er de som også ligger i det egne lageret. */
export async function kopier(): Promise<(Kopi & { egen?: true })[]> {
  const e = eget(), [a, b] = await Promise.all([lesOversikter(hoved()).catch((x) => { if (!e) throw x; return [] as Kopi[]; }), e ? lesOversikter(e).catch(() => [] as Kopi[]) : []]);
  const per = new Map<string, Kopi & { egen?: true }>(a.map((x) => [x.id, x]));
  for (const x of b) per.set(x.id, { ...x, egen: true });
  return [...per.values()].sort((x, y) => y.tidspunkt.localeCompare(x.tidspunkt));
}

const GYLDIG = /^[\dTZ-]{10,40}$/;
/** Innholdet i en kopi, fra hovedlageret eller det egne. */
const lesKopi = async (kopi: string, fil: string) => (await hoved().les(`${PREFIKS}${kopi}/${fil}`).catch(() => null)) || (await eget()?.les(`${PREFIKS}${kopi}/${fil}`)) || null;
/** Setter ett register tilbake til en kopi. Dagens innhold kopieres først, så tilbakestillingen kan angres. */
export async function gjenopprett(kopi: string, fil: string): Promise<boolean> {
  if (!GYLDIG.test(kopi) || !(fil in GJENOPPRETTES)) return false;
  const b = await lesKopi(kopi, fil);
  if (!b) return false;
  const data = JSON.parse(b.toString('utf8')) as Record<string, unknown>;
  await taKopi('før gjenoppretting');
  if (TESTFIL) await hoved().skriv(fil, JSON.stringify(data));
  else await endreJson<Record<string, unknown>, void>(fil, {}, (d) => { for (const n of Object.keys(d)) delete d[n]; Object.assign(d, data); });
  return true;
}

// ---------- Opplastede dokumenter ----------
// En lagret fil endres aldri, så det holder med én kopi av hver. Kopiene ryddes ikke.
const under = async (l: Lager, prefiks: string) => new Set((await l.stier(prefiks)).map((x) => x.slice(prefiks.length)));
/** Kopierer det som mangler, fire om gangen, til tiden er ute. info.json tas sist, så et halvt dokument aldri ser helt ut. Gir antallet som gjenstår. */
async function overfor(fra: Lager, fraPre: string, til: Lager, tilPre: string, frist: number): Promise<{ antall: number; rest: number }> {
  const [alle, har] = await Promise.all([under(fra, fraPre), under(til, tilPre)]);
  const mangler = [...alle].filter((x) => !har.has(x)), deler = mangler.filter((x) => !x.endsWith('/info.json')), info = mangler.filter((x) => x.endsWith('/info.json'));
  const igjen = new Set(mangler);
  for (const l of [deler, info]) for (let i = 0; i < l.length && Date.now() < frist; i += 4) await Promise.all(l.slice(i, i + 4).map(async (x) => {
    if (x.endsWith('/info.json') && deler.some((y) => igjen.has(y) && y.split('/')[0] === x.split('/')[0])) return;
    const b = await fra.les(fraPre + x); if (b) { await til.skriv(tilPre + x, b); igjen.delete(x); }
  }));
  return { antall: mangler.length - igjen.size, rest: igjen.size };
}
/** Kopierer dokumentene som ikke er kopiert i hovedlageret. Det som ikke rekkes, tas neste dag. */
export async function kopierDokumenter(maks = 200) {
  if (TESTFIL) { await overfor(hoved(), DOK, hoved(), DOKKOPI, Infinity); return; }
  const [alle, har] = await Promise.all([under(hoved(), DOK), under(hoved(), DOKKOPI)]), mangler = [...alle].filter((x) => !har.has(x)).slice(0, maks);
  for (let i = 0; i < mangler.length; i += 8) await Promise.all(mangler.slice(i, i + 8).map((x) => copy(DOK + x, DOKKOPI + x, { access: 'private', addRandomSuffix: false })));
}
/** Setter tilbake dokumenter som mangler i lageret, fra kopiene. Et dokument som finnes, røres ikke. */
export async function gjenopprettDokumenter(frist = Date.now() + 40_000): Promise<{ antall: number; rest: number }> {
  const a = await overfor(hoved(), DOKKOPI, hoved(), DOK, frist), e = eget(), b = e ? await overfor(e, DOKKOPI, hoved(), DOK, frist) : { antall: 0, rest: 0 };
  return { antall: a.antall + b.antall, rest: e ? b.rest : a.rest };
}
export interface Dokumentstatus { antall: number; borte: number; utenKopi: number; /** Ikke kopiert til det egne lageret */ utenEgen: number }
/** Dokumentene som er i bruk: om filen finnes i lageret, og om den er kopiert. */
export async function dokumentstatus(adresser: string[]): Promise<Dokumentstatus> {
  const ider = [...new Set(adresser.map(filId).filter((x): x is string => !!x))], e = eget();
  if (!ider.length) return { antall: 0, borte: 0, utenKopi: 0, utenEgen: 0 };
  const [alle, har, egne] = await Promise.all([under(hoved(), DOK), under(hoved(), DOKKOPI), e ? under(e, DOKKOPI) : new Set<string>()]);
  const mangler = (i: Set<string>) => ider.filter((x) => [...alle].some((y) => y.startsWith(`${x}/`) && !i.has(y))).length;
  return { antall: ider.length, borte: ider.filter((x) => !alle.has(`${x}/info.json`)).length, utenKopi: mangler(har), utenEgen: e ? mangler(egne) : 0 };
}

// ---------- Det egne lageret ----------
async function rydd(l: Lager, behold: number) {
  const alle = (await lesOversikter(l)).sort((a, b) => b.tidspunkt.localeCompare(a.tidspunkt));
  for (const gammel of alle.slice(behold)) await l.slett(await l.stier(`${PREFIKS}${gammel.id}/`));
}
/** Sørger for at det egne lageret har de siste kopiene og alle dokumentene. Kjøres hver natt, og når en administrator ber om det. */
export async function speil(frist: number): Promise<{ eget: boolean; rest: number }> {
  await kopierDokumenter();
  const e = eget();
  if (!e) return { eget: false, rest: 0 };
  const h = hoved(), [a, b] = await Promise.all([lesOversikter(h), lesOversikter(e)]);
  for (const k of a.sort((x, y) => y.tidspunkt.localeCompare(x.tidspunkt)).slice(0, 7)) {
    if (b.some((x) => x.id === k.id)) continue;
    for (const sti of (await h.stier(`${PREFIKS}${k.id}/`)).sort((x, y) => Number(x.endsWith('/oversikt.json')) - Number(y.endsWith('/oversikt.json')))) { const d = await h.les(sti); if (d) await e.skriv(sti, d); }
  }
  const { rest } = await overfor(h, DOK, e, DOKKOPI, frist);
  await rydd(e, BEHOLD_EGET);
  return { eget: true, rest };
}
/** Prøver gjenoppretting uten å endre noe: leser hele den siste kopien og noen dokumenter, og sammenligner med det som ble talt da kopien ble tatt. */
export async function provKopi(): Promise<{ ok: boolean; tekst: string }> {
  const l = eget() || hoved(), k = (await lesOversikter(l)).sort((a, b) => b.tidspunkt.localeCompare(a.tidspunkt))[0];
  if (!k) return { ok: false, tekst: 'Det finnes ingen kopi å prøve.' };
  const feil: string[] = [...(k.feilet || [])];
  await Promise.all(Object.entries(k.filer).map(async ([f, telling]) => {
    try { const d = JSON.parse((await l.les(`${PREFIKS}${k.id}/${f}`))!.toString('utf8')); if (JSON.stringify(f.startsWith('kunder/') ? tell(d) : { selskaper: Object.keys(d).length }) !== JSON.stringify(telling)) feil.push(f); } catch { feil.push(f); }
  }));
  const info = (await l.stier(DOKKOPI)).filter((x) => x.endsWith('/info.json')), valgt = info.slice(-3);
  for (const x of valgt) {
    const i = JSON.parse((await l.les(x))!.toString('utf8')) as Filinfo, deler = await Promise.all(i.storrelser.map((_, n) => l.les(x.replace('info.json', String(n)))));
    if (deler.some((d, n) => d?.length !== i.storrelser[n])) feil.push(i.navn);
  }
  const hva = `${Object.keys(k.filer).length} registre${valgt.length ? ` og ${valgt.length} av ${info.length} dokumenter` : ''} fra ${eget() ? 'det egne lageret' : 'hovedlageret'}`;
  return feil.length ? { ok: false, tekst: `Prøven av ${hva} fant feil i: ${feil.join(', ')}.` } : { ok: true, tekst: `${hva[0].toUpperCase() + hva.slice(1)} kan leses og stemmer med det som ble kopiert.` };
}

let sjekketDag = '';
/** Tar dagens kopi hvis den ikke finnes ennå. Kalles før lesing og lagring, så det alltid finnes en kopi fra før en endring. */
export async function dagligKopi() {
  const dag = new Date().toISOString().slice(0, 10);
  if (sjekketDag === dag) return;
  if (TESTFIL) { sjekketDag = dag; return; }
  if (!(await list({ prefix: `${PREFIKS}${dag}`, limit: 1 })).blobs.length) {
    await taKopi('daglig');
    await kopierDokumenter().catch((e) => console.error('Kopi av dokumentene feilet:', (e as Error).message));
    await rydd(hoved(), BEHOLD);
  }
  sjekketDag = dag;
}
