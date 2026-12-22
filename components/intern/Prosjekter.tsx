'use client';
// Enkel prosjektoversikt: oppdrag, tilbud og leveranser, koblet til kunde, ansvarlig og dokumentmapper.
import { useState } from 'react';
import { Seksjon, Segment } from '../felles';
import { FristListe } from './Oversikt';
import { TilbudPanel, VLogo } from './Kunder';
import { MulighetPanel } from './Salg';
import { LenkeRader } from './Tjenester';
import { hoererTil, INTERN_SEKTORER, PROSJEKT_FARGE, PROSJEKT_STATUS, sektorInfo, type InternSektor, type Lenke, type Leveranse, type Prosjekt, type ProsjektStatus, type Virksomhet } from '@/lib/intern/typer';
import { apneTilbud, type Salgslinje, datoKort, Felt, finnR, frister, ga, Handling, kr, Merke, Panel, Person, PersonValg, SektorMerke, til, timer, Tomt, useIntern, useMeg } from './felles';

const neste = (p: Prosjekt) => p.leveranser.filter((l) => !l.ferdig).sort((a, b) => (a.dato || '9').localeCompare(b.dato || '9'))[0];

export function Prosjekter({ under, id }: { under: string; id: string }) {
  const { d } = useIntern();
  const ny = id === 'ny' || id.startsWith('ny:');
  const p = d.prosjekter.find((x) => x.id === id);
  if (under === 'oppdrag' && id && !ny) return p ? <Profil p={p} /> : <Tomt>Fant ikke prosjektet. <a href={til('prosjekter')}>Alle oppdrag</a></Tomt>;
  return (
    <>
      <div className="wi-hode"><h1>Prosjekter</h1><button className="knapp" onClick={() => ga('prosjekter', 'oppdrag', 'ny')}>Nytt prosjekt</button></div>
      {under === 'tilbud' ? <Tilbud /> : under === 'leveranser' ? <Leveranser /> : <Oppdrag />}
      {ny && <ProsjektPanel kunde={d.virksomheter.find((v) => v.id === id.slice(3))} lukk={() => ga('prosjekter', 'oppdrag')} />}
    </>
  );
}

function Oppdrag() {
  const { d } = useIntern();
  const [vis, setVis] = useState<'aktive' | 'ferdig'>('aktive');
  const [sektor, setSektor] = useState<InternSektor | ''>('');
  const liste = d.prosjekter.filter((p) => (p.status === 'ferdig') === (vis === 'ferdig') && (!sektor || p.sektor === sektor)).sort((a, b) => (neste(a)?.dato || '9').localeCompare(neste(b)?.dato || '9') || a.navn.localeCompare(b.navn, 'nb'));
  return (
    <>
      <div className="wi-filtre"><Segment etikett="Status" verdi={vis} sett={setVis} valg={[{ id: 'aktive', navn: 'Pågående' }, { id: 'ferdig', navn: 'Avsluttede' }]} />
        <Segment<InternSektor | ''> etikett="Fagområde" verdi={sektor} sett={setSektor} valg={[{ id: '', navn: 'Alle' }, ...INTERN_SEKTORER.filter((s) => d.sektorer.includes(s.id)).map((s) => ({ id: s.id, navn: s.kort }))]} /></div>
      {liste.length ? <div className="tabell-rull"><table className="pa-tabell klikkbar wi-tabell">
        <thead><tr><th>Prosjekt</th><th className="k-omrade">Område</th><th>Ansvarlig</th><th className="k-bred">Team</th><th>Neste leveranse</th><th>Status</th></tr></thead>
        <tbody>{liste.map((p) => { const n = neste(p); return (
          <tr key={p.id} className="klikkbar" onClick={() => ga('prosjekter', 'oppdrag', p.id)}>
            <td className="bryt"><a href={til('prosjekter', 'oppdrag', p.id)} onClick={(e) => e.stopPropagation()}><b>{p.navn}</b></a>{p.kundeNavn && <span className="dempet liten-tekst wi-linje">{p.kundeNavn}</span>}</td>
            <td className="k-omrade"><SektorMerke s={p.sektor} /></td><td><Person t={p.ansvarlig} /></td>
            <td className="k-bred"><span className="wi-merker">{p.team.map((t) => <Person key={t.r} t={t.r} navn={false} />)}</span></td>
            <td className="bryt">{n ? <>{n.tittel}<span className={`liten-tekst wi-linje${n.dato && n.dato < d.idag ? ' wi-rod' : ' dempet'}`}>{datoKort(n.dato) || 'Uten dato'}</span></> : <span className="dempet">Ingen</span>}</td>
            <td><Merke tekst={PROSJEKT_STATUS[p.status]} farge={PROSJEKT_FARGE[p.status]} /></td>
          </tr>); })}</tbody></table></div> : <Tomt>{vis === 'ferdig' ? 'Ingen avsluttede prosjekter.' : 'Ingen prosjekter er registrert.'}</Tomt>}
    </>
  );
}

function Tilbud() {
  const { d } = useIntern();
  const [apen, setApen] = useState<Salgslinje | null>(null);
  const liste = apneTilbud(d).sort((a, b) => (a.frist || '9').localeCompare(b.frist || '9') || a.v.navn.localeCompare(b.v.navn, 'nb'));
  const sum = liste.reduce((a, x) => a + (x.verdi || 0), 0), uten = liste.filter((x) => x.verdi == null).length;
  if (!liste.length) return <Tomt>Ingen åpne tilbud. Salgsmuligheter og virksomheter i fasen «Tilbud sendt» eller med kommende tilbudsfrist vises her.</Tomt>;
  return (
    <>
      <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Virksomhet</th><th>Område</th><th>Ansvarlig</th><th>Siste kontakt</th><th>Frist</th><th>Verdi</th><th></th></tr></thead>
        <tbody>{liste.map((x) => <tr key={x.id}><td><span className="wi-navn"><VLogo v={x.v} /><span><a href={til('kunder', 'profil', x.v.id)}>{x.v.navn}</a>{x.m && <span className="dempet liten-tekst wi-linje">{x.tittel}</span>}</span></span></td><td><span className="wi-merker">{x.omrader.map((y) => <SektorMerke key={y} s={y} />)}</span></td><td><Person t={x.ansvarlig} /></td><td>{datoKort(x.v.sistKontakt)}</td><td>{datoKort(x.frist)}</td><td className="tall">{x.verdi != null ? kr(x.verdi) : <span className="dempet">Ikke registrert</span>}</td><td><button className="lenkeknapp" onClick={() => setApen(x)}>Rediger</button></td></tr>)}
          {sum > 0 && <tr className="wi-sum"><td colSpan={5}>Samlet{uten ? `, ${uten} uten verdi` : ''}</td><td className="tall">{kr(sum)}</td><td /></tr>}</tbody></table></div>
      {apen && (apen.m ? <MulighetPanel v={apen.v} m={apen.m} lukk={() => setApen(null)} /> : <TilbudPanel v={apen.v} lukk={() => setApen(null)} />)}
    </>
  );
}
function Leveranser() {
  const { d } = useIntern();
  const l = frister(d, 180).filter((f) => f.type === 'Leveranse');
  return l.length ? <FristListe liste={l} idag={d.idag} /> : <Tomt>Ingen leveranser med dato det neste halvåret.</Tomt>;
}

function Profil({ p }: { p: Prosjekt }) {
  const { d, lagre, lagrer } = useIntern();
  const [rediger, setRediger] = useState(false);
  const v = d.virksomheter.find((x) => hoererTil(x, p.kunde));
  return (
    <>
      <p className="wi-tilbake"><a href={til('prosjekter')}>Alle oppdrag</a></p>
      <div className="wi-hode"><div><h1>{p.navn}</h1><p className="wi-merker"><Merke tekst={PROSJEKT_STATUS[p.status]} farge={PROSJEKT_FARGE[p.status]} /><SektorMerke s={p.sektor} />{v ? <a href={til('kunder', 'profil', v.id)}>{v.navn}</a> : p.kundeNavn && <span>{p.kundeNavn}</span>}</p></div><button className="knapp" onClick={() => setRediger(true)}>Rediger</button></div>
      <div className="stats kompakt wi-fakta">
        <div><span className="eyebrow">Ansvarlig</span><Person t={p.ansvarlig} lenke /></div>
        <div><span className="eyebrow">Periode</span><b>{p.start || p.slutt ? `${datoKort(p.start) || 'Uten startdato'} – ${datoKort(p.slutt) || 'uten sluttdato'}` : 'Ikke satt'}</b></div>
        <div><span className="eyebrow">Tjenester</span><b>{p.tjenester?.map((t) => d.tjenester.find((x) => x.id === t)?.navn).filter(Boolean).join(', ') || 'Ikke valgt'}</b></div>
      </div>
      <div className="rutenett-2">
        <Seksjon tittel="Leveranser" stil={{ ikon: 'mal', farge: '#1F7A52' }}>{p.leveranser.length ? <ul className="wi-liste">{[...p.leveranser].sort((a, b) => Number(!!a.ferdig) - Number(!!b.ferdig) || (a.dato || '9').localeCompare(b.dato || '9')).map((l) => <li key={l.id} className={l.ferdig ? 'ferdig' : ''}><label className="bryter"><input type="checkbox" disabled={lagrer} checked={!!l.ferdig} onChange={(e) => lagre({ type: 'prosjekt', prosjekt: { ...p, leveranser: p.leveranser.map((x) => (x.id === l.id ? { ...x, ferdig: e.target.checked } : x)) } })} /> <span>{l.tittel}</span></label><span className={`liten-tekst ${!l.ferdig && l.dato && l.dato < d.idag ? 'wi-rod' : 'dempet'}`}>{[datoKort(l.dato) || 'Uten dato', finnR(d.radgivere, l.ansvarlig)?.navn].filter(Boolean).join(' · ')}</span></li>)}</ul> : <Tomt>Ingen leveranser registrert.</Tomt>}</Seksjon>
        <Seksjon tittel="Team" stil={{ ikon: 'folk', farge: '#22709E' }}>{p.team.length ? <ul className="wi-liste">{p.team.map((t) => <li key={t.r}><Person t={t.r} lenke /> <span className="dempet liten-tekst">{timer(t.timer)} per uke</span></li>)}</ul> : <Tomt>Ingen rådgivere er satt opp.</Tomt>}</Seksjon>
      </div>
      <Seksjon tittel="Dokumenter og mapper" stil={{ ikon: 'dokument', farge: '#5E5B55' }}>{p.lenker.length ? <ul className="wi-liste">{p.lenker.map((l) => <li key={l.id}><a href={l.url} target="_blank" rel="noreferrer">{l.tittel}</a></li>)}</ul> : <Tomt>Ingen lenker.</Tomt>}</Seksjon>
      {rediger && <ProsjektPanel p={p} lukk={() => setRediger(false)} />}
    </>
  );
}

function ProsjektPanel({ p, kunde, lukk }: { p?: Prosjekt; kunde?: Virksomhet; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const meg = finnR(d.radgivere, useMeg());
  const [f, setF] = useState({ navn: p?.navn || '', sektor: (p?.sektor || kunde?.deler[0].sektor || (d.sektorer.length === 1 ? d.sektorer[0] : '')) as InternSektor | '', kunde: p?.kunde || kunde?.id || '', kundeNavn: p?.kundeNavn || kunde?.navn || '', ansvarlig: p?.ansvarlig ?? (finnR(d.radgivere, kunde?.ansvarlige[0])?.id || ''), start: p?.start || (p ? '' : d.idag), slutt: p?.slutt || '', status: (p?.status || 'pagar') as ProsjektStatus });
  const [team, setTeam] = useState((p?.team || []).map((t) => ({ r: t.r, timer: String(t.timer) })));
  const [tjenester, setTj] = useState(p?.tjenester || []);
  const [lev, setLev] = useState<Leveranse[]>(p?.leveranser || []);
  const [lenker, setL] = useState<Lenke[]>(p?.lenker || []);
  const valgtKunde = d.virksomheter.find((v) => v.id === f.kunde);
  const nyId = () => Math.random().toString(36).slice(2, 10);
  return (
    <Panel tittel={p ? 'Rediger prosjekt' : 'Nytt prosjekt'} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => {
        e.preventDefault();
        const r = await lagre({ type: 'prosjekt', prosjekt: { ...f, id: p?.id, team: team.filter((t) => t.r).map((t) => ({ r: t.r, timer: Number(t.timer.replace(',', '.')) || 0 })), tjenester, leveranser: lev, lenker } });
        if (r.ok) { lukk(); if (r.id) ga('prosjekter', 'oppdrag', r.id); }
      }}>
        <div className="wi-skjema">
          <Felt etikett="Prosjekt" bred><input required autoFocus value={f.navn} onChange={(e) => setF({ ...f, navn: e.target.value })} /></Felt>
          <Felt etikett="Kunde" bred><select value={f.kunde} onChange={(e) => { const v = d.virksomheter.find((x) => x.id === e.target.value); setF({ ...f, kunde: v?.id || '', kundeNavn: v?.navn || '', sektor: f.sektor || v?.deler[0].sektor || '', ansvarlig: f.ansvarlig || finnR(d.radgivere, v?.ansvarlige[0])?.id || '' }); }}><option value="">Internt prosjekt eller ikke i registeret</option>{f.kunde && !valgtKunde && <option value={f.kunde}>{f.kundeNavn}</option>}{d.virksomheter.map((v) => <option key={v.id} value={v.id}>{v.navn}</option>)}</select></Felt>
          <Felt etikett="Fagområde"><select required value={f.sektor} onChange={(e) => setF({ ...f, sektor: e.target.value as InternSektor })}><option value="">Velg</option>{d.sektorer.map((s) => <option key={s} value={s}>{sektorInfo(s)!.navn}</option>)}</select></Felt>
          <Felt etikett="Ansvarlig rådgiver"><PersonValg verdi={f.ansvarlig} sett={(x) => setF({ ...f, ansvarlig: x })} /></Felt>
          <Felt etikett="Start"><input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Felt>
          <Felt etikett="Slutt"><input type="date" min={f.start || undefined} value={f.slutt} onChange={(e) => setF({ ...f, slutt: e.target.value })} /></Felt>
          <Felt etikett="Status"><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ProsjektStatus })}>{Object.entries(PROSJEKT_STATUS).map(([i, n]) => <option key={i} value={i}>{n}</option>)}</select></Felt>
        </div>
        <fieldset className="wi-rader team"><legend>Team og planlagte timer per uke</legend>
          {team.map((t, i) => { const s = (y: Partial<typeof t>) => setTeam(team.map((z, j) => (j === i ? { ...z, ...y } : z))); return <div key={i}><PersonValg verdi={t.r} sett={(r) => s({ r })} tom="Velg rådgiver" /><input aria-label="Timer per uke" inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" required value={t.timer} onChange={(e) => s({ timer: e.target.value })} /><button type="button" className="lenkeknapp" onClick={() => setTeam(team.filter((_, j) => j !== i))}>Fjern</button></div>; })}
          <button type="button" className="lenkeknapp" onClick={() => setTeam([...team, { r: team.length ? '' : f.ansvarlig || meg?.id || '', timer: '' }])}>Legg til rådgiver</button>
        </fieldset>
        <fieldset className="wi-rader leveranser"><legend>Leveranser</legend>
          {lev.map((l, i) => { const s = (y: Partial<Leveranse>) => setLev(lev.map((z, j) => (j === i ? { ...z, ...y } : z))); return <div key={l.id}><input aria-label="Leveranse" placeholder="Leveranse" required value={l.tittel} onChange={(e) => s({ tittel: e.target.value })} /><input type="date" aria-label="Dato" value={l.dato || ''} onChange={(e) => s({ dato: e.target.value })} /><PersonValg verdi={l.ansvarlig} sett={(a) => s({ ansvarlig: a })} tom="Prosjektansvarlig" /><button type="button" className="lenkeknapp" onClick={() => setLev(lev.filter((_, j) => j !== i))}>Fjern</button></div>; })}
          <button type="button" className="lenkeknapp" onClick={() => setLev([...lev, { id: nyId(), tittel: '' }])}>Legg til leveranse</button>
        </fieldset>
        <fieldset className="wi-valg"><legend>Tjenester</legend>{d.tjenester.map((t) => <label key={t.id} className="bryter"><input type="checkbox" checked={tjenester.includes(t.id)} onChange={(e) => setTj(e.target.checked ? [...tjenester, t.id] : tjenester.filter((x) => x !== t.id))} /> {t.navn}</label>)}</fieldset>
        <LenkeRader lenker={lenker} sett={setL} />
        <Handling>{p && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm(`Slette prosjektet «${p.navn}»? Velg status Avsluttet hvis det skal beholdes som referanse.`) && (await lagre({ type: 'slettProsjekt', id: p.id })).ok) ga('prosjekter'); }}>Slett prosjektet</button>}</Handling>
      </form>
    </Panel>
  );
}
