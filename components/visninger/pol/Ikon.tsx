// Enkle strekikoner for Politikk-sidene. Tegnet for dashbordet, 24×24, arver farge fra teksten.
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
