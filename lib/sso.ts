// Personlig innlogging med Microsoft-kontoen på wask.no (OpenID Connect, autorisasjonskode med PKCE).
// Slås på når SSO_TENANT_ID, SSO_KLIENT_ID, SSO_KLIENT_HEMMELIGHET og AUTH_SECRET er satt i Vercel. Passordene virker ved siden av
// til PASSORD_AV=1 er satt. Brukes også i middleware, så bare Web Crypto og ingen Node-moduler.
import { finnTeam, ALLE_PERSONER, TEAMS } from './team';

export type Omrade = 'helse' | 'maritim' | 'kritisk' | 'pa';
const OMRADER: Omrade[] = ['helse', 'maritim', 'kritisk', 'pa'];
export const COOKIE_OKT = 'wa_okt';
export const COOKIE_SSO = 'wa_sso';
export const OKT_SEKUNDER = 60 * 60 * 24;

const GUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
export function ssoOppsett() {
  const tenant = (process.env.SSO_TENANT_ID || '').trim(), klient = (process.env.SSO_KLIENT_ID || '').trim(), hemmelighet = (process.env.SSO_KLIENT_HEMMELIGHET || '').trim();
  // Bare én bestemt organisasjon. «common» ville sluppet inn alle Microsoft-kontoer.
  if (!GUID.test(tenant) || !klient || !hemmelighet || !process.env.AUTH_SECRET) return null;
  // Egen utsteder bare ved lokal testing, med samme sperre som KUNDER_TESTFIL
  const rot = (process.env.KUNDER_TESTFIL_TILLAT && process.env.SSO_TEST_UTSTEDER) || 'https://login.microsoftonline.com';
  return { tenant, klient, hemmelighet, domene: (process.env.SSO_DOMENE || 'wask.no').trim().toLowerCase(), autoriser: `${rot}/${tenant}/oauth2/v2.0/authorize`, token: `${rot}/${tenant}/oauth2/v2.0/token`, utsteder: `${rot}/${tenant}/v2.0` };
}
/** Personene i SSO_ADMINISTRATORER, skilt med semikolon eller komma. Listen gjelder bare når Microsoft-innloggingen er satt opp. null: rollen er ikke tatt i bruk. */
export function administratorer(): string[] | null {
  const l = (process.env.SSO_ADMINISTRATORER || '').split(/[;,]/).map((x) => x.trim().toLowerCase()).filter(finnesPerson);
  return ssoOppsett() && l.length ? l : null;
}
export const passordAv = () => process.env.PASSORD_AV === '1' && !!ssoOppsett();

// ---------- Hvem kontoen tilhører, og hva den gir tilgang til ----------
const former = (s: string) => { const x = s.toLowerCase().replace(/æ/g, 'ae'); return [x.replace(/ø/g, 'o').replace(/å/g, 'a'), x.replace(/ø/g, 'oe').replace(/å/g, 'aa')]; };
/** SSO_BRUKERE: «navn-i-adressen=person:område,område» skilt med semikolon. «alle» gir alle områdene, tom liste sperrer kontoen. */
function overstyrt(lokal: string): { id: string; omrader?: Omrade[] } | undefined {
  for (const rad of (process.env.SSO_BRUKERE || '').split(';')) {
    const [n, resten] = rad.split('=').map((x) => x.trim());
    if (!n || resten == null || n.toLowerCase().split('@')[0] !== lokal) continue;
    const [id, omr] = resten.split(':').map((x) => x.trim());
    return { id, omrader: omr == null ? undefined : omr === 'alle' ? OMRADER : OMRADER.filter((o) => omr.split(',').map((x) => x.trim()).includes(o)) };
  }
}
/** Rådgiveren adressen tilhører. Hvert ledd i adressen må finnes i navnet, og bare én person kan passe. */
export function personFor(epost: string): string | null {
  const [lokal, domene, ekstra] = epost.trim().toLowerCase().split('@');
  if (!lokal || ekstra != null || domene !== (process.env.SSO_DOMENE || 'wask.no').trim().toLowerCase()) return null;
  const o = overstyrt(lokal);
  if (o) return finnesPerson(o.id) ? o.id : null;
  const ledd = lokal.split(/[._-]+/).filter(Boolean);
  const treff = ALLE_PERSONER.filter((p) => former(p.fullt).some((f) => { const navn = f.split(/[\s-]+/); return ledd.every((x) => former(x).some((y) => navn.includes(y))); }));
  return treff.length === 1 ? treff[0].id : null;
}
const finnesPerson = (id: string) => finnTeam(id)?.id === id;
/** Fagområdene regnes ut ved hvert kall, så en endring i SSO_BRUKERE gjelder med én gang. */
export function omraderFor(id: string, lokal: string): Omrade[] {
  const o = overstyrt(lokal);
  if (o) return o.id === id ? o.omrader ?? team(id) : [];
  return team(id);
}
/** Alle som er med i et team, har alle fagområdene. Den som ikke er med i noe team, slipper ikke inn. */
const team = (id: string) => (OMRADER.some((s) => TEAMS[s].some((p) => p.id === id)) ? OMRADER : []);

// ---------- Signert økt ----------
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fraB64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const nokkel = () => crypto.subtle.importKey('raw', new TextEncoder().encode(`${process.env.AUTH_SECRET}:sso`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
/** «art» skiller økten fra den midlertidige innloggingskapselen, så den ene aldri kan brukes som den andre. */
export async function signer(art: 'okt' | 'start', d: object, sekunder: number): Promise<string> {
  const v = b64(new TextEncoder().encode(JSON.stringify({ ...d, art, ut: Date.now() + sekunder * 1000 })));
  return `${v}.${b64(await crypto.subtle.sign('HMAC', await nokkel(), new TextEncoder().encode(v)))}`;
}
export async function les<T>(art: 'okt' | 'start', c?: string): Promise<T | null> {
  const [v, sig, ekstra] = (c || '').split('.');
  if (!v || !sig || ekstra != null || !process.env.AUTH_SECRET) return null;
  try {
    if (!(await crypto.subtle.verify('HMAC', await nokkel(), fraB64(sig), new TextEncoder().encode(v)))) return null;
    const d = JSON.parse(new TextDecoder().decode(fraB64(v)));
    return d.art === art && d.ut > Date.now() ? d : null;
  } catch { return null; }
}
export interface Okt { id: string; lokal: string }
export async function lesOkt(c?: string): Promise<(Okt & { omrader: Omrade[] }) | null> {
  if (!c || !ssoOppsett()) return null;
  const o = await les<Okt>('okt', c);
  if (!o || !finnesPerson(o.id)) return null;
  const omrader = omraderFor(o.id, o.lokal);
  return omrader.length ? { id: o.id, lokal: o.lokal, omrader } : null;
}

export const tilfeldig = () => b64(crypto.getRandomValues(new Uint8Array(32)));
export const utfordring = async (v: string) => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(v)));
/** Innholdet i ID-tokenet. Det hentes rett fra Microsoft over TLS, så utsteder, mottaker, tid og nonce er det som kontrolleres. */
export function kontrollerToken(token: string, o: NonNullable<ReturnType<typeof ssoOppsett>>, nonce: string): string | null {
  try {
    const d = JSON.parse(new TextDecoder().decode(fraB64(token.split('.')[1])));
    const na = Date.now() / 1000;
    if (d.iss !== o.utsteder || d.aud !== o.klient || d.tid !== o.tenant || d.nonce !== nonce || !(d.exp > na - 60) || !(d.iat < na + 300)) return null;
    // preferred_username er brukernavnet administrator har satt. Gjester beholder sitt eget domene og stoppes i personFor.
    return typeof d.preferred_username === 'string' ? d.preferred_username : null;
  } catch { return null; }
}
/** Adressen Microsoft sender brukeren tilbake til. Må være registrert i Entra. */
export const svaradresse = (req: Request) => `${(process.env.SSO_ADRESSE || new URL(req.url).origin).replace(/\/$/, '')}/api/sso/svar`;
