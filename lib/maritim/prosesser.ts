// Politisk radar 2027 (WA Maritim): faste prosesser som følges før noe er publisert. Vanlig kode, ingen KI.
// Treff i PA-radarens saker, de maritime kildene (direktorater, EU, IMO, postjournaler) og nyhetene.
// Ingen antatte frister: en dato vises bare når kilden har den.
import cfg from '@/config/maritim/prosesser.json';
import { MARITIME_SIGNALER } from './signalfase';
import nyheter from '@/data/maritim/nyheter.json';

export interface Prosess { id: string; navn: string; ansvarlig: string; bakgrunn: string; /** Hvem som berøres, og hvordan */ relevans: string; /** Hva WA kan bistå med */ inngang: string; re: string }
export interface ProsessTreff { kilde: string; tittel: string; dato?: string; url?: string; sak?: string; art: 'sak' | 'kilde' | 'nyhet' }
export const PROSESSER = (cfg.prosesser as Prosess[]).map((p) => ({ ...p, rx: new RegExp(p.re, 'iu') }));

type Sig = { kildeNavn: string; gruppe: string; tittel: string; utdrag?: string; dato?: string; url?: string };
type Nyhet = { k: string; t: string; i?: string; d?: string };
const KILDER = new Map(MARITIME_SIGNALER.kilder.map((k) => [k.id, k.navn]));

/** Prosessene med treff, nyeste først. `saker` er PA-radarens saker (alle, ikke bare de maritime). */
export function prosesser(saker: { id: string; tittel: string; hva: string; dato?: string; dokUrl?: string; avsender?: string; type: string }[]) {
  const sig: Sig[] = MARITIME_SIGNALER.signaler;
  const ny = Object.entries(nyheter as unknown as Record<string, Nyhet>);
  return PROSESSER.map(({ rx, re: _r, ...p }) => {
    const treff: ProsessTreff[] = [];
    for (const s of saker) if (rx.test(`${s.tittel}. ${s.hva}`)) treff.push({ kilde: s.avsender || s.type, tittel: s.tittel, dato: s.dato, url: s.dokUrl, sak: s.id, art: 'sak' });
    for (const s of sig) if (rx.test(`${s.tittel}. ${s.utdrag || ''}`)) treff.push({ kilde: s.kildeNavn, tittel: s.tittel, dato: s.dato?.slice(0, 10), url: s.url, art: /fagmedier/i.test(s.gruppe) ? 'nyhet' : 'kilde' });
    for (const [url, n] of ny) if (rx.test(`${n.t}. ${n.i || ''}`)) treff.push({ kilde: KILDER.get(n.k) || n.k, tittel: n.t, dato: n.d?.slice(0, 10), url, art: 'nyhet' });
    // Samme tittel fra flere kilder: én rad
    const sett = new Set<string>();
    const unike = treff.filter((t) => { const k = t.tittel.toLowerCase().replace(/høringsbrev|høringsnotat|høring|[^\p{L}\d]+/gu, '').slice(0, 70); if (sett.has(k)) return false; sett.add(k); return true; })
      .sort((a, b) => (b.dato || '').localeCompare(a.dato || ''));
    return { ...p, antall: unike.length, sist: unike[0]?.dato, saker: unike.filter((t) => t.sak).map((t) => t.sak!), treff: unike.slice(0, 12) };
  });
}
export type ProsessStatus = ReturnType<typeof prosesser>[number];

/** Prosessen en sak hører til (for merket «Fast overvåking» i salgsmulighetene) */
export const prosessFor = (tekst: string) => PROSESSER.find((p) => p.rx.test(tekst))?.navn;
