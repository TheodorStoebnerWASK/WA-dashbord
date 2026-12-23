// Kontroll av kunderegistrene: hvilke registreringer som trolig er samme virksomhet, og hvor områdene sier ulike ting.
// Bare forslag. Ingenting slås sammen før en rådgiver bekrefter, og registreringene i områdene blir stående urørt.
import type { KundeInfo } from '../types';
import type { InternLager, InternSektor, Virksomhet } from './typer';

export interface Kandidat { orgnr: string; navn: string }
export interface Sammenslaing { id: string; navn: string; rader: { sektor: InternSektor; nokkel: string }[]; kandidater: Kandidat[]; grunn: string; /** Tall som finnes på begge sider og må velges manuelt */ merknad?: string }
export interface Konflikt { id: string; navn: string; felt: string; verdier: { sektor: InternSektor; verdi: string }[] }
export interface Kontroll {
  virksomheter: number; registreringer: number; medOrgnr: number; iFlere: number;
  sammenslaing: Sammenslaing[]; konflikter: Konflikt[];
  /** To registreringer i samme område, eller samme møte registrert i flere områder */
  dobbelt: { id: string; navn: string; tekst: string }[];
  /** Salgsfasen sier «Møte avtalt», men møtet er passert */
  moter: { id: string; navn: string; sektor: InternSektor; dato?: string; avholdt: boolean }[];
  /** Ulike org.nr. med nesten likt navn: som regel samme konsern, og skal ikke slås sammen */
  naerNavn: { a: { id: string; navn: string }; b: { id: string; navn: string } }[];
  /** Registrert i et fagområde der virksomheten ikke står i markedsregisteret */
  omrader: { id: string; navn: string; kunde: boolean; registrert: InternSektor[]; marked: InternSektor[] }[];
  bekreftet: { rad: string; orgnr: string; navn?: string }[];
}

const FORM = /(?<![\p{L}\d])(as|asa|sa|nuf|ab|ks|da|ans|ba|sf|hf|iks|kf|norge|norway|norsk|nordic|holding|group|gruppen|konsern)(?![\p{L}\d])\.?/giu;
/** Navnet uten selskapsform og vanlige tillegg: «Alfa Norge AS» og «Alfa» blir like. */
export const kjernenavn = (n: string) => n.toLowerCase().replace(/\(.*?\)/g, ' ').replace(FORM, ' ').replace(/[^\p{L}\d]+/gu, ' ').trim();

export const omradeSett = (v: Pick<Virksomhet, 'deler'>) => [...new Set(v.deler.map((x) => x.sektor))].sort().join();

export function kontroller(v: Virksomhet[], perKjerne: Map<string, Kandidat[]>, marked: (v: Virksomhet) => InternSektor[], lager: Pick<InternLager, 'virksomheter' | 'koblinger' | 'ikkeSamme' | 'omradeOk'>, feltnavn: { status: (s: string) => string; fase: (s: string) => string }): Kontroll {
  const ikke = new Set(lager.ikkeSamme || []);
  const sammenslaing: Sammenslaing[] = [];
  for (const x of v) {
    if (x.orgnr) continue;
    const kj = kjernenavn(x.navn);
    const registrert = v.filter((y) => y.orgnr && kjernenavn(y.navn) === kj).map((y) => ({ orgnr: y.orgnr!, navn: y.navn }));
    const kandidater = [...registrert, ...(perKjerne.get(kj) || [])].filter((k, i, l) => l.findIndex((y) => y.orgnr === k.orgnr) === i && !ikke.has(`${x.id}~${k.orgnr}`)).slice(0, 5);
    if (!kj || !kandidater.length) continue;
    const t = lager.virksomheter[x.id], begge = t?.tilbudsverdi != null && kandidater.some((k) => lager.virksomheter[k.orgnr]?.tilbudsverdi != null);
    sammenslaing.push({ id: x.id, navn: x.navn, rader: x.deler.map(({ sektor, nokkel }) => ({ sektor, nokkel })), kandidater,
      grunn: registrert.length ? 'Samme navn som en virksomhet som alt er registrert' : 'Samme navn som en virksomhet i markedsregisteret',
      merknad: begge ? 'Begge har tilbudsverdi. Verdien på virksomheten med org.nr. beholdes.' : undefined });
  }
  const konflikter: Konflikt[] = [];
  for (const x of v) {
    if (new Set(x.deler.map((d) => d.sektor)).size < 2) continue;
    for (const [felt, navn, vis] of [['status', 'Kundestatus', feltnavn.status], ['fase', 'Salgsfase', feltnavn.fase], ['ansvarlig', 'Ansvarlig', (s: string) => s]] as const) {
      const verdier = x.deler.filter((d) => d[felt]).map((d) => ({ sektor: d.sektor, verdi: vis(d[felt]!) }));
      if (new Set(verdier.map((y) => y.verdi)).size > 1) konflikter.push({ id: x.id, navn: x.navn, felt: navn, verdier });
    }
  }
  const dobbelt: Kontroll['dobbelt'] = [];
  for (const x of v) {
    const s = x.deler.map((d) => d.sektor);
    if (new Set(s).size < s.length) dobbelt.push({ id: x.id, navn: x.navn, tekst: 'Registrert to ganger i samme fagområde' });
    const sett = new Map<string, InternSektor>();
    for (const m of x.moter) { const n = `${m.dato} ${m.tid || ''}`; const f = sett.get(n); if (f && f !== m.sektor) dobbelt.push({ id: x.id, navn: x.navn, tekst: `Møtet ${m.dato} er registrert i to fagområder` }); else sett.set(n, m.sektor); }
  }
  const perNavn = new Map<string, Virksomhet[]>();
  for (const x of v) if (x.orgnr) { const kj = kjernenavn(x.navn); if (kj) perNavn.set(kj, [...(perNavn.get(kj) || []), x]); }
  const naerNavn = [...perNavn.values()].filter((l) => l.length > 1).flatMap((l) => l.slice(1).map((b) => ({ a: { id: l[0].id, navn: l[0].navn }, b: { id: b.id, navn: b.navn } })));
  // PA-registeret dekker de fleste store virksomheter, så det er ikke i seg selv et tegn på at kunden hører til PA
  const omrader = v.flatMap((x) => {
    const registrert = [...new Set(x.deler.map((d) => d.sektor))], m = marked(x);
    const avvik = registrert.some((s) => (s === 'annet' ? m.some((y) => y !== 'pa') : !m.includes(s)));
    return avvik && lager.omradeOk?.[x.id] !== omradeSett(x) ? [{ id: x.id, navn: x.navn, kunde: x.status === 'kunde', registrert, marked: m }] : [];
  }).sort((a, b) => Number(b.kunde) - Number(a.kunde) || a.navn.localeCompare(b.navn, 'nb'));
  return {
    omrader, virksomheter: v.length, registreringer: v.reduce((a, x) => a + x.deler.length, 0), medOrgnr: v.filter((x) => x.orgnr).length, iFlere: v.filter((x) => new Set(x.deler.map((d) => d.sektor)).size > 1).length,
    sammenslaing, konflikter, dobbelt, naerNavn,
    moter: v.flatMap((x) => x.deler.filter((d) => d.motestatus).map((d) => ({ id: x.id, navn: x.navn, sektor: d.sektor, dato: d.motestatus!.dato, avholdt: d.motestatus!.avholdt }))),
    bekreftet: Object.entries(lager.koblinger).map(([rad, orgnr]) => ({ rad, orgnr, navn: v.find((x) => x.orgnr === orgnr)?.navn })),
  };
}
/** Notatene og kommentarene til én virksomhet. Sendes bare når profilen åpnes, og bare fra områder man har tilgang til. */
export interface ProfilNotat { id: string; tekst: string; av: string; dato: string; sektor: InternSektor }
export const notaterFra = (deler: { sektor: InternSektor; k?: KundeInfo }[]): ProfilNotat[] =>
  deler.flatMap(({ sektor, k }) => (k?.notater || []).map((n) => ({ id: n.id, tekst: n.tekst, av: n.av, dato: n.dato, sektor }))).sort((a, b) => b.dato.localeCompare(a.dato));
