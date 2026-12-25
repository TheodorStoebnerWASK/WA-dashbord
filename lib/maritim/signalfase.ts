// Fasen på hvert signal i WA Maritim. Kilden sier ikke nok: direktorater, EU-byråer og IMO publiserer både høringer,
// vedtak og vanlige nyheter i samme strøm. Tittelen avgjør derfor fasen for kilder uten fast dokumenttype. Ingen KI.
import raa from '@/data/maritim/signaler.json';

export interface MaritimSignal {
  id: string; kilde: string; kildeNavn: string; nivaa: string; gruppe: string; fase: number; signaltype?: string;
  tittel: string; utdrag?: string; url: string; dato: string; forstSett?: string; frist?: string; euFase?: string; etat?: string; antall?: number;
}
export interface SignalData { oppdatert: string; kilder: { id: string; navn: string; nivaa: string; antall: number; feil?: string }[]; signaler: MaritimSignal[] }

const FORSLAG = /høring|høyring|forslag|foreslår|foreslås|innspill|consultation|propos|call for evidence|draft/i;
const VEDTATT = /(?<!\p{L})(innfører|vedtatt|fastsatt|fastset|trer i kraft|viderefører|vidarefører|endrer krav|endringer i .*forskrift|endringar i .*forskrift|ny(?:e)? (?:\p{L}*forskrift|krav|regler)|nye \p{L}*krav|avgifter i 20\d\d|utvides|adopts?|agrees?|approves?|enters into force|reach(?:es|ed) agreement)(?!\p{L})/iu;
const TIDLIG = /(?<!\p{L})(vurderer|utreder|utgreier|utredning|ny rapport|kvoteråd\p{L}*|kvoterådet|anbefaler|tilrår|strategi|åpner for|new study|study|moves towards|next steps|sets out|roadmap)(?!\p{L})/iu;
// Kilder med blandet innhold (nyhetsstrømmer). De andre har én dokumenttype per kilde og beholder fasen sin.
const BLANDET = new Set(['fiskeridir-nyheter', 'sdir-nyheter', 'kystverket', 'miljodir', 'forskningsradet', 'enova', 'hi', 'eu-mare', 'emsa', 'imo']);
const EU_FASE: Record<string, string> = { PLANNING_WORKFLOW: 'Planlagt', ISC_WORKFLOW: 'Til behandling i Kommisjonen' };

export function signalFase(s: Pick<MaritimSignal, 'kilde' | 'fase' | 'tittel' | 'euFase'>): number {
  if (s.kilde === 'eu-hys') return s.euFase === 'Vedtatt' ? 3 : s.euFase === 'Offentlig høring' || s.euFase === 'Utkast til rettsakt' ? 2 : 1;
  if (!BLANDET.has(s.kilde)) return s.fase;
  return FORSLAG.test(s.tittel) ? 2 : VEDTATT.test(s.tittel) ? 3 : TIDLIG.test(s.tittel) ? 1 : 4;
}

/** Signalene med riktig fase, uten henlagte EU-initiativer og uten dokumentnummer foran tittelen */
export const MARITIME_SIGNALER: SignalData = (() => {
  const d = raa as unknown as SignalData;
  return {
    ...d,
    signaler: d.signaler.filter((s) => s.euFase !== 'ABANDONED').map((s) => ({
      ...s, tittel: s.tittel.replace(/^CELEX:\S+?:\s*/, ''), fase: signalFase(s),
      euFase: s.euFase ? EU_FASE[s.euFase] || (/^[A-Z_]+$/.test(s.euFase) ? undefined : s.euFase) : undefined,
      signaltype: s.kilde === 'eu-hys' && s.euFase === 'Vedtatt' ? 'Vedtatt' : s.signaltype,
    })),
  };
})();
