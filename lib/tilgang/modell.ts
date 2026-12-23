// Tilgangsmodellen for plattformen. Fire ting holdes fra hverandre: hvem brukeren er, rollen i byrået, fagområdene, og
// hvilke kunder og prosjekter brukeren kan se. Rene funksjoner uten lesing og skriving, så reglene kan testes for seg.
import type { InternSektor } from '../intern/typer';

/** Hvem som er logget inn. Fritt valg i «Du er» er ikke en identitet og gir aldri tilgang. */
export interface Bruker { id: string; navn: string; fullt: string; kilde: 'kode' | 'epost' }
export type Rolle = 'radgiver' | 'leder' | 'administrator';
export type Omfang = 'alle' | 'egne';
export interface Tilgangsprofil {
  bruker: Bruker | null; rolle: Rolle; omrader: InternSektor[];
  /** Rollene gjelder. Til administratorene er satt opp, kan alle det de kan i dag */
  roller: boolean;
  /** Innenfor fagområdene: alle kunder og prosjekter, eller bare dem brukeren er ansvarlig for eller arbeider på */
  kunder: Omfang; prosjekter: Omfang;
}

/** Med felles passord ser alle hele fagområdet. Dette er dagens regel, og den gjelder til personlig innlogging er i bruk. */
export const passordprofil = (omrader: InternSektor[], bruker: Bruker | null, administratorer: string[] | null = null): Tilgangsprofil =>
  ({ bruker, rolle: bruker?.kilde === 'epost' && administratorer?.includes(bruker.id) ? 'administrator' : 'radgiver', roller: !!administratorer, omrader, kunder: 'alle', prosjekter: 'alle' });
/** Innhenting av filer, sammenslåing i registrene og innsyn i sikkerhetsoppsettet. */
export const kanAdministrere = (p: Tilgangsprofil) => p.rolle === 'administrator' || !p.roller;
/** Tilbakestilling fra sikkerhetskopi krever alltid en innlogget administrator. */
export const kanGjenopprette = (p: Tilgangsprofil) => p.rolle === 'administrator';

const altIOmradet = (p: Tilgangsprofil, o: Omfang) => o === 'alle' || p.rolle !== 'radgiver';
const erMeg = (p: Tilgangsprofil, t?: string) => !!p.bruker && !!t && [p.bruker.id, p.bruker.navn, p.bruker.fullt].some((x) => x.toLowerCase() === t.toLowerCase());

export const kanSeOmrade = (p: Tilgangsprofil, s?: string): boolean => (p.omrader as string[]).includes(s || '');
export function kanSeVirksomhet(p: Tilgangsprofil, v: { deler: { sektor: InternSektor; ansvarlig?: string }[] }): boolean {
  const mine = v.deler.filter((d) => kanSeOmrade(p, d.sektor));
  return mine.length > 0 && (altIOmradet(p, p.kunder) || mine.some((d) => erMeg(p, d.ansvarlig)));
}
export const kanSeProsjekt = (p: Tilgangsprofil, x: { sektor: InternSektor; ansvarlig?: string; team: { r: string }[] }): boolean =>
  kanSeOmrade(p, x.sektor) && (altIOmradet(p, p.prosjekter) || erMeg(p, x.ansvarlig) || x.team.some((t) => erMeg(p, t.r)));
