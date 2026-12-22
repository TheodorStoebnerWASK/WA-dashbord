// Omregning av regnskap til kroner: årsgjennomsnitt fra Norges Bank for regnskapsåret (data/valutakurser.json, hentes i nattkjøringen).
import kurser from '@/data/valutakurser.json';

const K = kurser as { kilde?: string; aar: Record<string, Record<string, number>>; standard: Record<string, number> };

/** Kursen for regnskapsåret, ellers nærmeste år, ellers en omtrentlig standardkurs. null når valutaen er ukjent. */
export function kurs(valuta = 'NOK', aar?: number): number | null {
  if (valuta === 'NOK') return 1;
  const rad = K.aar[valuta] || {};
  const mal = aar ?? 9999;
  const naer = Object.keys(rad).sort((a, b) => Math.abs(Number(a) - mal) - Math.abs(Number(b) - mal))[0];
  return rad[String(mal)] ?? rad[naer] ?? K.standard[valuta] ?? null;
}
/** Beløp i kroner. Manglende tall forblir manglende, aldri null kroner. */
export function tilNok(v: number | null | undefined, valuta = 'NOK', aar?: number): number | null {
  const k = kurs(valuta, aar);
  return v == null || k == null ? null : Math.round(v * k);
}
export const offisiellKurs = (valuta: string, aar: number) => K.aar[valuta]?.[String(aar)] != null;
