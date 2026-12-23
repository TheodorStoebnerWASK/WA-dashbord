// Møtestatistikken i WA Intern. Bookingdato, møtedato og gjennomføring holdes hver for seg, og et møte telles én gang selv om det er registrert i flere fagområder.
import type { KundeMote } from '../types';
import type { InternMote, InternSektor, Virksomhet } from './typer';

// Fra 8. desember 2026 ble «Booket av» lagret i feltet «ansvarlig». Fra 22. desember kunne WA Intern forhåndsutfylle det samme feltet med kundeansvarlig,
// så for senere møter må bookeren stå i «booketAv». Ellers er den ukjent.
const BOOKER_FRA = '2026-12-08T11:57:00Z', BOOKER_TIL = '2026-12-22T14:35:00Z';
type Grunnlag = Partial<Pick<KundeMote, 'booketAv' | 'booketDato' | 'gjennomfort' | 'ansvarlig' | 'opprettet'>> & { dato: string };

export const bookerAv = (m: Grunnlag) => m.booketAv || (m.opprettet && m.opprettet >= BOOKER_FRA && m.opprettet < BOOKER_TIL ? m.ansvarlig : undefined);
/** Datoen møtet ble booket, ellers datoen det ble registrert. Er møtet registrert i etterkant, er bookingdatoen ukjent. */
export const bookingdato = (m: Grunnlag) => m.booketDato || (m.opprettet && m.opprettet.slice(0, 10) <= m.dato ? m.opprettet.slice(0, 10) : undefined);
/** Bekreftet av en rådgiver, eller registrert etter at møtet var holdt. At datoen er passert, er ikke nok. */
export const erGjennomfort = (m: Grunnlag): boolean | undefined => m.gjennomfort ?? (m.opprettet && m.opprettet.slice(0, 10) > m.dato ? true : undefined);

export type SamletMote = InternMote & { sektorer: InternSektor[] };
const navn = (t?: string) => (t || '').split(/,|\bog\b|&|\//).map((x) => x.trim()).filter(Boolean);
const rent = (t?: string) => (t || '').trim().toLowerCase();
/** Samme virksomhet og dag i to fagområder er samme møte, så lenge klokkeslettene ikke er ulike. I ett fagområde må også temaet være likt. */
const sammeMote = (a: SamletMote, b: InternMote) => a.dato === b.dato && (a.sektorer.includes(b.sektor) ? rent(a.tema) === rent(b.tema) && a.tid === b.tid : !a.tid || !b.tid || a.tid === b.tid);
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

/** Bookede møter følger bookingdatoen, avholdte møter følger møtedatoen. Begge regnes på den som booket. */
export function motestatistikk(virksomheter: Pick<Virksomhet, 'moter'>[], finn: (navn?: string) => string | undefined, fra: string, idag: string) {
  const per: Record<string, { booket: number; avholdt: number }> = {};
  const ut = { booket: 0, avholdt: 0, ubekreftet: 0, utenBooker: 0, utenDato: 0, per };
  for (const m of virksomheter.flatMap((v) => slaSammen(v.moter))) {
    const booket = !!m.booketDato && m.booketDato >= fra && m.booketDato <= idag;
    const iPerioden = m.dato >= fra && m.dato <= idag, avholdt = iPerioden && m.gjennomfort === true;
    if (iPerioden && m.dato < idag && m.gjennomfort === undefined) ut.ubekreftet++;
    if (iPerioden && !m.booketDato) ut.utenDato++;
    if (!booket && !avholdt) continue;
    if (booket) ut.booket++;
    if (avholdt) ut.avholdt++;
    const id = finn(m.booketAv);
    if (!id) { ut.utenBooker++; continue; }
    const r = (per[id] ||= { booket: 0, avholdt: 0 });
    if (booket) r.booket++;
    if (avholdt) r.avholdt++;
  }
  return ut;
}
