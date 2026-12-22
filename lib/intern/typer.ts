// WA Intern: felles typer. Selve innholdet ligger privat i lagringen, aldri i repoet.
import type { KundeKontakt, KundeStatus, PitchFase } from '../types';

export type InternSektor = 'helse' | 'maritim' | 'kritisk' | 'pa';
export const INTERN_SEKTORER: { id: InternSektor; navn: string; kort: string; sti: string; om: string; ikon: string; farge: string }[] = [
  { id: 'helse', navn: 'WA Helse', kort: 'Helse', sti: '/helse', om: 'Helsenæring og Access', ikon: 'hjerte', farge: '#1F7A52' },
  { id: 'maritim', navn: 'WA Maritim', kort: 'Maritim', sti: '/maritim', om: 'Maritim næring', ikon: 'skip', farge: '#22709E' },
  { id: 'kritisk', navn: 'WA Kritisk infrastruktur', kort: 'Kritisk', sti: '/kritisk', om: 'Sikkerhet og beredskap', ikon: 'skjold', farge: '#A35714' },
  { id: 'pa', navn: 'WA Public Affairs', kort: 'PA', sti: '/pa', om: 'Politikk og myndighetskontakt', ikon: 'storting', farge: '#5B4B8A' },
];
export const sektorInfo = (id?: string) => INTERN_SEKTORER.find((s) => s.id === id);

/** Det ett dashbord har registrert om virksomheten. */
export interface Del {
  sektor: InternSektor; nokkel: string; status?: KundeStatus; fase?: PitchFase; ansvarlig?: string;
  sistKontakt?: string; nesteMote?: string; nesteSteg?: string; nesteDato?: string; notater: number;
}
export interface InternMote { id: string; dato: string; tid?: string; tema: string; deltakere?: string; eksterne?: string; ansvarlig?: string; sted?: string; nesteSteg?: string; sektor: InternSektor }

/** Én virksomhet på tvers av dashbordene, med det WA Intern legger til. */
export interface Virksomhet {
  id: string; orgnr?: string; navn: string; logo?: string;
  deler: Del[];
  status?: KundeStatus; fase?: PitchFase; ansvarlige: string[];
  sistKontakt?: string; nesteMote?: string; avtaltMote?: string; nesteSteg?: string; nesteDato?: string; endret?: string;
  kontakter: (KundeKontakt & { sektor: InternSektor })[]; moter: InternMote[];
  tilbudsverdi?: number; tilbudsfrist?: string; tjenester: string[]; aktuelle: string[];
}
/** Lagres i WA Intern per virksomhet. */
export interface VirksomhetTillegg { tilbudsverdi?: number; tilbudsfrist?: string; tjenester?: string[]; aktuelle?: string[]; endret?: string; endretAv?: string }

export const PROSJEKT_STATUS = { planlagt: 'Planlagt', pagar: 'Pågår', irute: 'I rute', risiko: 'Forsinket', pause: 'På pause', ferdig: 'Avsluttet' } as const;
export type ProsjektStatus = keyof typeof PROSJEKT_STATUS;
export const PROSJEKT_FARGE: Record<ProsjektStatus, string> = { planlagt: '#6F6B62', pagar: '#22709E', irute: '#1F7A52', risiko: '#B23A2A', pause: '#8A6100', ferdig: '#5E5B55' };
export interface Leveranse { id: string; tittel: string; dato?: string; ansvarlig?: string; ferdig?: boolean }
export interface Lenke { id: string; tittel: string; url: string; type?: string }
export interface Prosjekt {
  id: string; navn: string; sektor: InternSektor; kunde?: string; kundeNavn?: string; ansvarlig?: string;
  /** Rådgiver-id og planlagte timer per uke i prosjektperioden */
  team: { r: string; timer: number }[];
  start?: string; slutt?: string; status: ProsjektStatus; tjenester?: string[]; leveranser: Leveranse[]; lenker: Lenke[];
  endret?: string; endretAv?: string;
}
export interface Fravaer { id: string; fra: string; til: string }
export interface RadgiverInfo {
  navn?: string; tittel?: string; timerUke?: number; kompetanse?: string[]; sektorer?: InternSektor[]; erfaring?: string;
  referanser?: string[]; cv?: string; fravaer?: Fravaer[]; skjult?: boolean; endret?: string; endretAv?: string;
}
export interface Radgiver extends RadgiverInfo { id: string; navn: string; fullt: string; bilde?: boolean; team: InternSektor[]; egen?: boolean }
export interface TjenesteInfo { navn?: string; beskrivelse?: string; referanser?: string[]; lenker?: Lenke[]; skjult?: boolean; endret?: string; endretAv?: string }
export interface Tjeneste extends TjenesteInfo { id: string; navn: string; beskrivelse: string; ikon: string; farge: string; referanser: string[]; lenker: Lenke[] }

export const RESSURS_KATEGORIER = [
  { id: 'casebank', navn: 'Casebank', ikon: 'stjerne', farge: '#1F7A52' },
  { id: 'tilbud', navn: 'Tilbud og salgspresentasjoner', ikon: 'graf', farge: '#7A4FB0' },
  { id: 'cv', navn: 'Rådgivernes CV-er', ikon: 'person', farge: '#22709E' },
  { id: 'strategi', navn: 'Strategier for satsingsområdene', ikon: 'mal', farge: '#5B4B8A' },
  { id: 'maler', navn: 'Maler og arbeidsmetoder', ikon: 'dokument', farge: '#8A6100' },
  { id: 'kurs', navn: 'Kurs og leveranser', ikon: 'skole', farge: '#C2410C' },
  { id: 'arendalsuka', navn: 'Arendalsuka 2027', ikon: 'kalender', farge: '#2F6F99' },
] as const;
export interface Ressurs { id: string; kategori: string; tittel: string; url: string; mappe?: boolean; sektor?: InternSektor; av?: string; dato?: string }

export interface InternLager {
  virksomheter: Record<string, VirksomhetTillegg>;
  /** «sektor:nøkkel» → org.nr., for selskaper som mangler org.nr. i dashbordets egen liste */
  koblinger: Record<string, string>;
  prosjekter: Prosjekt[]; radgivere: Record<string, RadgiverInfo>; tjenester: Record<string, TjenesteInfo>;
  tjenesterBekreftet?: { av: string; dato: string }; ressurser: Ressurs[];
}
export const TOMT_LAGER: InternLager = { virksomheter: {}, koblinger: {}, prosjekter: [], radgivere: {}, tjenester: {}, ressurser: [] };

export interface UkeTall { uke: string; planlagt: number; tilgjengelig: number; andel: number | null; oppdrag: { navn: string; timer: number }[] }
export interface KapasitetRad { r: string; registrert: boolean; uker: UkeTall[] }
export interface InternSvar {
  aktivert: boolean; feil?: string; sektorer: InternSektor[]; idag: string;
  virksomheter: Virksomhet[]; prosjekter: Prosjekt[]; radgivere: Radgiver[]; tjenester: Tjeneste[]; tjenesterBekreftet?: { av: string; dato: string };
  skjulteTjenester: { id: string; navn: string; beskrivelse: string }[];
  ressurser: Ressurs[]; kapasitet: KapasitetRad[]; uker: string[];
  /** Dashbord der kundedataene ikke lot seg lese, så tallene ikke ser komplette ut når de ikke er det */
  mangler: InternSektor[];
}
