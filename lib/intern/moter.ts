// Møtestatistikken i WA Intern. Bookingdato, møtedato og gjennomføring holdes hver for seg, og et møte telles én gang selv om det er registrert i flere fagområder.
import type { KundeMote } from '../types';
import { erGjennomfort, motestatus, MOTESTATUS, type Motestatus } from '../salgsregler';
import type { InternMote, InternSektor, Virksomhet } from './typer';

export { erGjennomfort, motestatus, MOTESTATUS, type Motestatus };

// Den som booket, sto i feltet «ansvarlig» på møtet før «booketAv» kom, og fagdashbordene teller fortsatt slik.
// Fra 22. til 23. desember 2026 kunne WA Intern fylle ut feltet med kundeansvarlig, så for møter ført da er bookeren ukjent uten «booketAv».
const USIKKER_FRA = '2026-12-22T14:35:00Z', USIKKER_TIL = '2026-12-23T11:04:00Z';
// Før 8. desember 2026 var den som sto som ansvarlig for møtet, alltid regnet som deltaker.
const EGNE_DELTAKERE_FRA = '2026-12-08T11:57:00Z';
type Grunnlag = Partial<Pick<KundeMote, 'booketAv' | 'booketDato' | 'gjennomfort' | 'ansvarlig' | 'opprettet'>> & { dato: string };

export const bookerAv = (m: Grunnlag) => m.booketAv || (m.opprettet && m.opprettet >= USIKKER_FRA && m.opprettet < USIKKER_TIL ? undefined : m.ansvarlig);
/** Datoen møtet ble booket, ellers datoen det ble registrert. Er møtet registrert i etterkant, er bookingdatoen ukjent. */
export const bookingdato = (m: Grunnlag) => m.booketDato || (m.opprettet && m.opprettet.slice(0, 10) <= m.dato ? m.opprettet.slice(0, 10) : undefined);

/** Navnene i et fritekstfelt med komma, «og» eller lignende mellom. */
export const navn = (t?: string) => (t || '').split(/[,;&/+\n]|\bog\b/).map((x) => x.trim()).filter(Boolean);
export function deltakereFra(m: Grunnlag & { deltakere?: string }) {
  const med = navn(m.deltakere), a = m.ansvarlig;
  return a && !m.booketAv && m.opprettet && m.opprettet < EGNE_DELTAKERE_FRA && !med.some((x) => rent(x).startsWith(rent(a)) || rent(a).startsWith(rent(x))) ? [a, ...med].join(', ') : m.deltakere;
}
/** Hvem i teamet et navn gjelder. «Geiro H.» og «Geiro Harnes» er samme person som «Geiro», men ikke en annen med samme fornavn. */
export function finnNavn<R extends { navn: string; fullt: string }>(finn: (t: string) => R | undefined, t: string) {
  const treff = finn(t), [fornavn, ...rest] = rent(t).split(/\s+/);
  if (treff || !rest.length) return treff;
  const r = finn(fornavn);
  return r && rent(r.navn) === fornavn && rest.every((x) => rent(r.fullt).split(/\s+/).slice(1).some((y) => y.startsWith(x.replace(/\.$/, '')))) ? r : undefined;
}

const rent = (t?: string) => (t || '').trim().toLowerCase();
/** Et møte med alle føringene av det. «id», «sektor» og «nokkel» er fra den første. */
export type SamletMote = InternMote & { sektorer: InternSektor[]; foringer: InternMote[] };
const temaLikt = (a: InternMote, b: InternMote) => rent(a.tema) === rent(b.tema);
const fraWA = (m: InternMote) => [...navn(m.deltakere), ...navn(m.moteansvarlig), ...navn(m.booketAv)].map((x) => rent(x).split(/\s+/)[0]);
const ulike = (a: InternMote, b: InternMote) => !!a.ulike?.includes(b.id) || !!b.ulike?.includes(a.id);
/** Sikkert samme møte: felles møte-ID, eller likt klokkeslett og enten samme tema eller noen av de samme fra WA. I ett fagområde må temaet være likt. */
const sikkert = (a: InternMote, b: InternMote) => (!!a.felles && a.felles === b.felles)
  || (a.dato === b.dato && !!a.tid && a.tid === b.tid && ((temaLikt(a, b) && rent(a.tema) !== 'møte') || (a.sektor !== b.sektor && fraWA(a).some((x) => fraWA(b).includes(x)))));
/** Kan være samme møte: samme dag, og klokkeslettene er ikke ulike. En rådgiver må avgjøre det. */
const kanskje = (a: InternMote, b: InternMote) => a.dato === b.dato && (!a.tid || !b.tid || a.tid === b.tid) && (a.sektor !== b.sektor || temaLikt(a, b));
export function slaSammen(moter: InternMote[]): SamletMote[] {
  const ut: SamletMote[] = [];
  for (const m of moter) {
    const f = ut.find((x) => x.foringer.some((y) => sikkert(y, m)) && !x.foringer.some((y) => ulike(y, m)));
    if (!f) { ut.push({ ...m, sektorer: [m.sektor], foringer: [m] }); continue; }
    f.foringer = [...f.foringer, m]; f.sektorer = [...new Set([...f.sektorer, m.sektor])];
    f.tid ||= m.tid; f.sted ||= m.sted; f.eksterne ||= m.eksterne; f.booketAv ||= m.booketAv; f.moteansvarlig ||= m.moteansvarlig; f.nesteSteg ||= m.nesteSteg;
    if (rent(f.tema) === 'møte') f.tema = m.tema;
    f.deltakere = [...new Set([...navn(f.deltakere), ...navn(m.deltakere)])].join(', ') || undefined;
    f.booketDato = [f.booketDato, m.booketDato].filter(Boolean).sort()[0];
    f.gjennomfort = f.gjennomfort || m.gjennomfort || (f.gjennomfort ?? m.gjennomfort);
  }
  return ut;
}
/** Møter som kan være ført to ganger. De telles som to til en rådgiver har avgjort det. */
export function muligDobbelt(moter: InternMote[]): [SamletMote, SamletMote][] {
  const l = slaSammen(moter);
  return l.flatMap((a, i) => l.slice(i + 1).filter((b) => a.foringer.some((x) => b.foringer.some((y) => kanskje(x, y))) && !a.foringer.some((x) => b.foringer.some((y) => ulike(x, y)))).map((b): [SamletMote, SamletMote] => [a, b]));
}
/** Det samme møtet slik det er ført andre steder. */
export const andreForinger = (moter: InternMote[], m: InternMote) =>
  (slaSammen(moter).find((x) => x.foringer.some((y) => y.id === m.id && y.sektor === m.sektor))?.foringer || []).filter((y) => y.id !== m.id || y.sektor !== m.sektor);

export type Periode = 'maned' | 'kvartal' | 'ar' | 'ar12';
export const PERIODER: { id: Periode; navn: string }[] = [{ id: 'maned', navn: 'Denne måneden' }, { id: 'kvartal', navn: 'Dette kvartalet' }, { id: 'ar', navn: 'I år' }, { id: 'ar12', navn: 'Siste 12 md.' }];
export function periodeFra(p: Periode, idag: string) {
  const [a, m] = idag.split('-').map(Number), to = (n: number) => String(n).padStart(2, '0');
  if (p === 'ar') return `${a}-01-01`;
  if (p === 'ar12') return `${a - 1}${idag.slice(4) === '-02-29' ? '-02-28' : idag.slice(4)}`;
  return `${a}-${to(p === 'maned' ? m : m - ((m - 1) % 3))}-01`;
}

export interface Motetall { /** Alle kommende møter, uavhengig av perioden */ fremover: number; booket: number; /** Bookingdatoen er ikke kjent */ utenDato: number; gjennomfort: number; ubekreftet: number; avlyst: number; deltatt: number }
/** Bookede møter følger bookingdatoen. Er den ukjent, telles møtet for seg. De andre tallene følger møtedatoen. Alt telles på den som booket
    møtet, unntatt deltatt, som er de fra WA som var med på gjennomførte møter. Møter uten kjent booker ligger i «ukjent». */
export function motestatistikk(virksomheter: Pick<Virksomhet, 'moter'>[], finn: (navn: string) => string | undefined, fra: string, idag: string) {
  const tom = (): Motetall => ({ fremover: 0, booket: 0, utenDato: 0, gjennomfort: 0, ubekreftet: 0, avlyst: 0, deltatt: 0 });
  const per: Record<string, Motetall> = {}, ut = { ...tom(), ukjent: tom(), /** Gjennomførte møter der ingen deltakere er ført */ utenDeltakere: 0, per };
  for (const m of virksomheter.flatMap((v) => slaSammen(v.moter))) {
    const status = motestatus(m, idag), iPerioden = m.dato >= fra, felt: (keyof Motetall)[] = [];
    if (m.booketDato ? m.booketDato >= fra && m.booketDato <= idag : iPerioden) felt.push(m.booketDato ? 'booket' : 'utenDato');
    if (status === 'kommende') felt.push('fremover'); else if (iPerioden) felt.push(status);
    const booker = navn(m.booketAv).map(finn).find(Boolean), rad = booker ? (felt.length ? (per[booker] ||= tom()) : tom()) : ut.ukjent;
    for (const f of felt) { ut[f]++; rad[f]++; }
    if (!felt.includes('gjennomfort')) continue;
    const med = new Set([...navn(m.deltakere), ...navn(m.moteansvarlig)].map(finn).filter((x): x is string => !!x));
    if (!m.deltakere && !m.moteansvarlig) ut.utenDeltakere++;
    for (const id of med) (per[id] ||= tom()).deltatt++;
  }
  return ut;
}
