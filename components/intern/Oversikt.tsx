'use client';
// Forsiden i WA Intern: fagdashbordene øverst, tre nøkkeltall, møtestatistikken per rådgiver og møtelisten.
import { useState, type CSSProperties } from 'react';
import { Seksjon, Segment, Stat } from '../felles';
import { Metode } from '../Metode';
import { INTERN_SEKTORER, type InternSektor } from '@/lib/intern/typer';
import { finnNavn, motestatistikk, motestatus, PERIODER, periodeFra, type Motestatus, type Periode } from '@/lib/intern/moter';
import { manglerBooker, manglerBookingdato, manglerDeltakere, Motemerke, NyttMote, VLogo } from './Kunder';
import { plussDager } from '@/lib/intern/kapasitet';
import { datoKort, Dekning, dekning, finnR, ga, moterI, Person, til, Tomt, useIntern } from './felles';

/** De viktigste sidene i hvert fagområde, høyst fire. Resten står i områdets egen meny. Bildene ligger i public/omrade/<id>.jpg. */
const DIREKTE: Record<Exclude<InternSektor, 'annet'>, { navn: string; hash: string }[]> = {
  helse: [{ navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'EMA', hash: 'marked/kommer' }, { navn: 'Nye metoder', hash: 'marked/beslutning' }, { navn: 'Markedsoversikt', hash: 'marked/markedsoversikt' }],
  maritim: [{ navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'Tidlige signaler', hash: 'kunder/signaler' }, { navn: 'Anbud', hash: 'anbud' }, { navn: 'Markedsoversikt', hash: 'marked/selskaper' }],
  kritisk: [{ navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'Pitchliste', hash: 'kunder/kontakter' }, { navn: 'Anbud', hash: 'anbud' }, { navn: 'Markedsoversikt', hash: 'marked/selskaper' }],
  pa: [{ navn: 'Salgsmuligheter', hash: 'signaler/ovmuligheter' }, { navn: 'Politiske signaler', hash: 'signaler/ovsignaler' }, { navn: 'Min overvåking', hash: 'signaler/ovmin' }, { navn: 'Marked', hash: 'marked' }],
};

/** Hele kortet åpner fagdashbordet: lenken på knappen dekker kortet, og snarveiene ligger over den. */
function Fagdashbord() {
  const { d } = useIntern();
  return (
    <section className="wi-fagkort" aria-label="Fagdashbord">
      {INTERN_SEKTORER.map((s) => { const har = d.sektorer.includes(s.id); return (
        <article key={s.id} style={{ '--omr': s.farge } as CSSProperties}>
          <img src={`/omrade/${s.id}.jpg`} alt="" width={960} height={600} />
          <div className="wi-fagkort-tekst"><h2>{s.navn}</h2><span>{s.om}</span></div>
          {har && <ul>{DIREKTE[s.id as Exclude<InternSektor, 'annet'>].map((x) => <li key={x.hash}><a href={`${s.sti}#${x.hash}`}>{x.navn}</a></li>)}</ul>}
          <a className="wi-fagkort-knapp" href={har ? s.sti : `/login?til=${s.id}`} aria-label={har ? `Åpne ${s.navn}` : `Logg inn på ${s.navn}`}>{har ? 'Åpne fagdashbord' : 'Logg inn'}<span aria-hidden="true">→</span></a>
        </article>); })}
    </section>
  );
}

const SIDE = 5;
type Rad = ReturnType<typeof moterI>[number];
/** Kommende og tidligere møter i samme liste, fem om gangen. */
function Moter({ kommende, tidligere, nytt }: { kommende: Rad[]; tidligere: Rad[]; nytt: () => void }) {
  const { d } = useIntern();
  const [naar, setNaar] = useState<'kommende' | 'tidligere'>('kommende'), [side, setSide] = useState(0);
  const alle = naar === 'kommende' ? kommende : tidligere, siste = Math.max(0, Math.ceil(alle.length / SIDE) - 1), n = Math.min(side, siste), vist = alle.slice(n * SIDE, (n + 1) * SIDE);
  return (
    <Seksjon tittel="Møter" hoyre={<span className="seksjon-handlinger"><button className="knapp liten" onClick={nytt}>+ Nytt møte</button><a className="lenkeknapp" href={til('kunder', 'moter')}>Alle møter</a></span>}>
      <Segment etikett="Tidspunkt" verdi={naar} sett={(x) => { setNaar(x); setSide(0); }} valg={[{ id: 'kommende', navn: `Kommende (${kommende.length})` }, { id: 'tidligere', navn: `Tidligere (${tidligere.length})` }]} />
      {vist.length ? <ul className="forside-moter">{vist.map(({ v, m }) => { const status = motestatus(m, d.idag); return (
        <li key={`${v.id}-${m.dato}-${m.id}`}>
          <span className="mote-tid">{new Date(m.dato + 'T12:00').toLocaleDateString('nb-NO', { weekday: 'long' })} {m.dato.slice(0, 4) === d.idag.slice(0, 4) ? datoKort(m.dato).replace(/ \d{4}$/, '') : datoKort(m.dato)}{m.tid && `, kl. ${m.tid.replace(':', '.')}`}</span>
          <VLogo v={v} str={28} />
          <span className="forside-mote-tekst"><a className="navnlenke" href={til('kunder', 'profil', v.id)}><b>{v.navn}</b></a>
            <span className="dempet liten-tekst">{[m.tema, m.sted, m.deltakere || m.moteansvarlig].filter(Boolean).join(' · ')}</span>
            {status !== 'kommende' && <Motemerke v={v} m={m} />}</span>
        </li>); })}</ul> : <Tomt>{naar === 'kommende' ? 'Ingen kommende møter.' : 'Ingen tidligere møter.'}</Tomt>}
      {siste > 0 && <nav className="wi-blad" aria-label="Bla i møtene"><button className="lenkeknapp" disabled={!n} onClick={() => setSide(n - 1)}>Forrige</button><span className="dempet liten-tekst" role="status">{n * SIDE + 1}–{n * SIDE + vist.length} av {alle.length}</span><button className="lenkeknapp" disabled={n === siste} onClick={() => setSide(n + 1)}>Neste</button></nav>}
    </Seksjon>
  );
}

export function Oversikt() {
  const { d } = useIntern();
  const [periode, setPeriode] = useState<Periode>('ar12'), [nytt, setNytt] = useState(false);
  const dato = new Date(d.idag + 'T12:00').toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const s = motestatistikk(d.virksomheter, (n) => finnNavn((x) => finnR(d.radgivere, x), n)?.id, periodeFra(periode, d.idag), d.idag);
  const alle = moterI(d, '0000', '9999-12-31').map((x) => ({ ...x, status: motestatus(x.m, d.idag) }));
  const kommende = alle.filter((x) => x.status === 'kommende'), tidligere = alle.filter((x) => x.status !== 'kommende' && x.m.dato <= d.idag).reverse();
  const siste12 = tidligere.filter((x) => x.m.dato >= periodeFra('ar12', d.idag)), antall = (x: Motestatus) => siste12.filter((y) => y.status === x).length;
  const rader = d.radgivere.map((r) => ({ r, t: s.per[r.id] })).sort((a, b) => (b.t?.booket || 0) - (a.t?.booket || 0) || (b.t?.fremover || 0) - (a.t?.fremover || 0) || (b.t?.deltatt || 0) - (a.t?.deltatt || 0) || a.r.fullt.localeCompare(b.r.fullt, 'nb'));
  const topp = Math.max(1, ...rader.map((x) => x.t?.booket || 0));
  const kunder = d.virksomheter.filter((v) => v.status === 'kunde').length, dekker = dekning(d), del = dekker.alle ? '' : `i ${dekker.med.length} av 4 fagområder`;
  const flertall = (n: number, en: string, flere: string) => (n === 1 ? en : flere), hint = (...l: (string | false)[]) => l.filter(Boolean).join(', ') || undefined;
  const ub = antall('ubekreftet');
  // Samme tidsrom som møtelisten lenkene går til
  const sisteAar = alle.filter((x) => x.m.dato >= plussDager(d.idag, -365)), tell = (f: (x: (typeof alle)[number]) => boolean) => sisteAar.filter(f).length;
  const mangler = [
    { n: tell((x) => x.status === 'ubekreftet'), en: 'passert møte er ikke bekreftet', flere: 'passerte møter er ikke bekreftet', valg: 'ubekreftet', lenke: 'Bekreft møtene' },
    { n: tell((x) => manglerBooker(d, x)), en: 'møte uten kjent booker', flere: 'møter uten kjent booker', valg: 'utenbooker', lenke: 'Fyll ut booker' },
    { n: tell((x) => manglerBookingdato(d, x)), en: 'møte uten bookingdato', flere: 'møter uten bookingdato', valg: 'utendato', lenke: 'Fyll ut bookingdato' },
    { n: tell((x) => manglerDeltakere(d, x)), en: 'gjennomført møte uten deltakere', flere: 'gjennomførte møter uten deltakere', valg: 'utendeltakere', lenke: 'Fyll ut deltakere' },
  ].filter((x) => x.n > 0);
  return (
    <div className="wi-forside">
      <div className="wi-identitet"><div><h1>WA Intern</h1><p>{dato[0].toUpperCase() + dato.slice(1)}</p></div></div>
      <Fagdashbord />
      <div className="stats salg-stats wi-forsidetall">
        <Stat tall={kunder} etikett={flertall(kunder, 'aktiv kunde', 'aktive kunder')} hint={hint(del)} onClick={() => ga('kunder', 'register', 'kunde')} />
        <Stat tall={kommende.length} etikett={flertall(kommende.length, 'kommende møte', 'kommende møter')} hint={hint(del)} onClick={() => ga('kunder', 'moter')} />
        <Stat tall={antall('gjennomfort')} etikett={flertall(antall('gjennomfort'), 'gjennomført møte siste 12 måneder', 'gjennomførte møter siste 12 måneder')} hint={hint(del, ub > 0 && `${ub} ${flertall(ub, 'passert møte', 'passerte møter')} ikke bekreftet`)} onClick={() => ga('kunder', 'moter', ub ? 'ubekreftet' : 'avholdt')} />
      </div>
      <Dekning hva="Kundetallene og møtestatistikken" />
      <div className="rutenett-2 oversikt-rad">
        <Seksjon tittel="Møter per rådgiver">
          <Segment etikett="Periode" verdi={periode} sett={setPeriode} valg={PERIODER} />
          <ol className="moterangering">{rader.map(({ r, t }, i) => (
            <li key={r.id} className={i === 0 && t?.booket ? 'forst' : ''}>
              <span className="plass">{i + 1}</span>
              <Person t={r.id} str={48} navn={false} />
              <span className="rangering-navn"><b><a href={til('kapasitet', 'radgivere', r.id)}>{r.fullt}</a></b>
                <span className="dempet liten-tekst">{[`${t?.fremover || 0} kommende`, t?.ubekreftet && `${t.ubekreftet} ikke bekreftet`, t?.avlyst && `${t.avlyst} avlyst`, t?.utenDato && `${t.utenDato} uten bookingdato`].filter(Boolean).join(' · ')}</span>
                <span className="rangering-stolpe"><span style={{ width: `${((t?.booket || 0) / topp) * 100}%` }} /></span></span>
              <span className="wi-tretall">{([['booket', 'Booket'], ['gjennomfort', 'Gjennomført'], ['deltatt', 'Deltatt']] as const).map(([k, navn]) => <span key={k} className="tall">{t?.[k] || 0}<small>{navn}</small></span>)}</span>
            </li>))}</ol>
          {mangler.length > 0 && <div className="wi-mangler liten-tekst"><b>Manglende registreringer siste tolv måneder</b><ul>
            {mangler.map((x) => <li key={x.valg}>{x.n} {flertall(x.n, x.en, x.flere)}. <a href={til('kunder', 'moter', x.valg)}>{x.lenke}</a></li>)}
          </ul></div>}
        </Seksjon>
        <Moter kommende={kommende} tidligere={tidligere} nytt={() => setNytt(true)} />
      </div>
      {nytt && <NyttMote lukk={() => setNytt(false)} />}
      <Metode tittel="Om tallene">
        <p>Tallene hentes fra kunderegistrene i fagområdene du er logget inn på. En virksomhet telles én gang, også når den står i flere fagområder. Et møte som er ført i flere fagområder, telles én gang når klokkeslett og tema eller deltakere stemmer, eller når en rådgiver har bekreftet at det er samme møte. Andre mulige dobbeltføringer telles som to møter til de er avklart under Møter.</p>
        <p>Et møte er gjennomført når en rådgiver har bekreftet det. Passerte møter uten bekreftelse telles for seg. Avlyste møter er verken kommende eller gjennomførte, men er med i tallet på bookede møter.</p>
        <p>Rangeringen følger perioden du velger, og er sortert etter bookede møter. Bookede møter følger datoen møtet ble booket. Er den ikke ført, brukes datoen møtet ble registrert. Møter registrert i etterkant har ingen kjent bookingdato og er ikke med i tallet, men vises som «uten bookingdato». Kommende møter er alle møter frem i tid, uavhengig av perioden.</p>
        <p>Booket og gjennomført telles på den som er registrert som booker. For eldre møter er det den som står som ansvarlig for møtet, slik fagdashbordene også teller. Kundeansvarlig brukes ikke. Møter uten kjent booker er ikke med i rangeringen, og nevnes under listen. Deltatt er gjennomførte møter der personen er registrert som deltaker, også når andre booket. Booker og møteansvarlig regnes ikke som deltakere uten å være registrert som det.</p>
      </Metode>
    </div>
  );
}
