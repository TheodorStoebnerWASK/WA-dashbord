// Sakene i den politiske kunnskapsbasen, regnet ut én gang per datagrunnlag (koblinger, vurderinger og muligheter), med og
// uten kundedata. Brukes av WA Public Affairs, WA Maritim, Kunder og salg og det felles søket, så alle viser samme saker.
import { bygg, kundeoppfolging, muligheter } from './visning';
import { byggSaker, type Sak } from './sak';
import type { RadarFil } from './typer';

let sakCache: { nøkkel: unknown; tall: string; saker: Map<boolean, Sak[]> } | null = null;
export function alleSaker(data: Awaited<ReturnType<typeof bygg>>, radar: RadarFil, medKunder: boolean, ml?: ReturnType<typeof muligheter>, kl?: ReturnType<typeof kundeoppfolging>): Sak[] {
  const tall = [radar.muligheter, radar.vurderinger, radar.korreksjoner || {}].map((x) => JSON.stringify(x)).join('|');
  if (!sakCache || sakCache.nøkkel !== data.koblinger || sakCache.tall !== tall) sakCache = { nøkkel: data.koblinger, tall, saker: new Map() };
  let s = sakCache.saker.get(medKunder);
  if (!s) {
    s = byggSaker(data.aktuelle, data.koblinger, data.dokumenter, radar, ml || muligheter(data.aktuelle, data.koblinger, radar), medKunder ? kl || kundeoppfolging(data.aktuelle, data.koblinger, radar) : [], { medKunder });
    sakCache.saker.set(medKunder, s);
  }
  return s;
}

type Mulighet = ReturnType<typeof muligheter>[number];
/** Salgsmulighetene per virksomhet følger saksmodellen: bare virksomheter i saker som oppfyller kravene til en
 *  salgsmulighet, pluss alt rådgiverne selv har lagret, vurdert, avvist eller overført. */
export function muligheterFraSaker(saker: Sak[], alle: Mulighet[], radar: RadarFil): Mulighet[] {
  const per = new Map(alle.map((m) => [m.id, m])), ut = new Map<string, Mulighet>();
  for (const s of saker) if (s.salg) for (const x of s.selskaper) if (x.mulighet && !x.kunde && x.status !== 'uavklart')
    ut.set(x.mulighet, per.get(x.mulighet) || { id: x.mulighet, signal: x.mulighet.slice(0, x.mulighet.lastIndexOf('~')), orgnr: x.orgnr, navn: x.navn, niva: 'sannsynlig', grunn: [x.grunn], kunde: false });
  for (const m of alle) if (radar.muligheter[m.id]) ut.set(m.id, m);
  return [...ut.values()];
}
