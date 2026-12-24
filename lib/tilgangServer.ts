// Identitet og tilgang på serveren. Alle API-ene på plattformen henter tilgangen herfra, aldri fra det nettleseren sender.
// Første treff i IDENTITETER gjelder, så Microsoft-kontoen går foran den personlige koden.
import { cookies } from 'next/headers';
import { tilganger, type Tilgang } from './auth';
import { administratorer, COOKIE_OKT, lesOkt } from './sso';
import { brukerFraCookie, COOKIE_BRUKER } from './overvaking/lager';
import { finnTeam } from './team';
import { INTERN_SEKTORER } from './intern/typer';
import { innloggetMerke, passordprofil, type Bruker, type Tilgangsprofil } from './tilgang/modell';

type LesCookie = (navn: string) => string | undefined;
const IDENTITETER: { kilde: Bruker['kilde']; les: (c: LesCookie) => Promise<string | null> | string | null }[] = [
  // Microsoft-kontoen på wask.no
  { kilde: 'epost', les: async (c) => (await lesOkt(c(COOKIE_OKT)))?.id ?? null },
  // Den personlige koden rådgiverne har laget i overvåkingen (signert informasjonskapsel)
  { kilde: 'kode', les: (c) => brukerFraCookie(c(COOKIE_BRUKER)) },
];

async function lesIdentitet(c: LesCookie): Promise<Bruker | null> {
  for (const i of IDENTITETER) {
    const id = await i.les(c);
    const p = id ? finnTeam(id) : undefined;
    if (p) return { id: p.id, navn: p.navn, fullt: p.fullt, kilde: i.kilde };
  }
  return null;
}

export async function tilgangsprofil(): Promise<Tilgangsprofil> {
  const lager = await cookies();
  const les: LesCookie = (n) => lager.get(n)?.value;
  const har = await tilganger(les);
  const omrader = INTERN_SEKTORER.map((s) => s.id).filter((s) => (har as string[]).includes(s));
  // Kundene utenfor fagområdene er felles for alle som er logget inn på minst ett av dem
  return passordprofil(omrader.length ? [...omrader, 'annet'] : [], await lesIdentitet(les), administratorer());
}
/** Navnet som lagres på en endring. «innlogget» settes bare når navnet kommer fra Microsoft-kontoen. Et navn valgt i «Du er» viser ikke sikkert hvem som gjorde endringen. */
export async function utforer(valgt?: string): Promise<{ navn: string; innlogget?: true }> {
  const lager = await cookies(), b = await lesIdentitet((n) => lager.get(n)?.value);
  return b ? { navn: b.navn, innlogget: innloggetMerke(b) } : { navn: valgt || 'Ukjent' };
}
/** Andre kontroll i rutene med kundedata, i tillegg til middleware. Gir et svar når tilgangen mangler. */
export async function sperr(s: Tilgang): Promise<Response | null> {
  const lager = await cookies();
  return (await tilganger((n) => lager.get(n)?.value)).includes(s) ? null : new Response('Ikke innlogget', { status: 401 });
}
