// Innlogging med Microsoft ligger i lib/sso.ts. Her er det felles oppslaget og passordene, som virker ved siden av.
// Enkel passordbeskyttelse som fungerer på alle Vercel-planer. Ett felles passord, DASHBOARD_PASSWORD, gir tilgang til WA Intern
// og alle fire fagdashbordene. Settes DASHBOARD_EGNE_PASSORD=1, får hvert dashbord sitt eget passord i stedet:
//   DASHBOARD_PASSWORD (WA Helse), _MARITIM, _KRITISK, _PA og _INTERN (valgfritt). Da ser man bare innhold fra dashbordene man er logget inn på.
// Passordene settes KUN som miljøvariabler (i Vercel, eller i .env.local lokalt). De står bevisst ikke i koden,
// siden repoet kan være offentlig. Mangler variabelen, slipper ingen inn på det dashbordet.
import { COOKIE_OKT, lesOkt, passordAv } from './sso';
import { hemmelighet } from './hemmelighet';
import { likeTekster } from './like';
export type Tilgang = 'helse' | 'maritim' | 'kritisk' | 'pa' | 'intern';
export const TILGANGER: Tilgang[] = ['intern', 'helse', 'maritim', 'kritisk', 'pa'];
export const STI: Record<Tilgang, string> = { helse: '/helse', maritim: '/maritim', kritisk: '/kritisk', pa: '/pa', intern: '/intern' };
export const NAVN: Record<Tilgang, string> = { helse: 'WA Helse', maritim: 'WA Maritim', kritisk: 'WA Kritisk infrastruktur', pa: 'WA Public Affairs', intern: 'Wergeland Apenes' };
export const COOKIE = 'wa_helse_tilgang';
export const cookieFor = (s: Tilgang) => (s === 'helse' ? COOKIE : `wa_${s}_tilgang`);

// Skrevet ut for hver variabel, så de også leses riktig i middleware
const egnePassord = () => process.env.DASHBOARD_EGNE_PASSORD === '1';
export const passord = (s: Tilgang = 'helse') =>
  (!egnePassord() ? process.env.DASHBOARD_PASSWORD : s === 'intern' ? process.env.DASHBOARD_PASSWORD_INTERN : s === 'maritim' ? process.env.DASHBOARD_PASSWORD_MARITIM : s === 'kritisk' ? process.env.DASHBOARD_PASSWORD_KRITISK : s === 'pa' ? process.env.DASHBOARD_PASSWORD_PA : process.env.DASHBOARD_PASSWORD) || '';

const tekst = (s: string) => new TextEncoder().encode(s);
/** Kapselen er «utløpstid.signatur». Signaturen dekker dashbordet og passordet, så nytt passord logger alle ut. */
async function signatur(pw: string, s: Tilgang, ut: number): Promise<string> {
  const n = await crypto.subtle.importKey('raw', tekst(`${hemmelighet()}:dashbord:${pw}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return Array.from(new Uint8Array(await crypto.subtle.sign('HMAC', n, tekst(`${s}.${ut}`))), (b) => b.toString(16).padStart(2, '0')).join('');
}
export const INNLOGGET_SEKUNDER = 60 * 60 * 24 * 30;
export async function lagToken(pw: string, s: Tilgang = 'helse'): Promise<string> {
  const ut = Date.now() + INNLOGGET_SEKUNDER * 1000;
  return `${ut}.${await signatur(pw, s, ut)}`;
}
export async function gyldigToken(c: string | undefined, pw: string, s: Tilgang): Promise<boolean> {
  const [ut, sig, ekstra] = (c || '').split('.');
  if (!hemmelighet() || !sig || ekstra != null || !/^\d{13}$/.test(ut) || Number(ut) < Date.now()) return false;
  return likeTekster(sig, await signatur(pw, s, Number(ut)));
}

/** Hvilket dashbord en adresse hører til. */
export const tilgangFor = (sti: string): Tilgang | null =>
  /^\/(api\/)?maritim(\/|$)/.test(sti) ? 'maritim' : /^\/(api\/)?kritisk(\/|$)/.test(sti) ? 'kritisk' : /^\/(api\/)?pa(\/|$)/.test(sti) ? 'pa' : /^\/(api\/)?intern(\/|$)/.test(sti) ? 'intern' : /^\/(?:api\/(tilgang|logout|sok))?$/.test(sti) ? null : 'helse';

/** Dashbordene den innloggede har tilgang til, ut fra informasjonskapslene. */
export async function tilganger(hent: (navn: string) => string | undefined): Promise<Tilgang[]> {
  const ut: Tilgang[] = [];
  // Med felles passord gjelder innloggingen alle dashbordene, også når kapselen er fra den gang passordene var ulike
  if (!egnePassord() && !passordAv() && passord() && (await gyldigToken(hent(COOKIE), passord(), 'helse'))) return [...TILGANGER];
  const okt = await lesOkt(hent(COOKIE_OKT)); // personlig innlogging med Microsoft
  for (const s of TILGANGER) {
    if (okt && (s === 'intern' || okt.omrader.includes(s))) { ut.push(s); continue; }
    if (passordAv()) continue;
    const pw = passord(s), c = hent(cookieFor(s));
    if (pw && c && (await gyldigToken(c, pw, s))) ut.push(s);
  }
  if (!passord('intern') && ut.length && !ut.includes('intern')) ut.unshift('intern');
  return ut;
}
