// Status for sikkerhetsoppsettet, vist under Administrasjon. Bare om noe er på plass, aldri verdier.
import { lesJson } from './blobJson';
import { passord, TILGANGER } from './auth';
import { VINDU, MAKS } from './innloggingsvern';
import { lesIntern } from './intern/lager';
import { dokumentstatus, GJENOPPRETTES, harEget, kopier } from './sikkerhetskopi';
import { administratorer, passordAv, ssoOppsett } from './sso';

export interface SikkerhetSvar { punkter: { navn: string; ok: boolean; tekst: string }[]; forsok: { feil: number; sperret: number } | null;
  kopier: { id: string; tidspunkt: string; grunn?: string; egen?: true; filer: string[] }[]; registre: Record<string, string> }
export async function sikkerhet(): Promise<SikkerhetSvar> {
  const pw = TILGANGER.map((s) => passord(s)).filter((x): x is string => !!x), svak = pw.some((x) => x.length < 14);
  const ms = !!ssoOppsett(), av = passordAv(), nokkel = (process.env.AUTH_SECRET || '').length >= 32;
  let forsok: SikkerhetSvar['forsok'] = null;
  try {
    const na = Date.now(), l = Object.values((await lesJson<Record<string, { n: number; fra: number }>>('sikkerhet/innlogging.json')).data || {}).filter((x) => na - x.fra < VINDU);
    forsok = { feil: l.reduce((a, x) => a + x.n, 0), sperret: l.filter((x) => x.n >= MAKS).length };
  } catch { /* lagringen svarer ikke */ }
  const [alle, dok] = await Promise.all([kopier().catch(() => null), lesIntern().then((l) => dokumentstatus(JSON.stringify(l).match(/\/api\/intern\/fil\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,120}/g) || [])).catch(() => null)]);
  const siste = alle?.[0]?.tidspunkt, fersk = !!siste && Date.now() - Date.parse(siste) < 7 * 864e5, adm = administratorer();
  const egen = harEget(), sisteEgen = alle?.find((k) => k.egen)?.tidspunkt, dag = (t: string) => new Date(t).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Oslo' });
  return { forsok, registre: GJENOPPRETTES, kopier: (alle || []).slice(0, 30).map((k) => ({ id: k.id, tidspunkt: k.tidspunkt, grunn: k.grunn, egen: k.egen, filer: Object.keys(k.filer).filter((x) => x in GJENOPPRETTES) })), punkter: [
    { navn: 'Personlig innlogging med Microsoft', ok: ms, tekst: ms ? 'På' : 'Ikke satt opp. Alle bruker felles passord, så tilgangen til én person kan ikke stenges uten å bytte passord.' },
    { navn: 'Administratorer', ok: !!adm, tekst: adm ? `${adm.length} satt opp. Bare de kan hente inn filer, slå sammen registreringer og gjenopprette kopier.` : 'Ikke satt opp. Ingen kan hente inn filer, slå sammen registreringer eller gjenopprette kopier.' },
    { navn: 'Felles passord', ok: av || (pw.length > 0 && !svak), tekst: av ? 'Slått av' : svak ? 'Minst ett passord er kortere enn 14 tegn. Bytt det i Vercel. Alle må da logge inn på nytt.' : 'I bruk, med minst 14 tegn' },
    { navn: 'Egen signeringsnøkkel', ok: nokkel, tekst: nokkel ? 'Satt' : 'AUTH_SECRET mangler i Vercel eller er kortere enn 32 tegn. En annen hemmelighet på serveren brukes i stedet.' },
    { navn: 'Sikkerhetskopi av registreringene', ok: fersk, tekst: siste ? `Siste kopi ${dag(siste)}. Kopien tas hver natt, og de siste 60 beholdes.` : alle ? 'Ingen kopi er tatt ennå.' : 'Kunne ikke lese kopiene.' },
    { navn: 'Eget lager for sikkerhetskopi', ok: egen && !!sisteEgen && Date.now() - Date.parse(sisteEgen) < 3 * 864e5 && !dok?.utenEgen, tekst: !egen ? 'Ikke satt opp. Slettes hovedlageret i Vercel, slettes også kopiene.' : !sisteEgen ? 'Satt opp, men ingen kopi er tatt ennå.' : `Siste kopi ${dag(sisteEgen)}. De siste 120 beholdes.${dok?.utenEgen ? ` ${dok.utenEgen} dokumenter er ikke kopiert dit ennå.` : ''}` },
    { navn: 'Opplastede dokumenter', ok: !!dok && !dok.borte && !dok.utenKopi, tekst: !dok ? 'Kunne ikke kontrollere dokumentene.' : !dok.antall ? 'Ingen dokumenter er lastet opp.' : [`${dok.antall} i bruk`, dok.borte ? `${dok.borte} finnes ikke i lageret` : 'alle finnes i lageret', dok.utenKopi ? `${dok.utenKopi} er ikke kopiert ennå` : 'alle er kopiert'].join(', ') + '.' },
  ] };
}
