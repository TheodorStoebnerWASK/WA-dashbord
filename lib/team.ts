// Teamene hos WA som kan ha pitchansvar, per dashbord. Bildene ligger i public/team (de som mangler bilde, får initialer).
import { S, type SektorId } from './sektor';

export interface TeamPerson { id: string; navn: string; fullt: string; bilde?: boolean;
  /** Stillingstittel fra CV-banken 2026–27. En tittel som er registrert i rådgiverprofilen, går foran. */
  tittel: string;
  /** Opplysninger kildene er uenige om */
  bekreft?: string[] }
const P: Record<string, TeamPerson> = {
  geiro: { id: 'geiro', navn: 'Geiro', fullt: 'Geiro Harnes', bilde: true, tittel: 'Seniorrådgiver og partner' },
  nicklas: { id: 'nicklas', navn: 'Nicklas', fullt: 'Nicklas Storeng Smelror', bilde: true, tittel: 'Seniorrådgiver' },
  sebastian: { id: 'sebastian', navn: 'Sebastian', fullt: 'Sebastian Otterhals', bilde: true, tittel: 'Seniorrådgiver', bekreft: ['Tittelen: CV-en bruker både «Seniorrådgiver» og «rådgiver».'] },
  theodor: { id: 'theodor', navn: 'Theodor', fullt: 'Theodor Kilen Stoebner', bilde: true, tittel: 'Rådgiver' },
  karen: { id: 'karen', navn: 'Karen', fullt: 'Karen Geelmuyden', bilde: true, tittel: 'Seniorrådgiver' },
  rune: { id: 'rune', navn: 'Rune', fullt: 'Rune Mørck Wergeland', bilde: true, tittel: 'Seniorrådgiver og partner' },
  victoria: { id: 'victoria', navn: 'Victoria', fullt: 'Victoria Croff Dreyer', bilde: true, tittel: 'Rådgiver' },
  jenny: { id: 'jenny', navn: 'Jenny', fullt: 'Jenny Nygaard', bilde: true, tittel: 'Byråleder' },
  oyvind: { id: 'oyvind', navn: 'Øyvind', fullt: 'Øyvind Normann', bilde: true, tittel: 'Rådgiver' },
  bendik: { id: 'bendik', navn: 'Bendik', fullt: 'Bendik Thun', bilde: true, tittel: 'Rådgiver' },
};
/** Alle rådgiverne i teamene (brukes til personlig innlogging i Overvåking). */
export const ALLE_PERSONER: TeamPerson[] = Object.values(P);
export const TEAMS: Record<SektorId, TeamPerson[]> = {
  helse: [P.geiro, P.nicklas, P.sebastian, P.theodor, P.karen, P.bendik],
  maritim: [P.rune, P.victoria, P.oyvind, P.sebastian, P.theodor, P.bendik],
  kritisk: [P.oyvind, P.sebastian, P.bendik, P.rune, P.theodor, P.victoria],
  pa: [P.sebastian, P.oyvind, P.bendik, P.theodor],
};
/** Teamet for dashbordet som vises (WA Helse som standard). */
export const team = () => TEAMS[S().id];
/** Hele WA Helse-teamet (bakoverkompatibelt navn). */
export const TEAM = TEAMS.helse;
export type TeamNavn = string;
/** Finner en person i teamene ut fra et fritt navn («geiro», «Seb», «oyvind» osv.). */
export const finnTeam = (t?: string) => {
  const x = (t || '').trim().toLowerCase();
  if (!x) return undefined;
  const alle = Object.values(P);
  return alle.find((p) => p.id === x || p.navn.toLowerCase() === x || p.fullt.toLowerCase() === x || (x.length >= 3 && (p.id.startsWith(x) || p.navn.toLowerCase().startsWith(x))));
};
