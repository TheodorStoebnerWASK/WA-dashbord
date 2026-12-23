// Planlagt kapasitet: planlagte timer på oppdragene mot tilgjengelig arbeidstid (uten helligdager og fravær).
// Tallene viser planlagt arbeidsmengde og brukes ikke som prestasjonsmåling.
import type { KapasitetRad, Prosjekt, Radgiver, UkeTall } from './typer';

export const STANDARD_TIMER = 37.5;
export const HOY = 0.8;
const d = (s: string) => new Date(s + 'T12:00:00Z');
const isoD = (x: Date) => x.toISOString().slice(0, 10);
export const plussDager = (s: string, n: number) => { const x = d(s); x.setUTCDate(x.getUTCDate() + n); return isoD(x); };
export const mandag = (s: string) => plussDager(s, -((d(s).getUTCDay() + 6) % 7));
export function ukenr(s: string) {
  const t = new Date(s + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t.getTime() - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}
/** Dagens dato i Norge. */
export const idagNorge = (na = new Date()) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Oslo' }).format(na);

const HELLIG = new Map<number, Set<string>>();
/** Norske helligdager og høytidsdager i ett år. */
export function helligdager(aar: number): Set<string> {
  const har = HELLIG.get(aar);
  if (har) return har;
  const a = aar % 19, b = Math.floor(aar / 100), c = aar % 100, e = Math.floor(b / 4), f = b % 4, g = Math.floor((8 * b + 13) / 25);
  const h = (19 * a + b - e - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * f + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 19 * l) / 433);
  const mnd = Math.floor((h + l - 7 * m + 90) / 25), dag = (h + l - 7 * m + 33 * mnd + 19) % 32;
  const paske = `${aar}-${String(mnd).padStart(2, '0')}-${String(dag).padStart(2, '0')}`;
  const ut = new Set([`${aar}-01-01`, `${aar}-05-01`, `${aar}-05-17`, `${aar}-12-25`, `${aar}-12-26`, ...[-3, -2, 1, 39, 50].map((n) => plussDager(paske, n))]);
  HELLIG.set(aar, ut);
  return ut;
}
/** Arbeidsdagene (mandag til fredag uten helligdager) i uken som starter på mandagen. */
export const arbeidsdager = (uke: string) => [0, 1, 2, 3, 4].map((n) => plussDager(uke, n)).filter((x) => !helligdager(Number(x.slice(0, 4))).has(x));
export const ukerFra = (idag: string, n = 4) => Array.from({ length: n }, (_, i) => plussDager(mandag(idag), i * 7));

const AKTIV = new Set(['planlagt', 'pagar', 'irute', 'risiko']);
const rund = (x: number) => Math.round(x * 10) / 10;

/** Planlagt arbeidsmengde for én rådgiver i én uke. «navn» gir teksten som vises for oppdraget. */
export function ukeFor(r: Pick<Radgiver, 'id' | 'timerUke' | 'fravaer'>, uke: string, prosjekter: Prosjekt[], navn: (p: Prosjekt) => string = (p) => p.navn): UkeTall {
  const dager = arbeidsdager(uke);
  const borte = (x: string) => (r.fravaer || []).some((f) => f.fra <= x && x <= f.til);
  const tilgjengelig = ((r.timerUke ?? STANDARD_TIMER) / 5) * dager.filter((x) => !borte(x)).length;
  const oppdrag: { navn: string; timer: number }[] = []; let mangler = 0;
  for (const p of prosjekter) {
    if (!AKTIV.has(p.status)) continue;
    const mine = p.team.filter((x) => x.r === r.id), t = mine.reduce((a, x) => a + (x.timer || 0), 0);
    const n = dager.filter((x) => (!p.start || p.start <= x) && (!p.slutt || x <= p.slutt)).length;
    if (mine.length && !t && n > 0) mangler++;
    if (t > 0 && n > 0) oppdrag.push({ navn: navn(p), timer: rund((t / 5) * n) });
  }
  const planlagt = oppdrag.reduce((a, x) => a + x.timer, 0);
  return { uke, planlagt: rund(planlagt), tilgjengelig: rund(tilgjengelig), andel: tilgjengelig > 0 ? planlagt / tilgjengelig : null, oppdrag, ...(mangler ? { mangler } : {}) };
}
/** En rådgiver uten planlagte timer i perioden er «ikke registrert». Manglende registrering er ikke ledig kapasitet, heller ikke når arbeidstiden er kjent. */
export function kapasitet(radgivere: Radgiver[], uker: string[], prosjekter: Prosjekt[], navn?: (p: Prosjekt) => string): KapasitetRad[] {
  return radgivere.map((r) => {
    const rader = uker.map((u) => ukeFor(r, u, prosjekter, navn));
    return { r: r.id, registrert: rader.some((x) => x.planlagt > 0), uker: rader };
  });
}
/** Grunnlaget er tilstrekkelig når timer er planlagt på alle oppdragene rådgiveren står på i perioden. Ellers er belastningen bare delvis kjent. */
export const tilstrekkelig = (r: KapasitetRad) => r.registrert && !r.uker.some((u) => u.mangler);
/** Samlet andel for én uke: summen av planlagte timer delt på summen av tilgjengelig arbeidstid, bare for rådgivere med tilstrekkelig grunnlag. */
export function samlet(rader: KapasitetRad[], i: number): number | null {
  const med = rader.filter(tilstrekkelig);
  const t = med.reduce((a, r) => a + r.uker[i].tilgjengelig, 0);
  return t > 0 ? med.reduce((a, r) => a + r.uker[i].planlagt, 0) / t : null;
}
export type Niva = 'ledig' | 'hoy' | 'over';
export const NIVA_NAVN: Record<Niva, string> = { ledig: 'Ledig kapasitet', hoy: 'Høy belastning', over: 'Overbooket' };
export const niva = (andel: number): Niva => (andel > 1.0001 ? 'over' : andel >= HOY ? 'hoy' : 'ledig');
