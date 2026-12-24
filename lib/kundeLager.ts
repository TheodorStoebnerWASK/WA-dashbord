// Felles lesing og skriving av kundedataene (privat Blob, eller testfil lokalt).
import { lesJson, endreJson } from './blobJson';
import type { KundeInfo } from './types';

export const KUNDE_STI = 'kunder/kunder.json';
export type KundeSektor = 'helse' | 'maritim' | 'kritisk' | 'pa' | 'annet';
/** Hvert dashbord har sin egen fil: helse i kunder/kunder.json, de andre i kunder/<sektor>.json. «annet» er kundene utenfor fagområdene. */
const sti = (s: KundeSektor) => (s === 'helse' ? KUNDE_STI : `kunder/${s}.json`);
// KUNDER_TESTFIL brukes bare ved lokal testing (ingen Blob-tilgang); i produksjon er den ikke satt.
export const TESTFIL = process.env.NODE_ENV !== 'production' || process.env.KUNDER_TESTFIL_TILLAT ? process.env.KUNDER_TESTFIL : undefined;
export const kunderAktivert = () => !!(TESTFIL || process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
export const PITCHFELT = ['status', 'fase', 'ansvarlig', 'sistKontakt', 'avtaltMote', 'kommentar', 'nesteSteg', 'nesteDato'] as const;
type Data = Record<string, KundeInfo>;

const testfil = (s: KundeSektor) => (TESTFIL && s !== 'helse' ? TESTFIL.replace(/\.json$/, `-${s}.json`) : TESTFIL);

export async function lesKunder(s: KundeSektor = 'helse'): Promise<Data> {
  const t = testfil(s);
  if (t) { const fs = await import('node:fs'); return fs.existsSync(t) ? JSON.parse(fs.readFileSync(t, 'utf8')) : {}; }
  return (await lesJson<Data>(sti(s))).data || {};
}

export async function endreKunder<R>(f: (d: Data) => R, s: KundeSektor = 'helse'): Promise<R> {
  const t = testfil(s);
  if (t) {
    const fs = await import('node:fs');
    const data = fs.existsSync(t) ? JSON.parse(fs.readFileSync(t, 'utf8')) : {};
    const svar = f(data); fs.writeFileSync(t, JSON.stringify(data)); return svar;
  }
  return endreJson<Data, R>(sti(s), {}, f);
}

/** Flytter pitch, kontakter, møter og notater fra ett selskap til et annet (felt som alt er fylt ut beholdes). */
export function flyttKunde(data: Data, fra: string, til: string, av: string, innlogget?: true) {
  const f = data[fra];
  if (!f || fra === til) return;
  const t: KundeInfo = data[til] || { notater: [] };
  for (const n of PITCHFELT) if (f[n] && !t[n]) (t as unknown as Record<string, unknown>)[n] = f[n];
  if (f.avtaltMote && t.avtaltMote && f.avtaltMote < t.avtaltMote) t.avtaltMote = f.avtaltMote;
  if (f.sistKontakt && t.sistKontakt && f.sistKontakt > t.sistKontakt) t.sistKontakt = f.sistKontakt;
  t.notater = [...(t.notater || []), ...(f.notater || []).filter((x) => !(t.notater || []).some((y) => y.id === x.id))].sort((a, c) => c.dato.localeCompare(a.dato));
  t.moter = [...(t.moter || []), ...(f.moter || []).filter((x) => !(t.moter || []).some((y) => y.id === x.id))].sort((a, c) => a.dato.localeCompare(c.dato));
  t.kontakter = [...(t.kontakter || []), ...(f.kontakter || []).filter((x) => !(t.kontakter || []).some((y) => y.navn === x.navn))];
  t.endret = new Date().toISOString(); t.endretAv = av; t.endretInnlogget = innlogget;
  data[til] = t;
  delete data[fra];
}

const FELTNAVN: Partial<Record<(typeof PITCHFELT)[number], string>> = { status: 'status', fase: 'salgsfase', ansvarlig: 'ansvarlig', kommentar: 'kommentar', nesteSteg: 'neste steg', nesteDato: 'følges opp' };
/** Registreringen når en virksomhet flyttes til et annet fagområde. Er det alt registrert noe der, slås de sammen, og
 *  opplysninger som ikke er like, blir stående i et notat. */
export function flyttTilOmrade(til: KundeInfo | undefined, fra: KundeInfo, fraNavn: string, av: string, innlogget?: true): KundeInfo {
  const f = structuredClone(fra);
  if (!til) return { ...f, notater: f.notater || [], endret: new Date().toISOString(), endretAv: av, endretInnlogget: innlogget };
  const t = structuredClone(til);
  const ulikt = (Object.keys(FELTNAVN) as (keyof typeof FELTNAVN)[]).filter((n) => f[n] && t[n] && f[n] !== t[n]).map((n) => `${FELTNAVN[n]}: ${f[n]}`);
  const like = (f.kontakter || []).filter((x) => (t.kontakter || []).some((y) => y.navn === x.navn));
  t.kontakter = (t.kontakter || []).map((y) => ({ ...like.find((x) => x.navn === y.navn), ...y }));
  const d: Data = { fra: f, til: t };
  flyttKunde(d, 'fra', 'til', av, innlogget);
  const ut: KundeInfo = { ...f, ...d.til, muligheter: f.muligheter || t.muligheter ? { ...f.muligheter, ...t.muligheter } : undefined };
  if (ulikt.length) ut.notater = [{ id: `flytt-${Date.now().toString(36)}`, tekst: `Fra ${fraNavn}: ${ulikt.join('. ')}`, av, innlogget, dato: new Date().toISOString().slice(0, 10) }, ...ut.notater];
  return ut;
}

/** Navn som skal regnes som samme selskap: «Abbott», «Abbott Norge» og «ABBOTT NORGE AS» blir like. */
export { sammeNavn } from './navn';
