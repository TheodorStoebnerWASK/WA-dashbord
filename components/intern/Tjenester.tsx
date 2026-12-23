'use client';
// Tjenestekatalogen: hva WA tilbyr, med referansekunder, casebeskrivelser, salgsmateriell og hvem som har kompetansen.
import { Casekort } from './Casebank';
import { useState } from 'react';
import { Dokumentvalg } from './Dokumentvalg';
import { Seksjon } from '../felles';
import { VLogo } from './Kunder';
import { IkonFlis } from '../Ikon';
import type { Lenke, Tjeneste } from '@/lib/intern/typer';
import { Felt, ga, Handling, Panel, Person, til, Tomt, useIntern } from './felles';

const MATERIELL = [{ id: 'presentasjon', navn: 'Salgspresentasjon' }, { id: 'tilbud', navn: 'Tidligere tilbud' }];
const cases = (t: Tjeneste) => t.lenker.filter((x) => x.type === 'case'), materiell = (t: Tjeneste) => t.lenker.filter((x) => x.type !== 'case');

export function Tjenester({ valgt }: { valgt: string }) {
  const { d, lagre } = useIntern();
  const [ny, setNy] = useState(false), banken = (id: string) => d.caser.filter((c) => !c.arkivert && c.tjenester?.includes(id));
  const t = d.tjenester.find((x) => x.id === valgt);
  if (t) return <Profil t={t} />;
  return (
    <>
      <div className="wi-hode"><h1>Tjenester</h1><button className="knapp" onClick={() => setNy(true)}>Ny tjeneste</button></div>
      {!d.tjenesterBekreftet && <p className="merknad">Listen er et forslag. Rett navn og beskrivelser så de stemmer med det WA tilbyr. <button className="lenkeknapp" onClick={() => lagre({ type: 'bekreftTjenester' })}>Listen stemmer</button></p>}
      <div className="wi-kortnett">{d.tjenester.map((x) => { const r = d.radgivere.filter((y) => y.kompetanse?.includes(x.id)); const ref = d.virksomheter.filter((v) => x.referanser.includes(v.id)); return (
        <a key={x.id} className="wi-tjeneste" style={{ borderTopColor: x.farge }} href={til('tjenester', x.id)}>
          <span className="wi-navn"><IkonFlis ikon={x.ikon} farge={x.farge} str={36} /><b>{x.navn}</b></span>
          <span>{x.beskrivelse}</span>
          <span className="wi-tjenestefakta">
            <span><small>Referansekunder</small>{ref.length ? <span className="wi-merker">{ref.slice(0, 4).map((v) => <span key={v.id} className="wi-navn"><VLogo v={v} str={20} />{v.navn}</span>)}{ref.length > 4 && `+${ref.length - 4}`}</span> : <span className="dempet">Ingen valgt</span>}</span>
            <span><small>Casebeskrivelser</small>{cases(x).length + banken(x.id).length || <span className="dempet">Ingen</span>}</span>
            <span><small>Salgsmateriell</small>{materiell(x).length || <span className="dempet">Ingen</span>}</span>
          </span>
          <span className="wi-kort-bunn"><span className="wi-merker">{r.length ? r.slice(0, 6).map((y) => <Person key={y.id} t={y.id} navn={false} />) : <span className="dempet liten-tekst">Ingen rådgivere koblet</span>}</span></span>
        </a>); })}</div>
      {d.skjulteTjenester.length > 0 && <p className="dempet liten-tekst">Skjult: {d.skjulteTjenester.map((x) => <button key={x.id} className="lenkeknapp" onClick={() => lagre({ type: 'tjeneste', tjeneste: { ...x, skjult: false } })}>Vis {x.navn} igjen</button>)}</p>}
      {ny && <TjenestePanel lukk={() => setNy(false)} />}
    </>
  );
}

function Profil({ t }: { t: Tjeneste }) {
  const { d } = useIntern();
  const [rediger, setRediger] = useState(false);
  const r = d.radgivere.filter((y) => y.kompetanse?.includes(t.id)), fraBanken = d.caser.filter((c) => !c.arkivert && c.tjenester?.includes(t.id));
  const referanser = d.virksomheter.filter((v) => t.referanser.includes(v.id)), oppdrag = d.prosjekter.filter((p) => p.tjenester?.includes(t.id));
  const rediger1 = <button className="lenkeknapp" onClick={() => setRediger(true)}>Legg til</button>;
  const liste = (l: typeof referanser, tom: string) => (l.length ? <p className="wi-merker">{l.map((v) => <a key={v.id} className="wi-brikke" href={til('kunder', 'profil', v.id)}>{v.navn}</a>)}</p> : <Tomt>{tom}</Tomt>);
  return (
    <>
      <p className="wi-tilbake"><a href={til('tjenester')}>Alle tjenester</a></p>
      <div className="wi-hode"><div className="wi-profilhode"><IkonFlis ikon={t.ikon} farge={t.farge} str={52} /><div><h1>{t.navn}</h1><p>{t.beskrivelse}</p></div></div><button className="knapp" onClick={() => setRediger(true)}>Rediger</button></div>
      <Seksjon tittel="Referansekunder" stil={{ ikon: 'stjerne', farge: '#8A6100' }} hoyre={rediger1}>{liste(referanser, 'Ingen referansekunder er valgt.')}</Seksjon>
      <Seksjon tittel="Casebeskrivelser" stil={{ ikon: 'dokument', farge: '#1F7A52' }} hoyre={<span className="seksjon-handlinger"><a href={til('casebank')}>Casebank</a>{rediger1}</span>}>
        {fraBanken.length > 0 && <div className="wi-kortnett wi-casenett">{fraBanken.map((c) => <Casekort key={c.id} c={c} />)}</div>}
        {cases(t).length ? <div className="wi-caser">{cases(t).map((x) => { const v = d.virksomheter.find((y) => y.id === x.kunde); return <article key={x.id}><h3>{x.tittel}</h3>{v && <a className="wi-navn" href={til('kunder', 'profil', v.id)}><VLogo v={v} str={20} />{v.navn}</a>}{x.tekst && <p className="wi-fritekst">{x.tekst}</p>}{x.url && <a href={x.url} target="_blank" rel="noreferrer">Åpne dokumentet</a>}</article>; })}</div> : !fraBanken.length && <Tomt>Ingen casebeskrivelser.</Tomt>}
      </Seksjon>
      <Seksjon tittel="Salgsmateriell" stil={{ ikon: 'graf', farge: '#7A4FB0' }} hoyre={<span className="seksjon-handlinger"><a href={til('ressurser', 'tilbud')}>Tilbud og salgspresentasjoner</a>{rediger1}</span>}>
        {materiell(t).length ? <ul className="wi-liste">{materiell(t).map((x) => <li key={x.id}><a href={x.url} target="_blank" rel="noreferrer">{x.tittel}</a> <span className="dempet">{MATERIELL.find((y) => y.id === x.type)?.navn || MATERIELL[0].navn}</span></li>)}</ul> : <Tomt>Ingen lenker.</Tomt>}
      </Seksjon>
      <div className="rutenett-2">
        <Seksjon tittel="Rådgivere" stil={{ ikon: 'folk', farge: '#22709E' }}>{r.length ? <p className="wi-merker">{r.map((x) => <Person key={x.id} t={x.id} str={32} lenke />)}</p> : <Tomt>Ingen rådgivere er koblet til. Kompetanse registreres i <a href={til('kapasitet', 'radgivere')}>rådgiverprofilen</a>.</Tomt>}</Seksjon>
        <Seksjon tittel="Oppdrag" stil={{ ikon: 'liste', farge: '#2F6F99' }}>{oppdrag.length ? <ul className="wi-liste">{oppdrag.map((p) => <li key={p.id}><a href={til('prosjekter', 'oppdrag', p.id)}>{p.navn}</a>{p.kundeNavn && <span className="dempet liten-tekst">{p.kundeNavn}</span>}</li>)}</ul> : <Tomt>Ingen oppdrag er registrert med tjenesten.</Tomt>}</Seksjon>
      </div>
      {rediger && <TjenestePanel t={t} lukk={() => setRediger(false)} />}
    </>
  );
}

/** Redigerbar liste med lenker til dokumenter som finnes fra før. */
export function LenkeRader({ lenker, sett, typer, tittel = 'Lenker til dokumenter og mapper' }: { lenker: Lenke[]; sett: (l: Lenke[]) => void; typer?: { id: string; navn: string }[]; tittel?: string }) {
  return (
    <fieldset className="wi-rader lenker"><legend>{tittel}</legend>
      {lenker.map((x, i) => { const s = (y: Partial<Lenke>) => sett(lenker.map((z, j) => (j === i ? { ...z, ...y } : z))); return <div key={x.id}>
        {typer && <select aria-label="Type" value={x.type || typer[0].id} onChange={(e) => s({ type: e.target.value })}>{typer.map((t) => <option key={t.id} value={t.id}>{t.navn}</option>)}</select>}
        <input aria-label="Tittel" placeholder="Tittel" required value={x.tittel} onChange={(e) => s({ tittel: e.target.value })} /><Dokumentvalg krav verdi={x.url} sett={(url, t) => s({ url, tittel: x.tittel || t || '' })} />
        <button type="button" className="lenkeknapp" onClick={() => sett(lenker.filter((_, j) => j !== i))}>Fjern</button></div>; })}
      <button type="button" className="lenkeknapp" onClick={() => sett([...lenker, { id: Math.random().toString(36).slice(2, 10), tittel: '', url: '', type: typer?.[0].id }])}>Legg til dokument</button>
    </fieldset>
  );
}

function TjenestePanel({ t, lukk }: { t?: Tjeneste; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const [navn, setNavn] = useState(t?.navn || '');
  const [beskrivelse, setB] = useState(t?.beskrivelse || '');
  const [ref, setRef] = useState(t?.referanser || []);
  const [lenker, setL] = useState<Lenke[]>(t ? materiell(t) : []);
  const [caser, setCaser] = useState<Lenke[]>(t ? cases(t) : []);
  const settCase = (i: number, y: Partial<Lenke>) => setCaser(caser.map((z, j) => (j === i ? { ...z, ...y } : z)));
  const send = (skjult = false) => lagre({ type: 'tjeneste', synlige: d.virksomheter.map((v) => v.id), tjeneste: { id: t?.id, navn, beskrivelse, referanser: ref, lenker: [...lenker, ...caser], skjult } });
  const kandidater = d.virksomheter.filter((v) => (v.status === 'kunde' || v.status === 'tidligere') && !ref.includes(v.id));
  return (
    <Panel tittel={t ? `Rediger ${t.navn}` : 'Ny tjeneste'} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); const r = await send(); if (r.ok) { lukk(); if (r.id) ga('tjenester', r.id); } }}>
        <Felt etikett="Navn" bred><input required value={navn} onChange={(e) => setNavn(e.target.value)} /></Felt>
        <Felt etikett="Beskrivelse" bred><textarea rows={2} value={beskrivelse} onChange={(e) => setB(e.target.value)} /></Felt>
        <fieldset className="wi-rader"><legend>Referansekunder</legend>
          <p className="wi-merker">{ref.map((id) => <button key={id} type="button" className="wi-brikke" onClick={() => setRef(ref.filter((x) => x !== id))}>{d.virksomheter.find((v) => v.id === id)?.navn} ×</button>)}</p>
          <select aria-label="Legg til referansekunde" value="" onChange={(e) => e.target.value && setRef([...ref, e.target.value])}><option value="">Legg til kunde</option>{kandidater.map((v) => <option key={v.id} value={v.id}>{v.navn}</option>)}</select>
        </fieldset>
        <fieldset className="wi-rader case"><legend>Casebeskrivelser</legend>
          {caser.map((x, i) => <div key={x.id}>
            <input aria-label="Tittel på caset" placeholder="Tittel" required value={x.tittel} onChange={(e) => settCase(i, { tittel: e.target.value })} />
            <select aria-label="Kunde i caset" value={x.kunde || ''} onChange={(e) => settCase(i, { kunde: e.target.value })}><option value="">Uten kunde</option>{d.virksomheter.filter((v) => v.status === 'kunde' || v.status === 'tidligere' || v.id === x.kunde).map((v) => <option key={v.id} value={v.id}>{v.navn}</option>)}</select>
            <textarea aria-label="Beskrivelse av caset" placeholder="Utfordring, hva WA gjorde og resultat" rows={4} required={!x.url} value={x.tekst || ''} onChange={(e) => settCase(i, { tekst: e.target.value })} />
            <Dokumentvalg navn="Adresse til dokumentet" plassholder="https:// (valgfritt)" verdi={x.url} sett={(url, t) => settCase(i, { url, tittel: x.tittel || t || '' })} />
            <button type="button" className="lenkeknapp" onClick={() => setCaser(caser.filter((_, j) => j !== i))}>Fjern</button></div>)}
          <button type="button" className="lenkeknapp" onClick={() => setCaser([...caser, { id: Math.random().toString(36).slice(2, 10), tittel: '', url: '', type: 'case' }])}>Legg til casebeskrivelse</button>
        </fieldset>
        <LenkeRader lenker={lenker} sett={setL} typer={MATERIELL} tittel="Salgsmateriell" />
        <Handling>{t && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm(`Skjule ${t.navn} fra katalogen? Den kan vises igjen senere.`) && (await send(true)).ok) { lukk(); ga('tjenester'); } }}>Skjul tjenesten</button>}</Handling>
      </form>
    </Panel>
  );
}
