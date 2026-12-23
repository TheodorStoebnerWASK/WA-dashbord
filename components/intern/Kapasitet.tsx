'use client';
// Kapasitet uke for uke og rådgiverprofiler. Tallene er planlagt arbeid, ikke målt arbeid.
import { Fragment, useState } from 'react';
import { Seksjon } from '../felles';
import { Metode } from '../Metode';
import { NIVA_NAVN, plussDager, samlet, STANDARD_TIMER, ukenr } from '@/lib/intern/kapasitet';
import { INTERN_SEKTORER, PROSJEKT_FARGE, PROSJEKT_STATUS, type Fravaer, type InternSektor, type Radgiver } from '@/lib/intern/typer';
import { datoKort, Felt, finnR, ga, Handling, Merke, Panel, Person, SektorMerke, Soyle, STATUS_NAVN, til, timer, Tomt, useIntern } from './felles';

/** Timer uten planlagt oppdrag. En overbooket uke trekker ikke fra de andre. */
const ledig = (u: { planlagt: number; tilgjengelig: number }[]) => u.reduce((a, x) => a + Math.max(0, x.tilgjengelig - x.planlagt), 0);
const ukeTekst = (u: string) => `${datoKort(u)}–${datoKort(plussDager(u, 4))}`;

export function Kapasitet({ under, id }: { under: string; id: string }) {
  if (under === 'radgivere') return id ? <RadgiverProfil id={id} /> : <Radgivere />;
  return <Uker />;
}

function Uker() {
  const { d } = useIntern();
  const [apen, setApen] = useState('');
  const med = d.kapasitet.some((k) => k.registrert);
  return (
    <>
      <div className="wi-hode"><h1>Kapasitet</h1><a className="knapp" href={til('prosjekter', 'oppdrag', 'ny')}>Planlegg oppdrag</a></div>
      <p className="wi-tegn">{(['ledig', 'hoy', 'over'] as const).map((n) => <span key={n}><i className={n} />{NIVA_NAVN[n]}</span>)}</p>
      <div className="tabell-rull"><table className="pa-tabell wi-tabell wi-uker">
        <thead><tr><th>Rådgiver</th>{d.uker.map((u) => <th key={u}>Uke {ukenr(u)}<span className="dempet">{ukeTekst(u)}</span></th>)}</tr></thead>
        <tbody>
          {d.radgivere.map((r) => { const k = d.kapasitet.find((x) => x.r === r.id)!; const vis = apen === r.id; return (
            <Fragment key={r.id}>
              <tr>
                <td><span className="wi-navn"><Person t={r.id} lenke />{k.uker.some((u) => u.oppdrag.length) && <button className="lenkeknapp" aria-expanded={vis} onClick={() => setApen(vis ? '' : r.id)}>{vis ? 'Skjul' : 'Oppdrag'}</button>}</span></td>
                {k.registrert ? k.uker.map((u) => <td key={u.uke}><Soyle andel={u.andel} etikett={r.navn} /></td>) : <td colSpan={d.uker.length} className="dempet">Ingen timer registrert</td>}
              </tr>
              {vis && <tr className="wi-detalj"><td className="dempet">Planlagt av tilgjengelig</td>{k.uker.map((u) => <td key={u.uke}><b>{timer(u.planlagt)} av {timer(u.tilgjengelig)}</b>{u.oppdrag.map((o, i) => <span key={i}>{o.navn}: {timer(o.timer)}</span>)}</td>)}</tr>}
            </Fragment>); })}
          {med && <tr className="wi-sum"><td>Samlet</td>{d.uker.map((u, i) => <td key={u}><Soyle andel={samlet(d.kapasitet, i)} etikett="Samlet" /></td>)}</tr>}
        </tbody>
      </table></div>
      <Metode tittel="Slik beregnes kapasiteten">
        <p>Planlagte timer på oppdragene deles på tilgjengelig arbeidstid. Arbeidstiden er {STANDARD_TIMER.toLocaleString('nb-NO')} timer per uke når annet ikke er registrert, og reduseres for helligdager og registrert fravær. Oppdrag på pause og avsluttede oppdrag er ikke med.</p>
        <p>Høy belastning er fra 80 prosent, overbooket er over 100 prosent. Rådgivere uten registrerte timer de neste fire ukene er ikke med, og regnes ikke som ledige. Tallene viser planlagt arbeid og skal ikke brukes til å måle prestasjoner. Oppdrag i fagområder du ikke er logget inn på, vises uten navn.</p>
      </Metode>
    </>
  );
}

function Radgivere() {
  const { d } = useIntern();
  const [ny, setNy] = useState(false);
  const [kompetanse, setKompetanse] = useState(''), [sektor, setSektor] = useState('');
  const vist = d.radgivere.filter((r) => (!kompetanse || r.kompetanse?.includes(kompetanse)) && (!sektor || [...r.team, ...(r.sektorer || [])].some((x) => x === sektor)));
  return (
    <>
      <div className="wi-hode"><h1>Rådgivere</h1><button className="knapp" onClick={() => setNy(true)}>Legg til rådgiver</button></div>
      <div className="wi-filtre">
        <label className="wi-filter"><span>Fagområde</span><select value={sektor} onChange={(e) => setSektor(e.target.value)}><option value="">Alle</option>{INTERN_SEKTORER.map((s) => <option key={s.id} value={s.id}>{s.navn}</option>)}</select></label>
        <label className="wi-filter"><span>Kompetanse</span><select value={kompetanse} onChange={(e) => setKompetanse(e.target.value)}><option value="">Alle</option>{d.tjenester.map((t) => <option key={t.id} value={t.id}>{t.navn}</option>)}</select></label>
      </div>
      {!vist.length && <Tomt>Ingen rådgivere er registrert med dette.</Tomt>}
      <div className="wi-radgivere">{vist.map((r) => { const k = d.kapasitet.find((x) => x.r === r.id)!; const s = [...new Set([...r.team, ...(r.sektorer || [])])]; return (
        <a key={r.id} className="wi-radgiver" href={til('kapasitet', 'radgivere', r.id)}>
          <Person t={r.id} str={112} navn={false} />
          <span className="wi-radgiver-navn"><b>{r.fullt}</b>{r.tittel && <span className="dempet">{r.tittel}</span>}</span>
          {s.length > 0 && <span className="wi-merker">{s.map((x) => <SektorMerke key={x} s={x} />)}</span>}
          {!!r.kompetanse?.length && <span className="liten-tekst dempet">{r.kompetanse.map((t) => d.tjenester.find((y) => y.id === t)?.navn).filter(Boolean).slice(0, 4).join(', ')}</span>}
          <span className="wi-radgiver-kap">{k.registrert ? <><Soyle andel={k.uker[0].andel} etikett="Denne uken" /><span className="dempet liten-tekst">Ledig neste fire uker: {timer(ledig(k.uker))}</span></> : <span className="dempet liten-tekst">Ingen timer registrert</span>}</span>
        </a>); })}</div>
      {ny && <RadgiverPanel lukk={() => setNy(false)} />}
    </>
  );
}

function RadgiverProfil({ id }: { id: string }) {
  const { d } = useIntern();
  const [rediger, setRediger] = useState(false);
  const r = d.radgivere.find((x) => x.id === id);
  if (!r) return <Tomt>Fant ikke rådgiveren. <a href={til('kapasitet', 'radgivere')}>Alle rådgivere</a></Tomt>;
  const k = d.kapasitet.find((x) => x.r === r.id)!;
  const oppdrag = d.prosjekter.filter((p) => p.status !== 'ferdig' && (finnR(d.radgivere, p.ansvarlig)?.id === r.id || p.team.some((t) => t.r === r.id)));
  const leveranser = d.prosjekter.filter((p) => p.status !== 'ferdig').flatMap((p) => p.leveranser.filter((l) => !l.ferdig && finnR(d.radgivere, l.ansvarlig || p.ansvarlig)?.id === r.id).map((l) => ({ p, l }))).sort((a, b) => (a.l.dato || '9').localeCompare(b.l.dato || '9'));
  const kunder = d.virksomheter.filter((v) => v.status === 'kunde' && v.ansvarlige.some((a) => finnR(d.radgivere, a)?.id === r.id));
  const salg = d.virksomheter.filter((v) => v.status !== 'kunde' && v.fase && v.fase !== 'ikke-na' && v.ansvarlige.some((a) => finnR(d.radgivere, a)?.id === r.id));
  const sektorer = [...new Set([...r.team, ...(r.sektorer || [])])];
  const ferdige = d.prosjekter.filter((p) => p.status === 'ferdig' && p.team.some((t) => t.r === r.id));
  const fravaer = (r.fravaer || []).filter((f) => f.til >= d.idag);
  return (
    <>
      <p className="wi-tilbake"><a href={til('kapasitet', 'radgivere')}>Alle rådgivere</a></p>
      <div className="wi-hode"><div className="wi-profilhode"><Person t={r.id} str={72} navn={false} /><div><h1>{r.fullt}</h1><p className="wi-merker">{r.tittel && <span>{r.tittel}</span>}{sektorer.map((s) => <SektorMerke key={s} s={s} />)}</p></div></div>
        <span className="seksjon-handlinger">{r.cv && <a className="knapp knapp--sekundar" href={r.cv} target="_blank" rel="noreferrer">Åpne CV</a>}<button className="knapp" onClick={() => setRediger(true)}>Rediger profil</button></span></div>
      <div className="rutenett-2">
        <Seksjon tittel="Kompetanse og erfaring" stil={{ ikon: 'skole', farge: '#5B4B8A' }}>
          {r.kompetanse?.length ? <p className="wi-merker">{r.kompetanse.map((t) => { const x = d.tjenester.find((y) => y.id === t); return x && <a key={t} href={til('tjenester', t)}><Merke tekst={x.navn} farge={x.farge} /></a>; })}</p> : <Tomt>Kompetanse er ikke registrert.</Tomt>}
          {r.erfaring && <p className="wi-fritekst">{r.erfaring}</p>}
          {(r.referanser?.length || ferdige.length) ? <><h3>Referanseprosjekter</h3><ul className="wi-liste">{r.referanser?.map((x) => <li key={x}>{x}</li>)}{ferdige.map((p) => <li key={p.id}><a href={til('prosjekter', 'oppdrag', p.id)}>{p.navn}</a>{p.kundeNavn && <span className="dempet liten-tekst">{p.kundeNavn}</span>}</li>)}</ul></> : null}
        </Seksjon>
        <Seksjon tittel="Planlagt kapasitet" stil={{ ikon: 'graf', farge: '#22709E' }}>
          {k.registrert ? <ul className="wi-trinn">{k.uker.map((u) => <li key={u.uke}><div><span>Uke {ukenr(u.uke)}</span><Soyle andel={u.andel} /></div></li>)}</ul> : <Tomt>Ingen timer er registrert de neste fire ukene.</Tomt>}
          <p className="dempet liten-tekst">Arbeidstid {timer(r.timerUke ?? STANDARD_TIMER)} per uke{r.timerUke == null ? ' (standard)' : ''}.{fravaer.length > 0 && ` Fravær: ${fravaer.map((f) => (f.fra === f.til ? datoKort(f.fra) : `${datoKort(f.fra)}–${datoKort(f.til)}`)).join(', ')}.`}</p>
        </Seksjon>
      </div>
      <div className="rutenett-2">
        <Seksjon tittel="Pågående oppdrag" stil={{ ikon: 'liste', farge: '#1F7A52' }}>
          {oppdrag.length ? <ul className="wi-liste">{oppdrag.map((p) => { const t = p.team.find((x) => x.r === r.id); return <li key={p.id}><a href={til('prosjekter', 'oppdrag', p.id)}><b>{p.navn}</b></a> <Merke tekst={PROSJEKT_STATUS[p.status]} farge={PROSJEKT_FARGE[p.status]} /><span className="dempet liten-tekst">{[p.kundeNavn, t && `${timer(t.timer)} per uke`].filter(Boolean).join(' · ')}</span></li>; })}</ul> : <Tomt>Ingen oppdrag registrert.</Tomt>}
        </Seksjon>
        <Seksjon tittel="Kommende leveranser" stil={{ ikon: 'mal', farge: '#A35714' }}>
          {leveranser.length ? <ul className="wi-liste">{leveranser.map(({ p, l }) => <li key={l.id}><b>{datoKort(l.dato) || 'Uten dato'}</b> {l.tittel}<span className="dempet liten-tekst"><a href={til('prosjekter', 'oppdrag', p.id)}>{p.navn}</a></span></li>)}</ul> : <Tomt>Ingen leveranser registrert.</Tomt>}
        </Seksjon>
      </div>
      <Seksjon tittel="Kunder og salg" stil={{ ikon: 'koffert', farge: '#22709E' }}>
        {kunder.length + salg.length ? <p className="wi-merker">{[...kunder, ...salg].map((v) => <a key={v.id} className="wi-brikke" href={til('kunder', 'profil', v.id)}>{v.navn} <span className="dempet">{v.status ? STATUS_NAVN[v.status] : 'I salgsprosess'}</span></a>)}</p> : <Tomt>Ikke ansvarlig for noen virksomheter i fagområdene du er logget inn på.</Tomt>}
      </Seksjon>
      {rediger && <RadgiverPanel r={r} lukk={() => setRediger(false)} />}
    </>
  );
}

function RadgiverPanel({ r, lukk }: { r?: Radgiver; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const [f, setF] = useState({ navn: r?.egen ? r.fullt : '', tittel: r?.tittel || '', timerUke: r?.timerUke != null ? String(r.timerUke) : '', erfaring: r?.erfaring || '', referanser: (r?.referanser || []).join('\n'), cv: r?.cv || '' });
  const [kompetanse, setK] = useState(r?.kompetanse || []);
  const [sektorer, setS] = useState<InternSektor[]>(r?.sektorer || r?.team || []);
  const [fravaer, setFr] = useState<Fravaer[]>(r?.fravaer || []);
  const veksle = <T,>(l: T[], x: T, paa: boolean) => (paa ? [...l, x] : l.filter((y) => y !== x));
  const send = (skjult = false) => lagre({ type: 'radgiver', radgiver: { id: r?.id, ...f, timerUke: f.timerUke.replace(',', '.'), referanser: f.referanser.split('\n'), kompetanse, sektorer, fravaer, skjult } });
  return (
    <Panel tittel={r ? r.fullt : 'Ny rådgiver'} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); const x = await send(); if (x.ok) { lukk(); if (!r && x.id) ga('kapasitet', 'radgivere', x.id); } }}>
        <div className="wi-skjema">
          {(!r || r.egen) && <Felt etikett="Navn" bred><input required value={f.navn} onChange={(e) => setF({ ...f, navn: e.target.value })} /></Felt>}
          <Felt etikett="Tittel"><input value={f.tittel} onChange={(e) => setF({ ...f, tittel: e.target.value })} /></Felt>
          <Felt etikett="Arbeidstid, timer per uke"><input inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" placeholder={STANDARD_TIMER.toLocaleString('nb-NO')} value={f.timerUke} onChange={(e) => setF({ ...f, timerUke: e.target.value })} /></Felt>
          <Felt etikett="Lenke til CV" bred><input type="url" placeholder="https://" value={f.cv} onChange={(e) => setF({ ...f, cv: e.target.value })} /></Felt>
        </div>
        <fieldset className="wi-valg"><legend>Kompetanse</legend>{d.tjenester.map((t) => <label key={t.id} className="bryter"><input type="checkbox" checked={kompetanse.includes(t.id)} onChange={(e) => setK(veksle(kompetanse, t.id, e.target.checked))} /> {t.navn}</label>)}</fieldset>
        <fieldset className="wi-valg"><legend>Sektorerfaring</legend>{INTERN_SEKTORER.map((s) => <label key={s.id} className="bryter"><input type="checkbox" checked={sektorer.includes(s.id)} onChange={(e) => setS(veksle(sektorer, s.id, e.target.checked))} /> {s.kort}</label>)}</fieldset>
        <Felt etikett="Erfaring" bred><textarea rows={3} value={f.erfaring} onChange={(e) => setF({ ...f, erfaring: e.target.value })} /></Felt>
        <Felt etikett="Referanseprosjekter, ett per linje" bred><textarea rows={3} value={f.referanser} onChange={(e) => setF({ ...f, referanser: e.target.value })} /></Felt>
        <fieldset className="wi-rader"><legend>Ferie og annet fravær (uten årsak)</legend>
          {fravaer.map((x, i) => { const sett = (y: Partial<Fravaer>) => setFr(fravaer.map((z, j) => (j === i ? { ...z, ...y } : z))); return <div key={x.id}><input type="date" aria-label="Fra" required value={x.fra} onChange={(e) => sett({ fra: e.target.value, til: x.til && x.til >= e.target.value ? x.til : e.target.value })} /><input type="date" aria-label="Til og med" required min={x.fra} value={x.til} onChange={(e) => sett({ til: e.target.value })} /><button type="button" className="lenkeknapp" onClick={() => setFr(fravaer.filter((_, j) => j !== i))}>Fjern</button></div>; })}
          <button type="button" className="lenkeknapp" onClick={() => setFr([...fravaer, { id: Math.random().toString(36).slice(2, 10), fra: d.idag, til: d.idag }])}>Legg til periode</button>
        </fieldset>
        <Handling>{r?.egen && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm(`Fjerne ${r.fullt} fra rådgiverlisten?`) && (await send(true)).ok) { lukk(); ga('kapasitet', 'radgivere'); } }}>Fjern rådgiver</button>}</Handling>
      </form>
    </Panel>
  );
}
