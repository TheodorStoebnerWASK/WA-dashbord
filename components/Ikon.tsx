// Enkle strekikoner og faste farger for alle dashbordene. Tegnet for dashbordet, 24×24, arver farge fra teksten.
// Samme type innhold får samme ikon og farge overalt: reglene under går på etiketten, ikke på enkeltsaker.
const STIER: Record<string, string> = {
  stjerne: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  mikrofon: 'M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3M8 21h8',
  dokument: 'M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6',
  klokke: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  kalender: 'M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1zM4 10h16M8 3v4M16 3v4',
  storting: 'M3 21h18M5 21V11M9 21V11M15 21V11M19 21V11M3 11h18M12 3l9 5H3z',
  pille: 'M10.5 3.5a5 5 0 0 1 7 7l-7 7a5 5 0 0 1-7-7zM7 7l7 7',
  sykehus: 'M4 21V7l8-4 8 4v14M2 21h20M12 8v6M9 11h6M9 21v-4h6v4',
  hjerte: 'M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.5-7 10-7 10z',
  person: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0',
  skjerm: 'M3 4h18v12H3zM8 20h8M12 16v4',
  puls: 'M3 12h4l3-7 4 14 3-7h4',
  sloyfe: 'M12 3a4 4 0 0 0-4 4c0 3 4 7 4 7s4-4 4-7a4 4 0 0 0-4-4zM10 13l-4 8 3-1 1 2 2-6M14 13l4 8-3-1-1 2-2-6',
  vekt: 'M5 4h14l2 16H3zM12 8a3 3 0 0 0-3 3h6a3 3 0 0 0-3-3z',
  vekst: 'M3 17l6-6 4 4 8-8M15 7h6v6',
  eu: 'M12 3l.6 1.3 1.4.2-1 1 .2 1.4-1.2-.7-1.2.7.2-1.4-1-1 1.4-.2zM12 17l.6 1.3 1.4.2-1 1 .2 1.4-1.2-.7-1.2.7.2-1.4-1-1 1.4-.2zM5 10l.6 1.3 1.4.2-1 1 .2 1.4L5 13.2l-1.2.7.2-1.4-1-1 1.4-.2zM19 10l.6 1.3 1.4.2-1 1 .2 1.4-1.2-.7-1.2.7.2-1.4-1-1 1.4-.2z',
  koffert: 'M4 8h16v12H4zM9 8V5h6v3M4 13h16',
  folk: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14.5a6.5 6.5 0 0 1 3.5 5.5',
  bygg: 'M5 21V4h9v17M14 9h5v12M3 21h18M8 8h3M8 12h3M8 16h3',
  penger: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM15 9c-.5-1-1.600-1.500-3-1.500-1.700 0-3 .8-3 2.200 0 3 6 1.600 6 4.600 0 1.400-1.300 2.200-3 2.200-1.400 0-2.500-.5-3-1.500M12 5.500v13',
  graf: 'M4 20h16M7 20v-6M12 20V6M17 20v-9',
  avis: 'M4 5h13v14H6a2 2 0 0 1-2-2zM17 9h3v8a2 2 0 0 1-2 2M7 9h7M7 13h7M7 16h4',
  varsel: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  mal: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 12h.01',
  stemme: 'M4 12v8h16v-8M4 12l2-3M20 12l-2-3M4 12h16M8 12V4h8v8M10.500 7.500l1.200 1.200 2-2.200',
  hus: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-5h4v5',
  kart: 'M12 21s-6-5.700-6-11a6 6 0 0 1 12 0c0 5.300-6 11-6 11zM12 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4z',
  skip: 'M3 15h18l-2 5H5zM6 15V9h10l3 6M9 9V5h3v4',
  fisk: 'M3 12c3-5 10-6 14-1l4-3v8l-4-3c-4 5-11 4-14-1zM8 11h.01',
  tog: 'M6 4h12v12H6zM6 10h12M9 13h.01M15 13h.01M8 16l-2 4M16 16l2 4',
  fly: 'M12 3v18M12 9l9 5M12 9l-9 5M12 18l4 3M12 18l-4 3',
  vei: 'M8 3L4 21M16 3l4 18M12 4v3M12 11v3M12 18v3',
  lyn: 'M13 3L5 14h6l-1 7 8-11h-6z',
  blad: 'M5 19c0-9 5-14 15-14 0 10-5 14-12 14M5 21c1-5 4-8 9-10',
  skjold: 'M12 3l8 3v6c0 5-3.500 7.500-8 9-4.500-1.500-8-4-8-9V6z',
  skole: 'M2 9l10-5 10 5-10 5zM6 11v5c3 3 9 3 12 0v-5M22 9v6',
  klode: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
  drape: 'M12 3s6 7 6 11.500a6 6 0 0 1-12 0C6 10 12 3 12 3z',
  fabrikk: 'M3 21V10l6 4v-4l6 4V4h4v17zM7 17h2M12 17h2',
  nett: 'M12 18h.01M8.500 14.500a5 5 0 0 1 7 0M5.500 11a9.500 9.500 0 0 1 13 0M2.500 7.500a14 14 0 0 1 19 0',
  liste: 'M9 6h11M9 12h11M9 18h11M4.500 6h.01M4.500 12h.01M4.500 18h.01',
  samtale: 'M4 5h16v11H11l-5 4v-4H4z',
  lag: 'M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 16.500l9 5 9-5',
  sok: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM16 16l5 5',
};

export function Ikon({ navn, str = 20 }: { navn: string; str?: number }) {
  return (
    <svg className="pol-ikon" width={str} height={str} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={STIER[navn] || STIER.dokument} />
    </svg>
  );
}

/** Ikon og farge per område i Politikk under utvikling (WA Helse). Ren visning, ingen maskinverdier. */
export const PROSESS_STIL: Record<string, { ikon: string; farge: string }> = {
  legemiddel: { ikon: 'pille', farge: '#1F7A52' },
  sykehusreform: { ikon: 'sykehus', farge: '#2F6F99' },
  eldreomsorg: { ikon: 'hjerte', farge: '#A35714' },
  bpa: { ikon: 'person', farge: '#7A4AA0' },
  digital: { ikon: 'skjerm', farge: '#22709E' },
  medtek: { ikon: 'puls', farge: '#C2410C' },
  kreft: { ikon: 'sloyfe', farge: '#C0397A' },
  overvekt: { ikon: 'vekt', farge: '#8A6100' },
  helsenaering: { ikon: 'vekst', farge: '#237A55' },
  eu: { ikon: 'eu', farge: '#1E4FA0' },
  private: { ikon: 'koffert', farge: '#5B4B8A' },
};

/** Ikon og farge per type politisk utvikling. Alle fargene har nok kontrast til hvit tekst. */
const TYPE_STIL: Record<string, { ikon: string; farge: string }> = {
  Strategi: { ikon: 'stjerne', farge: '#1F7A52' },
  Utredning: { ikon: 'dokument', farge: '#2F6F99' },
  Rapport: { ikon: 'dokument', farge: '#2F6F99' },
  Melding: { ikon: 'dokument', farge: '#5B4B8A' },
  Lovforslag: { ikon: 'storting', farge: '#B23A2A' },
  Proposisjon: { ikon: 'storting', farge: '#B23A2A' },
  Representantforslag: { ikon: 'storting', farge: '#B23A2A' },
  Høring: { ikon: 'mikrofon', farge: '#8A6100' },
  'Høring i Stortinget': { ikon: 'mikrofon', farge: '#8A6100' },
};
export const typeStil = (type: string) => TYPE_STIL[type] || { ikon: 'kalender', farge: '#5E5B55' };

/** Farget ikonflis. */
export function IkonFlis({ ikon, farge, str = 40 }: { ikon: string; farge: string; str?: number }) {
  return (
    <span className="pol-ikonflis" style={{ width: str, height: str, color: farge, background: `${farge}1A` }}>
      <Ikon navn={ikon} str={Math.round(str * 0.55)} />
    </span>
  );
}

export interface Stil { ikon: string; farge: string }
const ROD = '#B23A2A', BLA = '#22709E', GRONN = '#1F7A52', GUL = '#8A6100', LILLA = '#7A4AA0', INDIGO = '#5B4B8A', MARINE = '#1E4FA0', BRUN = '#A35714', GRA = '#5E5B55';
type Regel = [RegExp, string, string];
const finn = (regler: Regel[], t: string): Stil | undefined => { const r = regler.find(([rx]) => rx.test(t)); return r && { ikon: r[1], farge: r[2] }; };

// Etiketter på nøkkeltall og seksjoner. Første treff gjelder.
const ETIKETTER: Regel[] = [
  [/^pitchliste/i, 'liste', BLA],
  [/^kundeoppfølging/i, 'folk', LILLA],
  [/frist|svartid|venter? på|ventes|igjen denne/i, 'klokke', GUL],
  [/høring|innspill/i, 'mikrofon', GUL],
  [/møte|kalender|i salen/i, 'kalender', BLA],
  [/salgsmulighet|tilbud|pitch|følges? opp|oppfølging|bør vurderes|prospekt|aktuell|anbud|^åpne, /i, 'mal', GRONN],
  [/signal|overvåk|varsl|oppmerksomhet|nye treff|vi følger|du følger/i, 'varsel', ROD],
  [/legemid|metode|resept|\bema\b|beslutningsforum|fase 3|sykdom|innført|pipeline/i, 'pille', GRONN],
  [/nyhet|medie|omtale|omtalt|nevnt|publiser|siste (fra|om|nytt)|\bnytt\b/i, 'avis', BRUN],
  [/utgift|inntekt|budsjett|fond|oljepenge|skatt|avgift|gjeld|underskudd|omsetning|resultat|tilskudd|post(er)?\b|kapitler|rente|\bkroner\b|kostnad|brukt|forbruk/i, 'penger', GRONN],
  [/mandat|parti|velger|blokk|(^|\s|menings)måling|stemme|valgdeltakelse|valgkamp|oppslutning|valgt i/i, 'stemme', INDIGO],
  [/kontakt|ansatte|sysselsatt|politiker|representant|rådgiver|medlem|innbygg|leder|ledelse|statsråd|departementsråd|saksordfører|beslutningstak|sammensetning|gruppen|folk|ordfører/i, 'folk', LILLA],
  [/kunde|selskap|virksomhet|sektor|konkurs|direktorat|avdeling/i, 'bygg', BLA],
  [/bnp|vekst|prisvekst|kpi|konjunktur|ledighet|stillinger|impuls|endring|utvikling|statistikk|prognose|over tid|snitt/i, 'vekst', MARINE],
  [/bolig/i, 'hus', BRUN],
  [/kommune|fylke|areal/i, 'kart', BLA],
  [/internasjonal|\beu\b|eøs/i, 'klode', MARINE],
  [/spørsmål|innlegg|debatt|replikk|notat|kommentar/i, 'samtale', BLA],
  [/departement|regjering|storting|komit|votering|vedtak|forslag|politi[sk]|\bsak(er)?\b|saksgang|behandling|prosess/i, 'storting', ROD],
  [/dokument|rapport|utredning|stud|analys|brev/i, 'dokument', INDIGO],
  [/søk|treff/i, 'sok', GRA],
];
export const etikettStil = (tekst: string): Stil => finn(ETIKETTER, tekst) || { ikon: 'graf', farge: GRA };
export const seksjonStil = (tekst: string): Stil => finn(ETIKETTER, tekst) || finn(TEMAER, tekst) || { ikon: 'liste', farge: GRA };

/** Fast stil for nyhetssaker og medier, der etiketten bare er et medienavn. */
export const NYHET_STIL: Stil = { ikon: 'avis', farge: BRUN };

/** Lite ikon foran en kort- eller seksjonstittel. */
export function TittelIkon({ t, str = 18, stil }: { t: string; str?: number; stil?: Stil }) {
  const s = stil || seksjonStil(t);
  return <span className="seksjonsikon" style={{ color: s.farge }}><Ikon navn={s.ikon} str={str} /></span>;
}

// Politikkområder, temaer og sektorer i alle dashbordene, etter navnet.
const TEMAER: Regel[] = [
  [/kreft/i, 'sloyfe', '#C0397A'],
  [/likestilling|kvinnehelse/i, 'folk', '#C0397A'],
  [/legemid|vaksine|sjeldne|farma|\bnye metoder/i, 'pille', GRONN],
  [/psykisk/i, 'samtale', LILLA],
  [/tannhelse|omsorg|familie|barnevern|nav\b|trygd|rehabiliter/i, 'hjerte', BRUN],
  [/sykehus|akuttmedisin|kommunehelse/i, 'sykehus', BLA],
  [/utstyr|diagnost|folkehelse|medtek/i, 'puls', '#C2410C'],
  [/kosthold|overvekt/i, 'vekt', GUL],
  [/fisk|havbruk|sjømat|oppdrett|akvakultur/i, 'fisk', BLA],
  [/offshore|olje|petroleum|verft|industri|leverandør/i, 'fabrikk', BRUN],
  [/forsvar|beredskap|sikkerhet|politi\b|kriminal/i, 'skjold', MARINE],
  [/grønn|klima|miljø|landbruk|\bmat\b|skog|co₂|co2/i, 'blad', GRONN],
  [/rederi|skip|ferje|hurtigbåt|havn|sjøtransport|maritim|sjøfolk|fartøy|flåte/i, 'skip', MARINE],
  [/havvind|kraft|strøm|energi|gass/i, 'lyn', GUL],
  [/luftfart|\bpost\b/i, 'fly', BLA],
  [/jernbane|kollektiv|\bbane\b/i, 'tog', INDIGO],
  [/\bvei\b|samferdsel|transport/i, 'vei', GRA],
  [/vann og avløp|\bvann/i, 'drape', BLA],
  [/ekom|bredbånd|telekom|digital infrastruktur/i, 'nett', MARINE],
  [/digital|e-helse|helsedata|teknologi|\bki\b|\bit\b/i, 'skjerm', BLA],
  [/skole|utdanning|forskning/i, 'skole', INDIGO],
  [/skatt|budsjett|finans|bank|finansiering|rammevilkår|anskaffelse|strømpris|avgift|forsikring/i, 'penger', GRONN],
  [/næring|handel|eksport/i, 'vekst', GRONN],
  [/partier|valg/i, 'stemme', INDIGO],
  [/utenriks|\beu\b|bistand|innvandring|amerikansk|usa/i, 'klode', MARINE],
  [/lov|rett|domstol|kontroll|forvaltning|reform|styring/i, 'storting', ROD],
  [/arbeid|personell|fastlege|bemanning/i, 'folk', LILLA],
  [/bolig|eiendom|bygg/i, 'hus', BRUN],
  [/kommune|distrikt/i, 'kart', BLA],
  [/private/i, 'koffert', INDIGO],
  [/kultur|idrett|medie/i, 'stjerne', LILLA],
  [/reiseliv|opplevelse/i, 'kart', BRUN],
  [/rådgivning/i, 'koffert', INDIGO],
  [/organisasjon|klynge/i, 'folk', LILLA],
  [/helse/i, 'puls', ROD],
];
export const temaStil = (navn: string): Stil => finn(TEMAER, navn) || { ikon: 'dokument', farge: GRA };

export const FANE_IKON: Record<string, string> = {
  oversikt: 'hus', kunder: 'mal', marked: 'graf', anbud: 'dokument', nyheter: 'avis', politikk: 'storting',
  stortinget: 'storting', regjering: 'bygg', okonomi: 'penger', opinion: 'stemme', lokal: 'kart',
};
