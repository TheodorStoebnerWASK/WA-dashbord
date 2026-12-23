'use client';
// Forsiden i WA Intern: fagdashbordene, tre byråtall, møtestatistikk per rådgiver og de nærmeste møtene. Resten ligger på undersidene.
import { useState, type CSSProperties } from 'react';
import { Seksjon, Segment } from '../felles';
import { Metode } from '../Metode';
import { INTERN_SEKTORER, type InternSektor } from '@/lib/intern/typer';
import { motestatistikk, PERIODER, periodeFra, type Periode } from '@/lib/intern/moter';
import { plussDager } from '@/lib/intern/kapasitet';
import { BekreftMote, VLogo } from './Kunder';
import { datoKort, finnR, moterI, Person, til, Tomt, useIntern } from './felles';

/** De viktigste sidene i hvert fagområde, høyst fire. Resten står i områdets egen meny. Bildene ligger i public/omrade/<id>.jpg. */
const DIREKTE: Record<InternSektor, { navn: string; hash: string }[]> = {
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
          {har && <ul>{DIREKTE[s.id].map((x) => <li key={x.hash}><a href={`${s.sti}#${x.hash}`}>{x.navn}</a></li>)}</ul>}
          <a className="wi-fagkort-knapp" href={har ? s.sti : `/login?til=${s.id}`} aria-label={har ? `Åpne ${s.navn}` : `Logg inn på ${s.navn}`}>{har ? 'Åpne fagdashbord' : 'Logg inn'}<span aria-hidden="true">→</span></a>
        </article>); })}
    </section>
  );
}

const entall = (n: number, en: string, flere: string) => `${n} ${n === 1 ? en : flere}`;
export function Oversikt() {
  const { d } = useIntern();
  const [periode, setPeriode] = useState<Periode>('maned');
  const [naar, setNaar] = useState<'kommende' | 'avholdt'>('kommende');
  const dato = new Date(d.idag + 'T12:00').toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const s = motestatistikk(d.virksomheter, (n) => finnR(d.radgivere, n)?.id, periodeFra(periode, d.idag), d.idag);
  const rader = d.radgivere.map((r) => ({ r, ...(s.per[r.id] || { booket: 0, avholdt: 0 }) })).sort((a, b) => b.booket - a.booket || b.avholdt - a.avholdt || a.r.fullt.localeCompare(b.r.fullt, 'nb'));
  const halv = Math.ceil(rader.length / 2);
  const kunder = d.virksomheter.filter((v) => v.status === 'kunde').length;
  const moter = (naar === 'kommende' ? moterI(d, d.idag, '9999-12-31') : moterI(d, plussDager(d.idag, -370), plussDager(d.idag, -1)).filter((x) => x.m.id && x.m.gjennomfort !== false).reverse()).slice(0, 5);
  const mangler = [s.utenDato && `${entall(s.utenDato, 'møte', 'møter')} uten bookingdato`, s.utenBooker && `${entall(s.utenBooker, 'møte', 'møter')} uten registrert booker`].filter(Boolean).join(', ');
  return (
    <div className="wi-forside">
      <div className="wi-identitet"><div><h1>WA Intern</h1><p>{dato[0].toUpperCase() + dato.slice(1)}</p></div></div>
      <Fagdashbord />
      <section className="wi-byra" aria-label="Byråoversikt">
        <a href={til('kunder', 'register', 'kunde')}><b>{kunder}</b><span>{kunder === 1 ? 'aktiv kunde' : 'aktive kunder'}</span></a>
        <a href={til('kunder', 'moter')}><b>{s.booket}</b><span>{s.booket === 1 ? 'booket møte' : 'bookede møter'}</span></a>
        <a href={til('kunder', 'moter', 'avholdt')}><b>{s.avholdt}</b><span>{s.avholdt === 1 ? 'avholdt møte' : 'avholdte møter'}{s.ubekreftet > 0 && <small>{s.ubekreftet} venter på bekreftelse</small>}</span></a>
        <Segment etikett="Periode for møtestatistikken" verdi={periode} sett={setPeriode} valg={PERIODER} />
      </section>
      <div className="rutenett-2">
        <Seksjon tittel="Møtestatistikk" hoyre={<span className="dempet">{PERIODER.find((p) => p.id === periode)!.navn}</span>}>
          <div className="wi-motetall">{[rader.slice(0, halv), rader.slice(halv)].map((l, i) => l.length > 0 && (
            <table key={i}><thead><tr><th scope="col">Rådgiver</th><th scope="col">Booket</th><th scope="col">Avholdt</th></tr></thead>
              <tbody>{l.map(({ r, booket, avholdt }) => <tr key={r.id}><th scope="row"><a href={til('kapasitet', 'radgivere', r.id)}><Person t={r.id} str={28} /></a></th><td>{booket}</td><td>{avholdt}</td></tr>)}</tbody></table>))}</div>
          {mangler && <p className="dempet liten-tekst wi-mangler">Ikke fordelt: {mangler}.</p>}
        </Seksjon>
        <Seksjon tittel="Møter" hoyre={<span className="seksjon-handlinger"><Segment etikett="Tidspunkt" verdi={naar} sett={setNaar} valg={[{ id: 'kommende', navn: 'Kommende' }, { id: 'avholdt', navn: 'Avholdte' }]} /><a href={til('kunder', 'moter', ...(naar === 'avholdt' ? ['avholdt'] : []))}>Alle møter</a></span>}>
          {moter.length ? <ul className="wi-moteliste">{moter.map(({ v, m }) => (
            <li key={`${v.id}-${m.dato}-${m.id}`}>
              <VLogo v={v} str={32} />
              <span className="wi-mote-hva"><a href={til('kunder', 'profil', v.id)}><b>{v.navn}</b></a><span className="dempet">{m.tema}</span></span>
              <span className="wi-mote-hvem">{m.deltakere || (m.ansvarlig && finnR(d.radgivere, m.ansvarlig)?.navn) || ''}</span>
              <span className="wi-mote-naar"><b>{datoKort(m.dato)}</b>{m.gjennomfort === undefined && naar === 'avholdt' ? <BekreftMote v={v} m={m} /> : m.tid && <span className="dempet">kl. {m.tid.replace(':', '.')}</span>}</span>
            </li>))}</ul> : <Tomt>{naar === 'kommende' ? 'Ingen kommende møter.' : 'Ingen avholdte møter.'}</Tomt>}
        </Seksjon>
      </div>
      <Metode tittel="Om tallene">
        <p>Tallene hentes fra kunderegistrene i fagområdene du er logget inn på. En virksomhet telles én gang, også når den står i flere fagområder. Det samme gjelder møter med samme virksomhet på samme dag, når klokkeslettene ikke er ulike.</p>
        <p>Bookede møter følger datoen møtet ble booket. Er den ikke ført, brukes datoen møtet ble registrert, hvis det skjedde før eller på møtedagen. Avholdte møter følger møtedatoen, og telles når de er bekreftet gjennomført eller registrert i etterkant.</p>
        <p>Begge tallene regnes på den som er registrert som møtebooker. Kundeansvarlig brukes ikke som erstatning. Møter registrert før 8. desember 2026, og møter fra slutten av desember der bookeren ikke er bekreftet, står som uten registrert booker. Rediger møtet for å fylle ut opplysningene.</p>
      </Metode>
    </div>
  );
}
