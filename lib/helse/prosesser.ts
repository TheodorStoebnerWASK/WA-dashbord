// WA Helse › Politikk under utvikling: overvåkingsområder for 2027. Vanlig kode, ingen KI.
// Status, saksgang, beslutningstakere og frister hentes fra dokumenterte elementer (Stortinget, regjeringen.no,
// Nye metoder). Områdene er et forslag til hva vi følger, ikke bekreftede beslutninger eller publiseringer.
import cfg from '@/config/helse/prosesser.json';
import { grupperUtviklinger, iDag, skjultHoring, utviklingType, type KalHendelse, type Utvikling, type UtviklingType } from '@/lib/politikk';
import type { Data, Element } from '@/lib/types';
import { SPORSMAL_TYPER } from '@/lib/types';

export interface HelseProsess { id: string; navn: string; ansvarlig: string; etater: string[]; hva: string; konsekvenser: string; sektorer: string[]; temaer: string[]; re: string }
export const HELSE_PROSESSER = (cfg.prosesser as HelseProsess[]).map((p) => ({ ...p, rx: new RegExp(p.re, 'iu') }));
export type HelseProsessDef = (typeof HELSE_PROSESSER)[number];

const tekst = (e: Element) => `${e.tittel}. ${e.fullTittel || ''}. ${e.beskrivelse || ''}`;
const dag = (s?: string) => (s || '').slice(0, 10);
const dagerSiden = (s: string) => (Date.now() - new Date(s).getTime()) / 864e5;

/** Dokumenttyper som sier noe om hvor politikken står (ikke spørsmål, nyheter eller presseinvitasjoner) */
const STATUS_TYPER: UtviklingType[] = ['Strategi', 'Utredning', 'Melding', 'Lovforslag', 'Proposisjon', 'Høring', 'Budsjett', 'Ikrafttredelse', 'Forskrift', 'Rapport', 'Representantforslag', 'Høring i Stortinget'];

export interface Beslutningstaker { id?: string; navn: string; rolle: string; parti?: string }

export interface ProsessStatus {
  p: HelseProsessDef;
  elementer: Element[];
  /** Siste dokumenterte steg (dokumenttype fra kilden) */
  status?: Utvikling;
  saksgang: Utvikling[];
  aktivitet90: number;
  sporsmal365: number;
  beslutningstakere: Beslutningstaker[];
  sist?: string;
}

export function prosessElementer(data: Data, p: HelseProsessDef) {
  return data.elementer.filter((e) => p.rx.test(tekst(e)) && !skjultHoring(data, e)).sort((a, b) => dag(b.dato).localeCompare(dag(a.dato)));
}

export function prosessStatus(data: Data, p: HelseProsessDef): ProsessStatus {
  const el = prosessElementer(data, p);
  // Status og saksgang bygger bare på dokumenter der området står i tittelen; treff i omtalen kan være en bisetning
  const iTittel = el.filter((e) => p.rx.test(`${e.tittel}. ${e.fullTittel || ''}`));
  const utv = grupperUtviklinger(iTittel, 730);
  const dok = utv.filter((u) => STATUS_TYPER.includes(u.type)).sort((a, b) => b.sist.localeCompare(a.sist));
  const saksgang = [...dok].sort((a, b) => a.forst.localeCompare(b.forst)).slice(-12);
  // Beslutningstakere: statsråden og representanter med en dokumentert rolle i områdets saker siste to år.
  // Antall spørsmål brukes ikke som mål på innflytelse; rollen vises, ikke en rangering.
  const roller = new Map<string, Set<string>>();
  const leggTil = (id: string | undefined, r: string) => { if (!id || !data.personer[id]) return; if (!roller.has(id)) roller.set(id, new Set()); roller.get(id)!.add(r); };
  for (const e of el) {
    if (!e.dato || dagerSiden(e.dato) > 730) continue;
    for (const id of e.saksordforere || []) leggTil(id, 'Saksordfører');
    for (const id of e.forslagstillere || []) leggTil(id, 'Forslagsstiller');
    if (SPORSMAL_TYPER.includes(e.type)) leggTil(e.fra, 'Har stilt spørsmål');
  }
  const rang = (s: Set<string>) => (s.has('Saksordfører') ? 0 : s.has('Forslagsstiller') ? 1 : 2);
  const reps = [...roller.entries()].sort((a, b) => rang(a[1]) - rang(b[1]) || data.personer[a[0]].navn.localeCompare(data.personer[b[0]].navn, 'nb'))
    .slice(0, 8).map(([id, r]) => ({ id, navn: data.personer[id].navn, parti: data.personer[id].parti, rolle: [...r].join(', ') }));
  const hod = (data as unknown as { hod?: { personer?: { navn: string; rolle: string; parti?: string; statsraad?: boolean }[] } }).hod?.personer || [];
  const statsrad = hod.filter((x) => x.statsraad).map((x) => ({ navn: x.navn, rolle: x.rolle, parti: x.parti }));
  return {
    p, elementer: el, status: dok[0], saksgang,
    aktivitet90: el.filter((e) => e.dato && dagerSiden(e.dato) <= 90).length,
    sporsmal365: el.filter((e) => SPORSMAL_TYPER.includes(e.type) && e.dato && dagerSiden(e.dato) <= 365).length,
    beslutningstakere: [...statsrad, ...reps],
    sist: el.find((e) => e.dato && dag(e.dato) <= iDag())?.dato, // fremtidige høringsdatoer er ikke aktivitet
  };
}

/** Kommende hendelser i kalenderen som hører til området: koblet element eller treff i tittelen */
export function prosessFrister(kal: KalHendelse[], s: ProsessStatus) {
  const ider = new Set(s.elementer.map((e) => e.id));
  return kal.filter((h) => dag(h.dato) >= iDag() && ((h.element && ider.has(h.element)) || s.p.rx.test(`${h.tittel} ${h.detalj || ''}`)))
    .sort((a, b) => a.dato.localeCompare(b.dato));
}

/** Områdene et element hører til (brukes på forsiden og i saksprofilen) */
export const prosesserFor = (e: Element) => HELSE_PROSESSER.filter((p) => p.rx.test(tekst(e)));

/** Tekst om statusen: dokumenttype og dato fra kilden, ikke en vurdering */
export function statusTekst(s: ProsessStatus) {
  if (!s.status) return 'Ingen dokumentert utvikling siste to år.';
  return `${s.status.type}: ${s.status.tittel}`;
}

export { utviklingType };
