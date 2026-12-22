// Valutakurser til omregning av regnskap: årsgjennomsnitt fra Norges Bank (data/valutakurser.json).
// Finnes ikke kursen for et år, brukes nærmeste år, og til slutt en omtrentlig standardkurs.
import { readFileSync } from 'node:fs';

const FIL = new URL('../../data/valutakurser.json', import.meta.url);
export const lesKurser = () => { try { return JSON.parse(readFileSync(FIL, 'utf8')); } catch { return { aar: {}, standard: {} }; } };

export function lagTilNok(k = lesKurser()) {
  return (v, valuta, aar) => {
    if (v == null) return null;
    if (!valuta || valuta === 'NOK') return v;
    const rad = k.aar?.[valuta] || {};
    const naer = Object.keys(rad).sort((a, b) => Math.abs(a - aar) - Math.abs(b - aar))[0];
    const kurs = rad[aar] ?? rad[naer] ?? k.standard?.[valuta];
    return kurs ? Math.round(v * kurs) : null;
  };
}

/** Årsgjennomsnitt siden 2020. SEK og DKK noteres per 100 enheter (UNIT_MULT 2) og regnes om til én enhet. */
export async function hentKurser(gammel = lesKurser()) {
  const res = await fetch('https://data.norges-bank.no/api/data/EXR/A.EUR+USD+SEK+DKK+GBP+CHF.NOK.SP?format=csv&startPeriod=2020&locale=no', { signal: AbortSignal.timeout(30000) });
  if (!res.ok) throw new Error(`Norges Bank ${res.status}`);
  const [hode, ...rader] = (await res.text()).replace(/^\uFEFF/, '').trim().split(/\r?\n/).map((l) => l.split(';').map((c) => c.replace(/^"|"$/g, '')));
  const i = (n) => hode.indexOf(n);
  const [b, u, t, o] = [i('BASE_CUR'), i('UNIT_MULT'), i('TIME_PERIOD'), i('OBS_VALUE')];
  if ([b, u, t, o].includes(-1)) throw new Error('Norges Bank: ukjent format');
  const aar = {};
  for (const r of rader) {
    const v = Number(String(r[o]).replace(',', '.'));
    if (v > 0) (aar[r[b]] ||= {})[r[t]] = Number((v / 10 ** Number(r[u] || 0)).toFixed(4));
  }
  if (!aar.EUR || !aar.USD) throw new Error('Norges Bank: ingen kurser');
  return { ...gammel, kilde: 'Norges Bank, årsgjennomsnitt', hentet: new Date().toISOString(), aar };
}
