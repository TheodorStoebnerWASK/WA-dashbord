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
