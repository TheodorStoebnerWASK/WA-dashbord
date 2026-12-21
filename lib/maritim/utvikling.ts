// Selskapsutvikling i WA Maritim: kommersielle hendelser (oppkjøp, kontrakter, lederskifter, omstilling, kapital,
// omdømme) hos selskaper i registeret, funnet i nyhetene med vanlig kode. Ingen KI ved visning. Analyser fra KI-agenten
// (plattform «maritim», lagret i data/ki/analyser.json) legges på når de finnes. Hver hendelse svarer på de fire
// spørsmålene: hva skjer, hvorfor relevant, hva kan vi bistå med, hvorfor nå.
import { createHash } from 'node:crypto';
import nyheter from '@/data/maritim/nyheter.json';
import signaler from '@/data/maritim/signaler.json';
import cfg from '@/config/maritim/utvikling.json';
import reg from '@/config/maritim/selskaper.json';
import { univers } from '@/lib/pa/univers';
import { registerSelskap, SEGMENTER } from './segment';
import { lesAnalyserForVisning } from '@/lib/ki/lager';
import { helSetning } from '@/lib/tekst';

type Nyhet = { k: string; t: string; i?: string; d?: string; utsteder?: string };
type Signal = { kilde: string; tittel: string; utdrag?: string; dato?: string; url: string; utsteder?: string };
interface Type { id: string; navn: string; re: string; prioritet: 'høy' | 'middels' | 'lav'; relevans: string; tjenester: string[] }
const TYPER = (cfg.typer as Type[]).map((t) => ({ ...t, rx: new RegExp(t.re, 'iu') }));
export const UTVIKLING_TJENESTER: string[] = cfg.tjenester;
const KILDENAVN = new Map((signaler as unknown as { kilder: { id: string; navn: string }[] }).kilder.map((k) => [k.id, k.navn]));

/** Navnevarianter for selskapene i registeret: navnet uten parentes, og innholdet i parentesen når det er et navn */
// Organisasjoner og klynger er aktører, ikke kunder for kommersielle hendelser
const UTEN = new Set(['organisasjoner-og-klynger', 'Organisasjoner og salgslag', 'Interesse- og arbeidstakerorganisasjoner']);
const GENERISK = /^(?:Norge|Norway|Norwegian|marine|Nor\w*)$/i;
const NAVN = ((reg as unknown as { selskaper: { navn: string; orgnr: string; kategori: string; under: string }[] }).selskaper).filter((s) => !UTEN.has(s.kategori) && !UTEN.has(s.under)).flatMap((s) => {
  const hoved = s.navn.replace(/\s*\(.*\)\s*/, '').trim();
  const i = s.navn.match(/\((?:tidl\.\s*)?([^)]+)\)/)?.[1]?.trim();
  return [hoved, ...(i && /^[A-ZÆØÅ]/.test(i) && !/[,]/.test(i) && !GENERISK.test(i) ? [i] : [])].filter((n) => n.length >= 3).map((n) => ({ orgnr: s.orgnr, rx: new RegExp(`(?<![\\p{L}\\d])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'u') }));
});

export interface Utvikling {
  id: string; type: string; typeNavn: string; tittel: string; ingress?: string; dato: string; kilde: string; url: string;
  selskaper: { orgnr: string; navn: string; logo?: string; segment?: string; kunde?: boolean }[];
  hva: string; relevans: string; behov: string; hvorforNaa: string; tjenester: string[];
  prioritet: 'høy' | 'middels' | 'lav'; ikkeRelevant?: boolean; ki?: { prioritetGrunn: string; dato: string; salgsmulighet?: boolean; sikkerhet: string };
}

const hash = (t: string) => createHash('sha256').update(t).digest('hex').slice(0, 12);
const dager = (d: string) => Math.floor((Date.now() - new Date(d).getTime()) / 864e5);

let cache: { tid: number; liste: Utvikling[] } | null = null;
/** Hendelsene de siste 60 dagene, nyeste først. Bufres i fem minutter (analysene kan ha kommet til). */
export function utvikling(): Utvikling[] {
  if (cache && Date.now() - cache.tid < 5 * 6e4) return cache.liste;
  const U = univers();
  const analyser = lesAnalyserForVisning().analyser;
  const ut: Utvikling[] = [];
  const sett = new Set<string>();
  // Nyheter og fagmedier, pluss børsmeldinger fra NewsWeb (selskapets egen kunngjøring, primærkilde)
  const bors: [string, Nyhet][] = (signaler as unknown as { signaler: Signal[] }).signaler.filter((x) => x.kilde === 'newsweb').map((x) => [x.url, { k: 'newsweb', t: x.tittel, i: x.utdrag, d: x.dato, utsteder: x.utsteder }]);
  for (const [url, n] of [...bors, ...Object.entries(nyheter as unknown as Record<string, Nyhet>)]) {
    if (!n.d || dager(n.d) > 60 || !n.t) continue;
    const tekst = `${n.utsteder ? n.utsteder + ': ' : ''}${n.t}. ${n.i || ''}`;
    const type = TYPER.find((t) => t.rx.test(tekst));
    if (!type) continue;
    const orgnr = [...new Set(NAVN.filter((x) => x.rx.test(tekst)).map((x) => x.orgnr))];
    if (!orgnr.length) continue;
    // Samme hendelse i flere medier: én rad (type og selskaper innenfor samme uke)
    const nøkkel = `${type.id}|${orgnr.sort().join(',')}|${n.d.slice(0, 8)}${Math.floor(+n.d.slice(8, 10) / 7)}`;
    if (sett.has(nøkkel)) continue;
    sett.add(nøkkel);
    const id = `u-${hash(url)}`;
    const selskaper = orgnr.slice(0, 6).map((o) => { const r = registerSelskap(o); const x = U.per.get(o); return { orgnr: o, navn: r?.navn || x?.navn || o, logo: x?.logo, segment: SEGMENTER.find((g) => r?.segmenter.includes(g.id))?.navn }; });
    const a = analyser[`maritim:${id}`];
    const kilde = KILDENAVN.get(n.k) || (n.k === 'newsweb' ? 'NewsWeb (Oslo Børs)' : n.k);
    ut.push({
      id, type: type.id, typeNavn: type.navn, tittel: a?.overskrift || n.t, ingress: n.i ? helSetning(n.i, 300) : undefined, dato: n.d, kilde, url,
      selskaper,
      hva: a?.hvaSkjer || (n.i ? helSetning(n.i, 260) : `${kilde} har bare publisert overskriften. Les saken før selskapet vurderes.`),
      relevans: a?.konsekvenser || type.relevans,
      behov: a?.behov || (n.k === 'newsweb' ? `Vurder om ${selskaper[0].navn} trenger bistand. Børsmeldingen er selskapets egen kunngjøring; behovet må vurderes.` : `Vurder om ${selskaper[0].navn} trenger bistand. Fagmediet er et signal som må undersøkes videre.`),
      hvorforNaa: a?.hvorforNaa || `Kjent fra ${kilde} ${new Date(n.d).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' })}. Behovet er størst de første ukene.`,
      tjenester: a?.tjenester?.length ? a.tjenester : type.tjenester,
      prioritet: a && !a.ingenFunn ? a.prioritet : type.prioritet,
      ikkeRelevant: a ? a.ingenFunn || a.salgsmulighet === false : undefined,
      ki: a ? { prioritetGrunn: a.ingenFunn ? a.ingenFunnGrunn || '' : a.prioritetGrunn, dato: a.dato, salgsmulighet: a.salgsmulighet, sikkerhet: a.sikkerhet } : undefined,
    });
  }
  ut.sort((a, b) => b.dato.localeCompare(a.dato));
  cache = { tid: Date.now(), liste: ut };
  return ut;
}
