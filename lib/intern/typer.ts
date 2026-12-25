// WA Intern: felles typer. Selve innholdet ligger privat i lagringen, aldri i repoet.
import type { Dreiebok } from './arendalsuka';
import type { Case } from './casebank';
import type { Oppgave, Utvalg } from '../salgsregler';
import type { KundeKontakt, KundeStatus, PitchFase } from '../types';

export type InternSektor = 'helse' | 'maritim' | 'kritisk' | 'pa' | 'annet';
/** De fire fagdashbordene */
export const INTERN_SEKTORER: { id: InternSektor; navn: string; kort: string; sti: string; om: string; ikon: string; farge: string }[] = [
  { id: 'helse', navn: 'WA Helse', kort: 'Helse', sti: '/helse', om: 'Legemidler, markedsadgang og helsepolitikk', ikon: 'hjerte', farge: '#1F7A52' },
  { id: 'maritim', navn: 'WA Maritim', kort: 'Maritim', sti: '/maritim', om: 'Shipping, offshore, sjømat og havbruk', ikon: 'skip', farge: '#22709E' },
  { id: 'kritisk', navn: 'WA Kritisk infrastruktur', kort: 'Kritisk', sti: '/kritisk', om: 'Energi, samferdsel, forsvar, beredskap og digital infrastruktur', ikon: 'skjold', farge: '#A35714' },
  { id: 'pa', navn: 'WA Public Affairs', kort: 'PA', sti: '/pa', om: 'Politisk analyse og myndighetskontakt', ikon: 'storting', farge: '#5B4B8A' },
];
/** Kunder som ikke hører til noe fagdashbord. De har sitt eget register og vises bare i WA Intern. */
export const ANDRE: (typeof INTERN_SEKTORER)[number] = { id: 'annet', navn: 'Utenfor fagområdene', kort: 'Andre', sti: '/intern', om: '', ikon: 'bygg', farge: '#8A3B5E' };
export const ALLE_OMRADER = [...INTERN_SEKTORER, ANDRE];
export const sektorInfo = (id?: string) => ALLE_OMRADER.find((s) => s.id === id);

/** Det ett dashbord har registrert om virksomheten. */
export interface Del {
  sektor: InternSektor; nokkel: string; status?: KundeStatus; fase?: PitchFase; ansvarlig?: string;
  sistKontakt?: string; nesteMote?: string; nesteSteg?: string; nesteDato?: string; notater: number;
  /** Utvalgene registreringen er med i, etter de samme reglene som i fagdashbordet */
  utvalg: Utvalg[]; oppgave?: Oppgave;
  /** Salgsfasen sier «Møte avtalt», men møtet er passert */
  motestatus?: { lagret: PitchFase; dato?: string; avholdt: boolean };
}
export interface InternMote { id: string; dato: string; tid?: string; tema: string; deltakere?: string; eksterne?: string; ansvarlig?: string; sted?: string; nesteSteg?: string; sektor: InternSektor; nokkel?: string; booketAv?: string; booketDato?: string; gjennomfort?: boolean; moteansvarlig?: string; felles?: string; ulike?: string[]; utfall?: { av: string; dato: string; innlogget?: true } }

/** Én virksomhet på tvers av dashbordene, med det WA Intern legger til. */
export interface Virksomhet {
  id: string; orgnr?: string; navn: string; logo?: string; bransje?: string;
  /** Id-er virksomheten har hatt før den fikk org.nr. Prosjekter og salgsmuligheter kan fortsatt vise til dem. */
  tidligere?: string[];
  deler: Del[];
  status?: KundeStatus; fase?: PitchFase; ansvarlige: string[];
  sistKontakt?: string; nesteMote?: string; avtaltMote?: string; nesteSteg?: string; nesteDato?: string; endret?: string;
  kontakter: (KundeKontakt & { sektor: InternSektor })[]; moter: InternMote[];
  /** Første registrerte kontaktperson, for tabellene. Telefon og e-post hentes bare i profilen. */
  kontakt?: { navn: string; rolle?: string; antall: number };
  tilbudsverdi?: number; tilbudsfrist?: string; tjenester: string[]; aktuelle: string[];
}
/** Er virksomheten kunde, er kundeansvarlig den som er ansvarlig i fagområdet der den er det. Ellers alle som er ansvarlige. */
export const kundeansvarlige = (v: Pick<Virksomhet, 'status' | 'ansvarlige' | 'deler'>) =>
  (v.status === 'kunde' ? [...new Set(v.deler.filter((x) => x.status === 'kunde').flatMap((x) => x.ansvarlig || []))] : v.ansvarlige);
export type MulighetStatus = 'apen' | 'vunnet' | 'tapt' | 'avvist';
export const MULIGHET_STATUS: Record<MulighetStatus, string> = { apen: 'Åpen', vunnet: 'Vunnet', tapt: 'Tapt', avvist: 'Avvist' };
/** Én salgsmulighet. En virksomhet kan ha flere samtidig, i ulike fagområder og for ulike tjenester eller oppdrag. */
export interface Salgsmulighet {
  id: string; virksomhet: string; virksomhetNavn: string; navn: string; sektor: InternSektor; status: MulighetStatus; fase: PitchFase;
  ansvarlig?: string; tjenester: string[]; verdi?: number; frist?: string; nesteSteg?: string; nesteDato?: string; behov?: string;
  /** Den politiske saken muligheten kommer fra */
  kilde?: { id?: string; tittel: string; url?: string };
  prosjekt?: string; historikk: { dato: string; av: string; hva: string; innlogget?: true }[]; opprettet: string; endret: string; endretAv: string; endretInnlogget?: true;
}
/** Lagres i WA Intern per virksomhet. */
export interface VirksomhetTillegg { tilbudsverdi?: number; tilbudsfrist?: string; tjenester?: string[]; aktuelle?: string[]; endret?: string; endretAv?: string; endretInnlogget?: true }

export const PROSJEKT_STATUS = { planlagt: 'Planlagt', pagar: 'Pågår', irute: 'Pågår', risiko: 'Pågår', pause: 'På pause', ferdig: 'Avsluttet' } as const;
export type ProsjektStatus = keyof typeof PROSJEKT_STATUS;
/** Statusene som tilbys. De eldre verdiene beholdes der de er lagret. Forsinkelser følger av leveransene. */
export const PROSJEKT_VALG: ProsjektStatus[] = ['planlagt', 'pagar', 'pause', 'ferdig'];
export const PROSJEKT_ELDRE: Partial<Record<ProsjektStatus, string>> = { irute: 'I rute (eldre registrering)', risiko: 'Forsinket (eldre registrering)' };
/** Leveranser med passert dato som ikke er ferdige. */
export const forsinkede = (p: Pick<Prosjekt, 'status' | 'leveranser'>, idag: string) => (p.status === 'ferdig' || p.status === 'pause' ? [] : p.leveranser.filter((l) => !l.ferdig && !!l.dato && l.dato < idag));
export const PROSJEKT_FARGE: Record<ProsjektStatus, string> = { planlagt: '#6F6B62', pagar: '#22709E', irute: '#22709E', risiko: '#22709E', pause: '#8A6100', ferdig: '#5E5B55' };
export interface Leveranse { id: string; tittel: string; dato?: string; ansvarlig?: string; ferdig?: boolean }
/** «tekst» og «kunde» brukes på casebeskrivelser. Et case kan stå uten lenke når teksten er skrevet inn. */
export interface Lenke { id: string; tittel: string; url: string; type?: string; tekst?: string; kunde?: string }
export interface Prosjekt {
  id: string; navn: string; sektor: InternSektor; kunde?: string; kundeNavn?: string; ansvarlig?: string;
  /** Rådgiver-id og planlagte timer per uke i prosjektperioden */
  team: { r: string; timer: number }[];
  beskrivelse?: string; /** Lenken med type «mappe» er prosjektmappen */
  start?: string; slutt?: string; status: ProsjektStatus; tjenester?: string[]; leveranser: Leveranse[]; lenker: Lenke[];
  endret?: string; endretAv?: string; endretInnlogget?: true;
}
export interface Fravaer { id: string; fra: string; til: string }
/** Kompetansenivå: grunnleggende, god eller svært god */
export type Niva = 1 | 2 | 3;
/** Arbeid for en kunde som ikke er ført som oppdrag. Vises bare for dem som har tilgang til fagområdet. */
export interface Jobbet { id: string; kunde?: string; kundeNavn: string; sektor: InternSektor; hva: string; rolle?: string; /** Årstall */ fra?: string; til?: string; tjenester?: string[] }
export interface RadgiverInfo {
  navn?: string; tittel?: string; timerUke?: number; kompetanse?: string[]; sektorer?: InternSektor[]; erfaring?: string;
  referanser?: string[]; cv?: string; fravaer?: Fravaer[]; skjult?: boolean; endret?: string; endretAv?: string; endretInnlogget?: true;
  /** Kort omtale, fagkompetanse og utdanning. «kompetanse» over er tjenestene i katalogen. */
  omtale?: string; fag?: string[]; utdanning?: string;
  /** Tekst som navngir kunder. Sendes bare til dem som har tilgang til alle fagområdene. */
  kundeerfaring?: string; kundeerfaringSkjult?: boolean;
  /** Opplysninger som må bekreftes av rådgiveren */
  bekreft?: string[];
  /** Nivå og ønsker, per tjeneste-id eller fag slik det står i «fag» */
  niva?: Record<string, Niva>; vil?: string[];
  jobbet?: Jobbet[];
}
export interface Radgiver extends RadgiverInfo { id: string; navn: string; fullt: string; bilde?: boolean; team: InternSektor[]; egen?: boolean }
export interface TjenesteInfo { navn?: string; beskrivelse?: string; referanser?: string[]; lenker?: Lenke[]; skjult?: boolean; endret?: string; endretAv?: string; endretInnlogget?: true }
export interface Tjeneste extends TjenesteInfo { id: string; navn: string; beskrivelse: string; ikon: string; farge: string; referanser: string[]; lenker: Lenke[] }

export const RESSURS_KATEGORIER = [
  { id: 'casebank', navn: 'Casebank', ikon: 'stjerne', farge: '#1F7A52' },
  { id: 'tilbud', navn: 'Tilbud og salgspresentasjoner', ikon: 'graf', farge: '#7A4FB0' },
  { id: 'cv', navn: 'Rådgivernes CV-er', ikon: 'person', farge: '#22709E' },
  { id: 'strategi', navn: 'Strategier for fagområdene', ikon: 'mal', farge: '#5B4B8A' },
  { id: 'maler', navn: 'Maler og arbeidsmetoder', ikon: 'dokument', farge: '#8A6100' },
  { id: 'kurs', navn: 'Kurs og leveranser', ikon: 'skole', farge: '#C2410C' },
  { id: 'arendalsuka', navn: 'Arendalsuka 2027', ikon: 'kalender', farge: '#2F6F99' },
] as const;
/** «type» skiller salgspresentasjonen og den interne planen for Arendalsuka fra andre lenker. */
export interface Ressurs { type?: 'presentasjon' | 'plan'; id: string; kategori: string; tittel: string; url: string; mappe?: boolean; sektor?: InternSektor; av?: string; innlogget?: true; dato?: string }

export interface InternLager {
  virksomheter: Record<string, VirksomhetTillegg>;
  /** «sektor:nøkkel» → org.nr., for selskaper som mangler org.nr. i dashbordets egen liste */
  koblinger: Record<string, string>;
  prosjekter: Prosjekt[]; radgivere: Record<string, RadgiverInfo>; tjenester: Record<string, TjenesteInfo>;
  tjenesterBekreftet?: { av: string; dato: string; innlogget?: true }; ressurser: Ressurs[];
  muligheter: Salgsmulighet[];
  /** «virksomhet~org.nr.» som en rådgiver har sagt at ikke er samme virksomhet */
  ikkeSamme: string[];
  /** Virksomhet → fagområdene en rådgiver har bekreftet at er riktige */
  omradeOk?: Record<string, string>;
  arendalsuka?: Dreiebok; caser: Case[];
}
export const TOMT_LAGER: InternLager = { virksomheter: {}, koblinger: {}, prosjekter: [], radgivere: {}, tjenester: {}, ressurser: [], muligheter: [], ikkeSamme: [], caser: [] };
export const hoererTil = (v: Pick<Virksomhet, 'id' | 'tidligere'>, id?: string) => !!id && (v.id === id || !!v.tidligere?.includes(id));
/** Finner virksomheten fra profiladressen: id-en, eller «fagområde:nøkkel» fra et fagdashbord. */
export const finnVirksomhet = (liste: Virksomhet[], id: string) => liste.find((v) => hoererTil(v, id)) || liste.find((v) => v.deler.some((x) => `${x.sektor}:${x.nokkel}` === id));

export interface UkeTall { uke: string; planlagt: number; tilgjengelig: number; andel: number | null; oppdrag: { navn: string; timer: number }[]; /** Oppdrag i uken der rådgiveren står på teamet uten planlagte timer */ mangler?: number }
export interface KapasitetRad { r: string; registrert: boolean; uker: UkeTall[] }
export interface InternSvar {
  aktivert: boolean; feil?: string; sektorer: InternSektor[]; idag: string;
  /** Den innloggede. null når det bare er brukt felles passord, da velges navnet i «Du er». */
  bruker: { id: string; navn: string; fullt: string } | null;
  /** Kan hente inn filer, slå sammen registreringer og gjenopprette. Krever Microsoft-innlogging */
  administrator: boolean;
  oppsett: { microsoft: boolean; administratorer: boolean; egenKopi: boolean };
  muligheter: Salgsmulighet[];
  virksomheter: Virksomhet[]; prosjekter: Prosjekt[]; radgivere: Radgiver[]; tjenester: Tjeneste[]; tjenesterBekreftet?: { av: string; dato: string; innlogget?: true };
  skjulteTjenester: { id: string; navn: string; beskrivelse: string }[];
  ressurser: Ressurs[]; caser: Case[]; kapasitet: KapasitetRad[]; uker: string[]; arendalsuka?: Dreiebok;
  /** Dashbord der kundedataene ikke lot seg lese, så tallene ikke ser komplette ut når de ikke er det */
  mangler: InternSektor[];
}
