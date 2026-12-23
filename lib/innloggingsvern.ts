// Sperre mot gjentatte passordforsøk. Etter MAKS mislykkede forsøk fra samme adresse innen VINDU blir
// innloggingen sperret for den adressen til vinduet er ute. Tellingen ligger i lagringen (Blob eller Supabase),
// så den gjelder på tvers av serverinstanser, og i minnet som reserve hvis lagringen ikke svarer.
// IP-adressen lagres ikke: nøkkelen er en hash av adressen og serverens hemmelighet.
import { endreJson, lesJson } from './blobJson';
import { hemmelighet } from './hemmelighet';
export { likeTekster } from './like';

const STI = 'sikkerhet/innlogging.json';
export const MAKS = 10;
export const VINDU = 15 * 60 * 1000;

type Teller = { n: number; fra: number };
type Register = Record<string, Teller>;
const minne = new Map<string, Teller>();

export function klientAdresse(req: Request): string {
  return req.headers.get('x-forwarded-for')?.split(',')[0].trim() || req.headers.get('x-real-ip') || 'ukjent';
}

/** Én abonnent med IPv6 har et helt /64-nett, så sperren gjelder nettet og ikke bare den ene adressen. */
export const nett = (ip: string) => {
  if (!ip.includes(':') || /^::ffff:\d+\./i.test(ip)) return ip;
  const [a, b] = ip.toLowerCase().split('::'), h = a ? a.split(':') : [], t = b ? b.split(':') : [];
  return [...h, ...(b == null ? [] : Array(Math.max(0, 8 - h.length - t.length)).fill('0')), ...t].slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':');
};
/** Forsøk som er i gang. Uten dem kunne mange samtidige forsøk slippe gjennom før det første var talt. */
const iGang = new Map<string, number>();
/** Kjører høyst tre forsøk samtidig per adresse. Er adressen sperret, svarer den hvor lenge det er til neste forsøk. */
export async function forsok<T>(ip: string, f: () => Promise<T>): Promise<{ svar: T } | { vent: number }> {
  const n = iGang.get(ip) || 0;
  if (n >= 3) return { vent: 5 };
  iGang.set(ip, n + 1);
  try { const vent = await sperretI(ip); return vent ? { vent } : { svar: await f() }; }
  finally { const m = (iGang.get(ip) || 1) - 1; if (m) iGang.set(ip, m); else iGang.delete(ip); }
}

async function nokkel(ip: string): Promise<string> {
  const data = new TextEncoder().encode(`${hemmelighet()}:innlogging:${ip.split('|').map(nett).join('|')}`);
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(h.slice(0, 12), (b) => b.toString(16).padStart(2, '0')).join('');
}

const gyldig = (t: Teller | undefined, na: number) => (t && na - t.fra < VINDU ? t : undefined);

/** Sekunder til sperren oppheves, eller 0 hvis adressen kan prøve. */
export async function sperretI(ip: string, na = Date.now()): Promise<number> {
  const k = await nokkel(ip);
  let t = gyldig(minne.get(k), na);
  if (!t || t.n < MAKS) {
    try { const lagret = gyldig((await lesJson<Register>(STI)).data?.[k], na); if (lagret && (!t || lagret.n > t.n)) t = lagret; } catch { /* lagringen svarer ikke: bruk minnet */ }
  }
  return t && t.n >= MAKS ? Math.ceil((t.fra + VINDU - na) / 1000) : 0;
}

export async function registrerFeil(ip: string, na = Date.now()): Promise<void> {
  const k = await nokkel(ip);
  const t = gyldig(minne.get(k), na);
  minne.set(k, t ? { ...t, n: t.n + 1 } : { n: 1, fra: na });
  try {
    await endreJson<Register, void>(STI, {}, (r) => {
      for (const [x, v] of Object.entries(r)) if (!gyldig(v, na)) delete r[x];
      const g = r[k];
      r[k] = g ? { ...g, n: g.n + 1 } : { n: 1, fra: na };
    });
  } catch { /* lagringen svarer ikke: minnet teller fortsatt */ }
}

export async function nullstill(ip: string): Promise<void> {
  const k = await nokkel(ip);
  if (!minne.delete(k)) return;
  try { await endreJson<Register, void>(STI, {}, (r) => { delete r[k]; }); } catch { /* ikke kritisk */ }
}
