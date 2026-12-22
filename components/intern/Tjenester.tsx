'use client';
// Tjenestekatalogen: hva WA tilbyr, og hvem som har kompetansen.
import { useState } from 'react';
import { Seksjon } from '../felles';
import { IkonFlis } from '../Ikon';
import type { Lenke, Tjeneste } from '@/lib/intern/typer';
import { Felt, ga, Handling, Panel, Person, til, Tomt, useIntern } from './felles';

const LENKETYPER = [{ id: 'presentasjon', navn: 'Salgspresentasjon' }, { id: 'tilbud', navn: 'Tidligere tilbud' }, { id: 'case', navn: 'Casebeskrivelse' }];

export function Tjenester({ valgt }: { valgt: string }) {
  const { d, lagre } = useIntern();
  const [ny, setNy] = useState(false);
  const t = d.tjenester.find((x) => x.id === valgt);
  if (t) return <Profil t={t} />;
  return (
    <>
      <div className="wi-hode"><h1>Tjenester</h1><button className="knapp" onClick={() => setNy(true)}>Ny tjeneste</button></div>
      {!d.tjenesterBekreftet && <p className="merknad">Listen er et forslag. Rett navn og beskrivelser så de stemmer med det WA tilbyr. <button className="lenkeknapp" onClick={() => lagre({ type: 'bekreftTjenester' })}>Listen stemmer</button></p>}
      <div className="wi-kortnett">{d.tjenester.map((x) => { const r = d.radgivere.filter((y) => y.kompetanse?.includes(x.id)); const k = d.virksomheter.filter((v) => v.tjenester.includes(x.id)).length; return (
        <a key={x.id} className="wi-tjeneste" style={{ borderTopColor: x.farge }} href={til('tjenester', x.id)}>
          <span className="wi-navn"><IkonFlis ikon={x.ikon} farge={x.farge} str={36} /><b>{x.navn}</b></span>
          <span>{x.beskrivelse}</span>
          <span className="wi-kort-bunn"><span className="wi-merker">{r.length ? r.slice(0, 6).map((y) => <Person key={y.id} t={y.id} navn={false} />) : <span className="dempet liten-tekst">Ingen rådgivere koblet</span>}</span><span className="dempet liten-tekst">{k ? `${k} ${k === 1 ? 'kunde' : 'kunder'}` : ''}</span></span>
        </a>); })}</div>
      {d.skjulteTjenester.length > 0 && <p className="dempet liten-tekst">Skjult: {d.skjulteTjenester.map((x) => <button key={x.id} className="lenkeknapp" onClick={() => lagre({ type: 'tjeneste', tjeneste: { ...x, skjult: false } })}>Vis {x.navn} igjen</button>)}</p>}
      {ny && <TjenestePanel lukk={() => setNy(false)} />}
    </>
  );
}

function Profil({ t }: { t: Tjeneste }) {
  const { d } = useIntern();
  const [rediger, setRediger] = useState(false);
  const r = d.radgivere.filter((y) => y.kompetanse?.includes(t.id));
  const kjoper = d.virksomheter.filter((v) => v.tjenester.includes(t.id)), aktuelle = d.virksomheter.filter((v) => v.aktuelle.includes(t.id));
  const referanser = d.virksomheter.filter((v) => t.referanser.includes(v.id));
  const liste = (l: typeof kjoper, tom: string) => (l.length ? <p className="wi-merker">{l.map((v) => <a key={v.id} className="wi-brikke" href={til('kunder', 'profil', v.id)}>{v.navn}</a>)}</p> : <Tomt>{tom}</Tomt>);
  return (
    <>
      <p className="wi-tilbake"><a href={til('tjenester')}>Alle tjenester</a></p>
      <div className="wi-hode"><div className="wi-profilhode"><IkonFlis ikon={t.ikon} farge={t.farge} str={52} /><div><h1>{t.navn}</h1><p>{t.beskrivelse}</p></div></div><button className="knapp" onClick={() => setRediger(true)}>Rediger</button></div>
      <Seksjon tittel="Rådgivere" stil={{ ikon: 'folk', farge: '#22709E' }}>{r.length ? <p className="wi-merker">{r.map((x) => <Person key={x.id} t={x.id} str={32} lenke />)}</p> : <Tomt>Ingen rådgivere er koblet til. Kompetanse registreres i <a href={til('kapasitet', 'radgivere')}>rådgiverprofilen</a>.</Tomt>}</Seksjon>
      <div className="rutenett-2">
        <Seksjon tittel="Kjøper tjenesten i dag" stil={{ ikon: 'koffert', farge: '#1F7A52' }}>{liste(kjoper, 'Ingen kunder er registrert. Tjenester velges i kundeprofilen.')}</Seksjon>
        <Seksjon tittel="Aktuelle å tilby" stil={{ ikon: 'vekst', farge: '#7A4FB0' }}>{liste(aktuelle, 'Ingen virksomheter er vurdert som aktuelle.')}</Seksjon>
      </div>
      <Seksjon tittel="Referansekunder" stil={{ ikon: 'stjerne', farge: '#8A6100' }}>{liste(referanser, 'Ingen referansekunder er valgt.')}</Seksjon>
      <div className="wi-tre">{LENKETYPER.map((y) => { const l = t.lenker.filter((x) => (x.type || 'presentasjon') === y.id); return <Seksjon key={y.id} tittel={y.navn} stil={{ ikon: 'dokument', farge: '#5E5B55' }}>{l.length ? <ul className="wi-liste">{l.map((x) => <li key={x.id}><a href={x.url} target="_blank" rel="noreferrer">{x.tittel}</a></li>)}</ul> : <Tomt>Ingen lenker.</Tomt>}</Seksjon>; })}</div>
      {rediger && <TjenestePanel t={t} lukk={() => setRediger(false)} />}
    </>
  );
}

/** Redigerbar liste med lenker til dokumenter som finnes fra før. */
export function LenkeRader({ lenker, sett, typer }: { lenker: Lenke[]; sett: (l: Lenke[]) => void; typer?: { id: string; navn: string }[] }) {
  return (
    <fieldset className="wi-rader lenker"><legend>Lenker til dokumenter og mapper</legend>
      {lenker.map((x, i) => { const s = (y: Partial<Lenke>) => sett(lenker.map((z, j) => (j === i ? { ...z, ...y } : z))); return <div key={x.id}>
        {typer && <select aria-label="Type" value={x.type || typer[0].id} onChange={(e) => s({ type: e.target.value })}>{typer.map((t) => <option key={t.id} value={t.id}>{t.navn}</option>)}</select>}
        <input aria-label="Tittel" placeholder="Tittel" required value={x.tittel} onChange={(e) => s({ tittel: e.target.value })} /><input aria-label="Adresse" type="url" placeholder="https://" required value={x.url} onChange={(e) => s({ url: e.target.value })} />
        <button type="button" className="lenkeknapp" onClick={() => sett(lenker.filter((_, j) => j !== i))}>Fjern</button></div>; })}
      <button type="button" className="lenkeknapp" onClick={() => sett([...lenker, { id: Math.random().toString(36).slice(2, 10), tittel: '', url: '', type: typer?.[0].id }])}>Legg til lenke</button>
    </fieldset>
  );
}

function TjenestePanel({ t, lukk }: { t?: Tjeneste; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const [navn, setNavn] = useState(t?.navn || '');
  const [beskrivelse, setB] = useState(t?.beskrivelse || '');
  const [ref, setRef] = useState(t?.referanser || []);
  const [lenker, setL] = useState<Lenke[]>(t?.lenker || []);
  const send = (skjult = false) => lagre({ type: 'tjeneste', synlige: d.virksomheter.map((v) => v.id), tjeneste: { id: t?.id, navn, beskrivelse, referanser: ref, lenker, skjult } });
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
        <LenkeRader lenker={lenker} sett={setL} typer={LENKETYPER} />
        <Handling>{t && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm(`Skjule ${t.navn} fra katalogen? Den kan vises igjen senere.`) && (await send(true)).ok) { lukk(); ga('tjenester'); } }}>Skjul tjenesten</button>}</Handling>
      </form>
    </Panel>
  );
}
