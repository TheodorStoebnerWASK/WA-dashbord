// Den felles kundeoversikten med tilgangen brukt. Alle rutene i Kunder og salg, søket og forslagene leser herfra.
import { lesKunder, sammeNavn } from '../kundeLager';
import { kanSeOmrade, kanSeProsjekt, kanSeVirksomhet, type Tilgangsprofil } from '../tilgang/modell';
import type { KundeInfo } from '../types';
import { idagNorge } from './kapasitet';
import { katalog, lesIntern, slaaOppI } from './lager';
import { samle } from './samle';
import { erFil } from './fil';
import { ALLE_PERSONER, TEAMS } from '../team';
import grunntjenester from '@/config/intern/tjenester.json';
import { hoererTil, INTERN_SEKTORER, type InternLager, type InternSektor, type Radgiver, type Tjeneste, type Virksomhet } from './typer';

/** Rådgiverne med registrerte opplysninger. Kundeerfaring og opplastede CV-er følger bare med når «alt» er satt. */
export function radgivere(l: InternLager, alt = false): Radgiver[] {
  const faste = ALLE_PERSONER.map((p) => ({ ...l.radgivere[p.id], tittel: l.radgivere[p.id]?.tittel || p.tittel, // Titlene i lib/team.ts er avklart, så merknaden fra CV-en gjelder bare når en annen tittel er registrert
    bekreft: (l.radgivere[p.id]?.tittel || p.tittel) === p.tittel ? p.bekreft : l.radgivere[p.id]?.bekreft, id: p.id, navn: p.navn, fullt: p.fullt, bilde: p.bilde, team: (Object.keys(TEAMS) as (keyof typeof TEAMS)[]).filter((s) => TEAMS[s].some((x) => x.id === p.id)) }));
  const egne = Object.entries(l.radgivere).filter(([id]) => id.startsWith('r-')).map(([id, r]) => ({ ...r, id, navn: (r.navn || '').split(' ')[0], fullt: r.navn || '', team: [], egen: true }));
  return [...faste, ...egne].filter((r) => !r.skjult).map((r) => (alt || (!r.kundeerfaring && !erFil(r.cv)) ? r : { ...r, cv: erFil(r.cv) ? undefined : r.cv, kundeerfaring: undefined, kundeerfaringSkjult: true })).sort((a, b) => a.fullt.localeCompare(b.fullt, 'nb'));
}
export function tjenester(l: InternLager, skjult = false): Tjeneste[] {
  const grunn = grunntjenester.tjenester.map((t) => ({ ...t, ...l.tjenester[t.id] }));
  const egne = Object.entries(l.tjenester).filter(([id]) => id.startsWith('t-')).map(([id, t]) => ({ ikon: 'koffert', farge: '#5E5B55', ...t, id }));
  return [...grunn, ...egne].filter((t) => !!t.skjult === skjult && t.navn).map((t) => ({ ...t, navn: t.navn!, beskrivelse: t.beskrivelse || '', referanser: t.referanser || [], lenker: t.lenker || [] }));
}

export async function samletFor(p: Tilgangsprofil) {
  const mangler: InternSektor[] = [];
  const [lager, k, ...kunder] = await Promise.all([lesIntern(), katalog(), ...p.omrader.map((s) => lesKunder(s).catch((e) => { console.error('Kundedata:', s, (e as Error).message); mangler.push(s); return {} as Record<string, KundeInfo>; }))]);
  const register = Object.fromEntries(p.omrader.map((s, i) => [s, kunder[i]])) as Partial<Record<InternSektor, Record<string, KundeInfo>>>;
  const virksomheter = samle(p.omrader.map((sektor) => ({ sektor, kunder: register[sektor]! })), slaaOppI(k), lager, sammeNavn, idagNorge()).filter((v) => kanSeVirksomhet(p, v));
  return { lager, katalog: k, register, virksomheter, mangler, prosjekter: lager.prosjekter.filter((x) => kanSeProsjekt(p, x)), muligheter: lager.muligheter.filter((m) => kanSeOmrade(p, m.sektor)) };
}
/** Om brukeren kan se opplysninger knyttet til kunden. Med alle fagområdene ser man også koblinger til kunder som er tatt ut av registeret. */
export const seKunde = (p: Tilgangsprofil, virksomheter: Virksomhet[]) => { const alle = INTERN_SEKTORER.every((s) => p.omrader.includes(s.id)); return (id: string) => alle || virksomheter.some((v) => hoererTil(v, id)); };
/** Tjenestene, dokumentene og casene brukeren kan se. Samme utvalg brukes på sidene og i søket. */
export function synligBank(l: InternLager, p: Tilgangsprofil, virksomheter: Virksomhet[]) {
  const ser = seKunde(p, virksomheter), har = (s?: InternSektor) => !s || p.omrader.includes(s);
  return {
    tjenester: tjenester(l).map((t) => ({ ...t, referanser: t.referanser.filter((r) => virksomheter.some((v) => hoererTil(v, r))), lenker: t.lenker.filter((x) => !x.kunde || ser(x.kunde)) })),
    ressurser: l.ressurser.filter((r) => har(r.sektor)), caser: (l.caser || []).filter((c) => har(c.sektor) && (!c.kunde || ser(c.kunde))),
  };
}
export type Samlet = Awaited<ReturnType<typeof samletFor>>;
