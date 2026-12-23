// Regler for salgsoppfølgingen i kunderegistrene: møter, siste kontakt, gjeldende fase og hva som krever handling.
// Brukes både i fagdashbordene og på serveren for WA Intern, så tallene er de samme begge steder.
import type { KundeInfo, KundeStatus, PitchFase } from './types';

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

type Mote = { dato: string; gjennomfort?: boolean | null; opprettet?: string };
/** Bekreftet av en rådgiver, eller registrert etter at møtet var holdt. At datoen er passert, er ikke nok. */
export const erGjennomfort = (m: Mote): boolean | undefined => (m.gjennomfort === null ? undefined : m.gjennomfort ?? (m.opprettet && m.opprettet.slice(0, 10) > m.dato ? true : undefined));
/** Møtestatusen, lik overalt. Avlyst gjelder også frem i tid. Er datoen passert uten bekreftelse, er utfallet ukjent. */
export type Motestatus = 'kommende' | 'gjennomfort' | 'ubekreftet' | 'avlyst';
export const MOTESTATUS: Record<Motestatus, string> = { kommende: 'Kommende', gjennomfort: 'Gjennomført', ubekreftet: 'Ikke bekreftet', avlyst: 'Avlyst' };
export function motestatus(m: Mote, idag: string): Motestatus {
  const g = erGjennomfort(m);
  return g === false ? 'avlyst' : g && m.dato <= idag ? 'gjennomfort' : m.dato >= idag ? 'kommende' : 'ubekreftet';
}
export const erKommende = (m: Mote, idag: string) => motestatus(m, idag) === 'kommende';
export const erHoldt = (m: Mote, idag: string) => motestatus(m, idag) === 'gjennomfort';
/** Gjennomført eller ikke bekreftet. */
export const erPassert = (m: Mote, idag: string) => ['gjennomfort', 'ubekreftet'].includes(motestatus(m, idag));
const sistePasserte = (k?: KundeInfo, idag = iso(new Date())) => (k?.moter || []).filter((m) => erPassert(m, idag)).sort((a, b) => b.dato.localeCompare(a.dato))[0];
/** Er selskapet i salgsoppfølgingen (har status kunde/prospekt eller en fase)? */
export const iOppfolging = (k?: KundeInfo) => !!k && (k.status === 'kunde' || k.status === 'prospekt' || !!k.fase);
/** Neste møte i kalenderen, ellers avtalt møte som ikke er passert. */
export function nesteMote(k?: KundeInfo, idag = iso(new Date())) {
  return (k?.moter || []).filter((m) => erKommende(m, idag)).sort((a, b) => (a.dato + (a.tid || '')).localeCompare(b.dato + (b.tid || '')))[0]?.dato
    || (k?.avtaltMote && k.avtaltMote >= idag ? k.avtaltMote : undefined);
}
/** Siste kontakt: registrert dato eller siste gjennomførte møte, det som er nyest. */
export function sisteKontakt(k?: KundeInfo, idag = iso(new Date())) {
  const mote = [...(k?.moter || [])].filter((m) => erHoldt(m, idag)).sort((a, b) => b.dato.localeCompare(a.dato))[0]?.dato;
  return [k?.sistKontakt, mote].filter(Boolean).sort().pop();
}
/** Siste passerte møte når det mangler neste steg etterpå. Avlyste møter er ikke med. */
export function moteUtenOppfolging(k?: KundeInfo, idag = iso(new Date())) {
  const siste = sistePasserte(k, idag);
  if (!siste || !k) return undefined;
  const etter = (k.endret || '').slice(0, 10) > siste.dato && (!!k.nesteSteg || !!k.nesteDato) || (siste.dato === idag && (k.nesteDato || '') > idag);
  if (siste.nesteSteg || etter || (k.sistKontakt && k.sistKontakt > siste.dato) || nesteMote(k, idag)) return undefined;
  return siste;
}

/** Konkrete oppgaver for ett selskap, viktigst først (lavere prio er viktigere). */
export interface Oppgave { prio: number; type: 'etter-mote' | 'frist' | 'tilbud' | 'kontakt' | 'kunde' | 'ansvarlig'; tekst: string }
export const OPPGAVE_NAVN: Record<Oppgave['type'], string> = { 'etter-mote': 'Etter møtet', frist: 'Frist passert', tilbud: 'Tilbud sendt', kontakt: 'Skal kontaktes', kunde: 'Kundepleie', ansvarlig: 'Mangler ansvarlig' };
export const OPPGAVE_FARGE: Record<Oppgave['type'], string> = { 'etter-mote': '#C77D1A', frist: '#C0392B', tilbud: '#7A4FB0', kontakt: '#2F86B8', kunde: '#2E9E6E', ansvarlig: '#6F6B62' };
const dager = (fra: string, til: string) => Math.round((new Date(til + 'T12:00').getTime() - new Date(fra + 'T12:00').getTime()) / 864e5);
const kort = (d: string) => new Date(d + 'T12:00').toLocaleDateString('nb-NO', { day: 'numeric', month: 'short' });

export function oppgave(k?: KundeInfo, idag = iso(new Date())): Oppgave | null {
  if (!k || !iOppfolging(k) || k.status === 'tidligere' || k.fase === 'ikke-na' || k.fase === 'vent') return null;
  const mote = moteUtenOppfolging(k, idag);
  if (mote) return { prio: 1, type: 'etter-mote', tekst: erGjennomfort(mote) ? `Møtet ${kort(mote.dato)} er avholdt. Registrer neste steg.` : `Møtet ${kort(mote.dato)} er passert, men ikke bekreftet. Registrer hva som skjedde.` };
  if (k.nesteDato && k.nesteDato <= idag) return { prio: 2, type: 'frist', tekst: `${k.nesteDato === idag ? 'Skal følges opp i dag' : `Oppfølgingsfristen ${kort(k.nesteDato)} er passert`}${k.nesteSteg ? `: ${k.nesteSteg}` : '.'}` };
  if (k.avtaltMote && k.avtaltMote < idag && !nesteMote(k, idag) && (!k.sistKontakt || k.sistKontakt < k.avtaltMote) && !(k.moter || []).some((m) => m.dato === k.avtaltMote))
    return { prio: 2, type: 'etter-mote', tekst: `Avtalt møte ${kort(k.avtaltMote)} er passert. Registrer hva som skjedde.` };
  if (nesteMote(k, idag) || (k.nesteDato && k.nesteDato > idag)) return null;
  // Et passert møte som ikke er bekreftet, kan ha vært kontakt. Da varsles det ikke om manglende kontakt for tidlig.
  const sist = [sisteKontakt(k, idag), sistePasserte(k, idag)?.dato].filter(Boolean).sort().pop();
  const siden = sist ? dager(sist, idag) : null;
  if (k.fase === 'tilbud' && (siden == null || siden > 14)) return { prio: 3, type: 'tilbud', tekst: siden == null ? 'Tilbud sendt, ingen kontakt registrert etterpå.' : `Tilbud sendt, ingen kontakt på ${siden} dager.` };
  if (k.fase === 'aktuell') return { prio: 4, type: 'kontakt', tekst: k.nesteSteg ? `Skal kontaktes: ${k.nesteSteg}` : 'Skal kontaktes.' };
  if (k.status === 'kunde' && siden != null && siden > 90) return { prio: 5, type: 'kunde', tekst: `Kunde uten kontakt på ${siden} dager.` };
  if (k.status !== 'kunde' && (siden == null ? !!k.fase : siden > 60)) return { prio: 5, type: 'kontakt', tekst: siden == null ? 'Ingen kontakt registrert.' : `Ingen kontakt på ${siden} dager.` };
  if (!k.ansvarlig) return { prio: 6, type: 'ansvarlig', tekst: 'Mangler ansvarlig rådgiver.' };
  return null;
}

// ---------- Utvalg ----------
/** Kundestatus. Eldre registreringer med fasen «Vunnet» og uten status regnes som kunde. */
export const kundestatus = (k?: KundeInfo): KundeStatus | undefined => k?.status || (k?.fase === 'vunnet' ? 'kunde' : undefined);
/** Fasen som gjelder nå. «Møte avtalt» blir «Møte avholdt» når møtet er gjennomført, og ikke noe nytt møte er avtalt. */
export const gjeldendeFase = (k?: KundeInfo, idag = iso(new Date())): PitchFase | undefined =>
  (k?.fase === 'mote' && !nesteMote(k, idag) && (k.moter || []).some((m) => erHoldt(m, idag)) ? 'avholdt' : k?.fase);
/** Fasen sier at et møte er avtalt, men datoen er passert uten at møtet er bekreftet. */
export const uavklartMote = (k?: KundeInfo, idag = iso(new Date())) => (gjeldendeFase(k, idag) === 'mote' && !nesteMote(k, idag) ? { dato: [k!.avtaltMote, sistePasserte(k, idag)?.dato].filter(Boolean).sort().pop() } : undefined);
export const aktivtSalg = (k?: KundeInfo) => iOppfolging(k) && k!.status !== 'tidligere' && k!.fase !== 'ikke-na';

/** Utvalgene i Salgsoversikten i WA Intern. Adressene i fagdashbordene bruker de samme navnene. */
export type Utvalg = KundeStatus | PitchFase | 'oppfolging' | 'moter';
export const UTVALG: Utvalg[] = ['kunde', 'prospekt', 'tidligere', 'aktuell', 'kontaktet', 'mote', 'avholdt', 'tilbud', 'vunnet', 'vent', 'ikke-na', 'oppfolging', 'moter'];
export function iUtvalg(k: KundeInfo | undefined, u: Utvalg, idag = iso(new Date())): boolean {
  if (!k) return false;
  if (u === 'kunde' || u === 'prospekt' || u === 'tidligere') return kundestatus(k) === u;
  if (u === 'ikke-na') return k.fase === u;
  if (!aktivtSalg(k)) return false;
  return u === 'oppfolging' ? !!oppgave(k, idag) : u === 'moter' ? !!nesteMote(k, idag) : gjeldendeFase(k, idag) === u;
}
/** «tilbud~Geiro» i adressen er utvalget og, når det er valgt, ansvarlig rådgiver. */
export function lesUtvalg(t: string): { utvalg?: Utvalg; ansvarlig: string } {
  const [u, ansvarlig = ''] = t.split('~');
  return { utvalg: (UTVALG as string[]).includes(u) ? (u as Utvalg) : undefined, ansvarlig };
}
