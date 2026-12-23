'use client';
// Forsiden i WA Intern: fagdashbordene øverst, deretter samme oppsett som oversikten i WA Helse for hele byrået.
import { useState, type CSSProperties } from 'react';
import { Seksjon, Segment, Stat } from '../felles';
import { Metode } from '../Metode';
import { FASE_NAVN } from '@/lib/salgsfaser';
import { INTERN_SEKTORER, type InternSektor, type Virksomhet } from '@/lib/intern/typer';
import { finnNavn, motestatistikk, navn as navneliste, PERIODER, periodeFra, type Periode } from '@/lib/intern/moter';
import { plussDager, ukenr } from '@/lib/intern/kapasitet';
import { BekreftMote, NyttMote, VLogo } from './Kunder';
import { datoKort, finnR, ga, moterI, Person, STATUS_FARGE, til, Tomt, useIntern } from './felles';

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

const VIS = 8;
type Rad = ReturnType<typeof moterI>[number];
/** Møteliste med samme oppsett som på oversikten i fagdashbordene. */
function Moter({ liste, tom, bekreft }: { liste: Rad[]; tom: string; bekreft?: boolean }) {
  const { d } = useIntern();
  const [vist, setVist] = useState(VIS);
  if (!liste.length) return <Tomt>{tom}</Tomt>;
  return (
    <>
      <ul className="forside-moter">{liste.slice(0, vist).map(({ v, m }) => (
        <li key={`${v.id}-${m.dato}-${m.id}`}>
          <span className="mote-tid">{new Date(m.dato + 'T12:00').toLocaleDateString('nb-NO', { weekday: 'long' })} {m.dato.slice(0, 4) === d.idag.slice(0, 4) ? datoKort(m.dato).replace(/ \d{4}$/, '') : datoKort(m.dato)}{m.tid && `, kl. ${m.tid.replace(':', '.')}`}</span>
          <VLogo v={v} str={28} />
          <span className="forside-mote-tekst"><a className="navnlenke" href={til('kunder', 'profil', v.id)}><b>{v.navn}</b></a>
            <span className="dempet liten-tekst">{[m.tema, m.sted, m.deltakere || (m.ansvarlig && finnR(d.radgivere, m.ansvarlig)?.navn)].filter(Boolean).join(' · ')}</span>
            {bekreft && m.gjennomfort === undefined && <BekreftMote v={v} m={m} />}</span>
        </li>))}</ul>
      {liste.length > VIS && <div className="flere-faerre">
        {liste.length > vist && <button className="lenkeknapp" onClick={() => setVist(vist + 10)}>Vis flere ({liste.length - vist} til)</button>}
        {vist > VIS && <button className="lenkeknapp" onClick={() => setVist(VIS)}>Vis færre</button>}
      </div>}
    </>
  );
}

export function Oversikt() {
  const { d } = useIntern();
  const [periode, setPeriode] = useState<Periode>('ar12'), [nytt, setNytt] = useState(false);
  const dato = new Date(d.idag + 'T12:00').toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const booker = (n?: string) => navneliste(n).map((x) => finnNavn((y) => finnR(d.radgivere, y), x)?.id).find(Boolean);
  const s = motestatistikk(d.virksomheter, (n) => finnNavn((x) => finnR(d.radgivere, x), n)?.id, periodeFra(periode, d.idag), d.idag);
  const kommende = moterI(d, d.idag, '9999-12-31');
  const avholdte = moterI(d, '0000', plussDager(d.idag, -1)).filter((x) => x.m.gjennomfort !== false).reverse();
  const mandag = plussDager(d.idag, -((new Date(d.idag + 'T12:00').getDay() + 6) % 7)), sondag = plussDager(mandag, 6), fra30 = plussDager(d.idag, -30);
  const uken = moterI(d, mandag, sondag).filter((x) => x.m.gjennomfort !== false), siste30 = avholdte.filter((x) => x.m.dato >= fra30);
  const rader = d.radgivere.map((r) => ({ r, fremover: kommende.filter((x) => booker(x.m.booketAv) === r.id).length, ...(s.per[r.id] || { booket: 0, avholdt: 0, deltatt: 0 }) }))
    .sort((a, b) => b.booket - a.booket || b.fremover - a.fremover || b.deltatt - a.deltatt || a.r.fullt.localeCompare(b.r.fullt, 'nb'));
  const topp = Math.max(1, ...rader.map((r) => r.booket));
  const kunder = d.virksomheter.filter((v) => v.status === 'kunde').sort((a, b) => (b.sistKontakt || '').localeCompare(a.sistKontakt || '') || a.navn.localeCompare(b.navn, 'nb'));
  const prospekter = d.virksomheter.filter((v) => v.status === 'prospekt' && v.deler.some((x) => x.status === 'prospekt' && x.fase !== 'ikke-na' && x.fase !== 'vent')).length;
  const behov = d.virksomheter.filter((v) => v.deler.some((x) => x.utvalg.includes('oppfolging'))).length;
  const flertall = (n: number, en: string, flere: string) => (n === 1 ? en : flere);
  return (
    <div className="wi-forside">
      <div className="wi-identitet"><div><h1>WA Intern</h1><p>{dato[0].toUpperCase() + dato.slice(1)}</p></div></div>
      <Fagdashbord />
      <div className="stats salg-stats wi-forsidetall">
        <Stat tall={uken.length} etikett={flertall(uken.length, 'møte denne uken', 'møter denne uken')} hint={`uke ${ukenr(d.idag)}, ${uken.filter((x) => x.m.dato >= d.idag).length} gjenstår`} onClick={() => ga('kunder', 'moter')} />
        <Stat tall={kommende.length} etikett={flertall(kommende.length, 'møte booket fremover', 'møter booket fremover')} onClick={() => ga('kunder', 'moter')} />
        <Stat tall={siste30.length} etikett={flertall(siste30.length, 'avholdt møte siste 30 dager', 'avholdte møter siste 30 dager')} hint={siste30.some((x) => x.m.gjennomfort === undefined) ? `${siste30.filter((x) => x.m.gjennomfort === undefined).length} ikke bekreftet` : undefined} onClick={() => ga('kunder', 'moter', 'avholdt')} />
        <Stat tall={kunder.length} etikett={flertall(kunder.length, 'aktiv kunde', 'aktive kunder')} onClick={() => ga('kunder', 'register', 'kunde')} />
        <Stat tall={prospekter} etikett={flertall(prospekter, 'prospekt i oppfølging', 'prospekter i oppfølging')} hint={`${behov} ${flertall(behov, 'virksomhet', 'virksomheter')} trenger oppfølging`} onClick={() => ga('kunder', 'salg')} />
      </div>
      <div className="rutenett-2 oversikt-rad">
        <Seksjon tittel={`Kommende møter (${kommende.length})`} hoyre={<span className="seksjon-handlinger"><button className="knapp liten" onClick={() => setNytt(true)}>+ Nytt møte</button><a className="lenkeknapp" href={til('kunder', 'moter')}>Alle møter</a></span>}>
          <Moter liste={kommende} tom="Ingen kommende møter." />
        </Seksjon>
        <Seksjon tittel={`Avholdte møter (${avholdte.length})`} hoyre={<span className="dempet liten-tekst">Nyeste først</span>}>
          <Moter liste={avholdte} tom="Ingen avholdte møter." bekreft />
        </Seksjon>
      </div>
      <Seksjon tittel="Bookede møter per rådgiver" hoyre={<Segment etikett="Periode" verdi={periode} sett={setPeriode} valg={PERIODER} />}>
        <ol className="moterangering">{rader.map(({ r, booket, avholdt, deltatt, fremover }, i) => (
          <li key={r.id} className={i === 0 && booket > 0 ? 'forst' : ''}>
            <span className="plass">{i + 1}</span>
            <Person t={r.id} str={56} navn={false} />
            <span className="rangering-navn"><b><a href={til('kapasitet', 'radgivere', r.id)}>{r.fullt}</a></b><span className="dempet liten-tekst">{fremover} fremover · {avholdt} avholdt · deltatt i {deltatt}</span></span>
            <span className="rangering-stolpe"><span style={{ width: `${(booket / topp) * 100}%` }} /></span>
            <span className="tall">{booket}<small>booket</small></span>
          </li>))}</ol>
        {s.utenBooker > 0 && <p className="dempet liten-tekst wi-mangler">{s.utenBooker} {flertall(s.utenBooker, 'møte', 'møter')} uten registrert booker er ikke fordelt.</p>}
      </Seksjon>
      <Seksjon tittel={`Aktive kunder (${kunder.length})`} hoyre={<a className="lenkeknapp" href={til('kunder', 'register', 'kunde')}>Kunderegisteret</a>}>
        {kunder.length ? <div className="kunde-rutenett">{kunder.map((v) => { const neste = kommende.find((x) => x.v.id === v.id)?.m.dato; return (
          <a key={v.id} className="kunde-flis" href={til('kunder', 'profil', v.id)}>
            <VLogo v={v} str={48} />
            <span className="kunde-flis-tekst"><b>{v.navn}</b>
              <span className="dempet liten-tekst">{v.ansvarlige.length ? `Ansvarlig: ${v.ansvarlige.map((x) => finnR(d.radgivere, x)?.navn || x).join(', ')}` : 'Mangler ansvarlig'}</span>
              <span className="dempet liten-tekst">{neste ? `Neste møte ${datoKort(neste)}` : v.sistKontakt ? `Sist kontakt ${datoKort(v.sistKontakt)}` : v.fase ? FASE_NAVN[v.fase] : 'Kunde'}</span></span>
            <span className="kunde-flis-merke" style={{ background: STATUS_FARGE.kunde }} />
          </a>); })}</div> : <Tomt>Ingen aktive kunder.</Tomt>}
      </Seksjon>
      {nytt && <NyttMote lukk={() => setNytt(false)} />}
      <Metode tittel="Om tallene">
        <p>Tallene hentes fra kunderegistrene i fagområdene du er logget inn på. En virksomhet telles én gang, også når den står i flere fagområder. Det samme gjelder møter med samme virksomhet på samme dag, når klokkeslettene ikke er ulike.</p>
        <p>Rangeringen følger perioden du velger. Bookede møter følger datoen møtet ble booket. Er den ikke ført, brukes datoen møtet ble registrert. For møter registrert i etterkant brukes møtedatoen. Avholdte møter er møter der datoen er passert, bortsett fra dem som er merket som ikke gjennomført.</p>
        <p>Booket og avholdt telles på den som booket møtet. For eldre møter er det den som står som ansvarlig for møtet, slik fagdashbordene også teller. Deltatt er avholdte møter personen var med på, også når andre booket. Står det ingen deltakere på møtet, regnes den som booket, som deltaker. Rediger møtet for å rette opplysningene. «Fremover» er alle kommende møter personen har booket.</p>
      </Metode>
    </div>
  );
}
