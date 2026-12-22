// Den felles kundeoversikten med tilgangen brukt. Alle rutene i Kunder og salg, søket og forslagene leser herfra.
import { lesKunder, sammeNavn } from '../kundeLager';
import { kanSeOmrade, kanSeProsjekt, kanSeVirksomhet, type Tilgangsprofil } from '../tilgang/modell';
import type { KundeInfo } from '../types';
import { idagNorge } from './kapasitet';
import { katalog, lesIntern, slaaOppI } from './lager';
import { samle } from './samle';
import type { InternSektor } from './typer';

export async function samletFor(p: Tilgangsprofil) {
  const mangler: InternSektor[] = [];
  const [lager, k, ...kunder] = await Promise.all([lesIntern(), katalog(), ...p.omrader.map((s) => lesKunder(s).catch((e) => { console.error('Kundedata:', s, (e as Error).message); mangler.push(s); return {} as Record<string, KundeInfo>; }))]);
  const register = Object.fromEntries(p.omrader.map((s, i) => [s, kunder[i]])) as Partial<Record<InternSektor, Record<string, KundeInfo>>>;
  const virksomheter = samle(p.omrader.map((sektor) => ({ sektor, kunder: register[sektor]! })), slaaOppI(k), lager, sammeNavn, idagNorge()).filter((v) => kanSeVirksomhet(p, v));
  return { lager, katalog: k, register, virksomheter, mangler, prosjekter: lager.prosjekter.filter((x) => kanSeProsjekt(p, x)), muligheter: lager.muligheter.filter((m) => kanSeOmrade(p, m.sektor)) };
}
export type Samlet = Awaited<ReturnType<typeof samletFor>>;
