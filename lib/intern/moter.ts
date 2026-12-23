// Møtestatistikken i WA Intern. Bookingdato, møtedato og gjennomføring holdes hver for seg, og et møte telles én gang selv om det er registrert i flere fagområder.
import type { KundeMote } from '../types';
import { erGjennomfort } from '../salgsregler';
import type { InternMote, InternSektor, Virksomhet } from './typer';

export { erGjennomfort };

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
  return a && med.length && !m.booketAv && m.opprettet && m.opprettet < EGNE_DELTAKERE_FRA && !med.some((x) => rent(x).startsWith(rent(a)) || rent(a).startsWith(rent(x))) ? [a, ...med].join(', ') : m.deltakere;
}
/** Hvem i teamet et navn gjelder. «Geiro H.» og «Geiro Harnes» er samme person som «Geiro», men ikke en annen med samme fornavn. */
export function finnNavn<R extends { navn: string; fullt: string }>(finn: (t: string) => R | undefined, t: string) {
  const treff = finn(t), [fornavn, ...rest] = rent(t).split(/\s+/);
  if (treff || !rest.length) return treff;
  const r = finn(fornavn);
  return r && rent(r.navn) === fornavn && rest.every((x) => rent(r.fullt).split(/\s+/).slice(1).some((y) => y.startsWith(x.replace(/\.$/, '')))) ? r : undefined;
}

/** Et møte er avlyst når det er merket med det, også frem i tid. Er datoen passert uten bekreftelse, er utfallet ukjent. */
export type Motestatus = 'kommende' | 'gjennomfort' | 'ubekreftet' | 'avlyst';
export const MOTESTATUS: Record<Motestatus, string> = { kommende: 'Kommende', gjennomfort: 'Gjennomført', ubekreftet: 'Ikke bekreftet', avlyst: 'Avlyst' };
export const motestatus = (m: { dato: string; gjennomfort?: boolean }, idag: string): Motestatus =>
  (m.gjennomfort === false ? 'avlyst' : m.gjennomfort && m.dato <= idag ? 'gjennomfort' : m.dato >= idag ? 'kommende' : 'ubekreftet');

export type SamletMote = InternMote & { sektorer: InternSektor[] };
const rent = (t?: string) => (t || '').trim().toLowerCase();
/** Samme virksomhet og dag i to fagområder er samme møte, så lenge klokkeslettene ikke er ulike. I ett fagområde må også temaet være likt. */
const sammeMote = (a: SamletMote, b: InternMote) => a.dato === b.dato && (a.sektorer.includes(b.sektor) ? rent(a.tema) === rent(b.tema) && a.tid === b.tid : !a.tid || !b.tid || a.tid === b.tid);
/** Det samme møtet slik det er ført i andre fagområder. */
export const andreForinger = (moter: InternMote[], m: InternMote) => moter.filter((x) => x.sektor !== m.sektor && sammeMote({ ...m, sektorer: [m.sektor] }, x));
export function slaSammen(moter: InternMote[]): SamletMote[] {
  const ut: SamletMote[] = [];
  for (const m of moter) {
    const f = ut.find((x) => sammeMote(x, m));
    if (!f) { ut.push({ ...m, sektorer: [m.sektor] }); continue; }
    f.sektorer = [...new Set([...f.sektorer, m.sektor])];
    f.tid ||= m.tid; f.sted ||= m.sted; f.eksterne ||= m.eksterne; f.booketAv ||= m.booketAv;
    if (rent(f.tema) === 'møte') f.tema = m.tema;
    f.deltakere = [...new Set([...navn(f.deltakere), ...navn(m.deltakere)])].join(', ') || undefined;
    f.booketDato = [f.booketDato, m.booketDato].filter(Boolean).sort()[0];
    f.gjennomfort = f.gjennomfort || m.gjennomfort || (f.gjennomfort ?? m.gjennomfort);
  }
  return ut;
}

export type Periode = 'maned' | 'kvartal' | 'ar' | 'ar12';
export const PERIODER: { id: Periode; navn: string }[] = [{ id: 'maned', navn: 'Denne måneden' }, { id: 'kvartal', navn: 'Dette kvartalet' }, { id: 'ar', navn: 'I år' }, { id: 'ar12', navn: 'Siste 12 md.' }];
export function periodeFra(p: Periode, idag: string) {
  const [a, m] = idag.split('-').map(Number), to = (n: number) => String(n).padStart(2, '0');
  if (p === 'ar') return `${a}-01-01`;
  if (p === 'ar12') return `${a - 1}${idag.slice(4) === '-02-29' ? '-02-28' : idag.slice(4)}`;
  return `${a}-${to(p === 'maned' ? m : m - ((m - 1) % 3))}-01`;
}

export interface Motetall { /** Alle kommende møter, uavhengig av perioden */ fremover: number; booket: number; gjennomfort: number; ubekreftet: number; avlyst: number; deltatt: number }
/** Bookede møter følger bookingdatoen. Er den ukjent, brukes møtedatoen, eller dagens dato når møtet ligger frem i tid. De andre tallene følger møtedatoen.
    Alt telles på den som booket møtet, unntatt deltatt, som telles på alle fra WA som var med på gjennomførte møter. Står det ingen deltakere, regnes bookeren som deltaker. */
export function motestatistikk(virksomheter: Pick<Virksomhet, 'moter'>[], finn: (navn: string) => string | undefined, fra: string, idag: string) {
  const tom = (): Motetall => ({ fremover: 0, booket: 0, gjennomfort: 0, ubekreftet: 0, avlyst: 0, deltatt: 0 });
  const per: Record<string, Motetall> = {}, ut = { ...tom(), utenBooker: 0, per };
  for (const m of virksomheter.flatMap((v) => slaSammen(v.moter))) {
    const status = motestatus(m, idag), dato = m.booketDato || (m.dato > idag ? idag : m.dato);
    const felt: (keyof Motetall)[] = dato >= fra && dato <= idag ? ['booket'] : [];
    if (status === 'kommende') felt.push('fremover'); else if (m.dato >= fra) felt.push(status);
    const booker = navn(m.booketAv).map(finn).find(Boolean);
    for (const f of felt) { ut[f]++; if (booker) (per[booker] ||= tom())[f]++; }
    if (felt.length && !booker) ut.utenBooker++;
    if (!felt.includes('gjennomfort')) continue;
    const med = navn(m.deltakere);
    for (const id of new Set(med.length ? med.map(finn) : [booker])) if (id) (per[id] ||= tom()).deltatt++;
  }
  return ut;
}
