// Status for sikkerhetsoppsettet, vist under Administrasjon. Bare om noe er på plass, aldri verdier.
import { lesJson } from './blobJson';
import { passord, TILGANGER } from './auth';
import { VINDU, MAKS } from './innloggingsvern';
import { passordAv, ssoOppsett } from './sso';

export interface SikkerhetSvar { punkter: { navn: string; ok: boolean; tekst: string }[]; forsok: { feil: number; sperret: number } | null }
export async function sikkerhet(): Promise<SikkerhetSvar> {
  const pw = TILGANGER.map((s) => passord(s)).filter((x): x is string => !!x), svak = pw.some((x) => x.length < 14);
  const ms = !!ssoOppsett(), av = passordAv(), nokkel = (process.env.AUTH_SECRET || '').length >= 32;
  let forsok: SikkerhetSvar['forsok'] = null;
  try {
    const na = Date.now(), l = Object.values((await lesJson<Record<string, { n: number; fra: number }>>('sikkerhet/innlogging.json')).data || {}).filter((x) => na - x.fra < VINDU);
    forsok = { feil: l.reduce((a, x) => a + x.n, 0), sperret: l.filter((x) => x.n >= MAKS).length };
  } catch { /* lagringen svarer ikke */ }
  return { forsok, punkter: [
    { navn: 'Personlig innlogging med Microsoft', ok: ms, tekst: ms ? 'På' : 'Ikke satt opp. Alle bruker felles passord, så tilgangen til én person kan ikke stenges uten å bytte passord.' },
    { navn: 'Felles passord', ok: av || (pw.length > 0 && !svak), tekst: av ? 'Slått av' : svak ? 'Minst ett passord er kortere enn 14 tegn. Bytt det i Vercel. Alle må da logge inn på nytt.' : 'I bruk, med minst 14 tegn' },
    { navn: 'Egen signeringsnøkkel', ok: nokkel, tekst: nokkel ? 'Satt' : 'AUTH_SECRET mangler i Vercel eller er kortere enn 32 tegn. En annen hemmelighet på serveren brukes i stedet.' },
  ] };
}
