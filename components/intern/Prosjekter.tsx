'use client';
// Oppdragene: team, neste leveranse og dokumentmapper, koblet til kunde og ansvarlig. Tilbud følges opp i Kunder og salg.
// Adressene og lagringen heter fortsatt «prosjekter».
import { useState } from 'react';
import { Seksjon, Segment } from '../felles';
import { FristListe } from './Oppgaver';
import { VLogo } from './Kunder';
import { LenkeRader } from './Tjenester';
import { ALLE_OMRADER, hoererTil, forsinkede, PROSJEKT_ELDRE, PROSJEKT_FARGE, PROSJEKT_STATUS, PROSJEKT_VALG, sektorInfo, type InternSektor, type Lenke, type Leveranse, type Prosjekt, type ProsjektStatus, type Salgsmulighet, type Virksomhet } from '@/lib/intern/typer';
import { helSetning } from '@/lib/tekst';
import { datoKort, Felt, finnR, FlereFiltre, frister, ga, Handling, kr, Merke, Panel, Person, PersonValg, SektorMerke, til, timer, Tomt, useIntern, useMeg } from './felles';

const neste = (p: Prosjekt) => p.leveranser.filter((l) => !l.ferdig).sort((a, b) => (a.dato || '9').localeCompare(b.dato || '9'))[0];

const mappe = (p: { lenker: Lenke[] }) => p.lenker.find((l) => l.type === 'mappe') || p.lenker.find((l) => /mappe/i.test(l.tittel));
const periode = (p: Prosjekt) => (p.start || p.slutt ? `${datoKort(p.start) || 'Uten startdato'} – ${datoKort(p.slutt) || 'uten sluttdato'}` : '');
const INTERNT = 'internt';
const kundeFor = (p: Prosjekt) => p.kundeNavn || INTERNT;

type Vis = 'pagaende' | 'avsluttet' | 'leveranser';
export function Prosjekter({ under, id }: { under: string; id: string }) {
  const { d } = useIntern();
  // Finn team sender med rådgivere, tjenester, timer og start: ny~<kunde>~<mulighet>~<team>~<tjenester>~<timer>~<start>
  const [ny, kundeId, mulighetId, team = '', tjenester = '', timerUke = '', start = ''] = id.split(id.startsWith('ny~') ? '~' : ':');
  const p = d.prosjekter.find((x) => x.id === id);
  if (under === 'oppdrag' && id && ny !== 'ny') return p ? <Profil p={p} /> : <Tomt>Fant ikke oppdraget. <a href={til('prosjekter')}>Alle oppdrag</a></Tomt>;
  const vis: Vis = under === 'leveranser' || under === 'avsluttet' ? under : 'pagaende';
  return (
    <>
      <div className="wi-hode"><h1>Oppdrag</h1><button className="knapp" onClick={() => ga('prosjekter', 'oppdrag', 'ny')}>Nytt oppdrag</button></div>
      <Oppdrag vis={vis} />
      {ny === 'ny' && <ProsjektPanel key={id} kunde={d.virksomheter.find((v) => hoererTil(v, kundeId))} mulighet={d.muligheter.find((m) => m.id === mulighetId)} forslag={team ? { team: team.split('+').filter((r) => d.radgivere.some((x) => x.id === r)), tjenester: tjenester.split('+').filter(Boolean), timer: timerUke.replace('.', ','), start } : undefined} lukk={() => ga('prosjekter', 'oppdrag')} />}
    </>
  );
}

function Oppdrag({ vis }: { vis: Vis }) {
  const { d } = useIntern();
  const [sektor, setSektor] = useState<InternSektor | ''>('');
  const [ansvarlig, setAnsvarlig] = useState('');
  const [kunde, setKunde] = useState(''), [q, setQ] = useState('');
  const s = q.trim().toLowerCase(), kunder = [...new Set(d.prosjekter.flatMap((p) => p.kundeNavn || []))].sort((a, b) => a.localeCompare(b, 'nb'));
  const passer = (p: Prosjekt) => (!s || [p.navn, p.kundeNavn, p.beskrivelse].some((x) => x?.toLowerCase().includes(s))) && (!kunde || kundeFor(p) === kunde) && (!sektor || p.sektor === sektor) && (!ansvarlig || finnR(d.radgivere, p.ansvarlig)?.id === ansvarlig || p.team.some((t) => t.r === ansvarlig));
  const liste = d.prosjekter.filter((p) => (p.status === 'ferdig') === (vis === 'avsluttet') && passer(p)).sort((a, b) => (neste(a)?.dato || '9').localeCompare(neste(b)?.dato || '9') || a.navn.localeCompare(b.navn, 'nb'));
  return (
    <>
      <div className="wi-filtre"><Segment<Vis> etikett="Visning" verdi={vis} sett={(v) => ga('prosjekter', v === 'pagaende' ? 'oppdrag' : v)} valg={[{ id: 'pagaende', navn: 'Pågående' }, { id: 'avsluttet', navn: 'Avsluttede' }, { id: 'leveranser', navn: 'Leveranser' }]} />
        <label className="wi-filter"><span>Kunde</span><select value={kunde} onChange={(e) => setKunde(e.target.value)}><option value="">Alle</option><option value={INTERNT}>Interne oppdrag</option>{kunder.map((k) => <option key={k} value={k}>{k}</option>)}</select></label>
        <label className="wi-filter"><span>Rådgiver</span><PersonValg verdi={ansvarlig} sett={setAnsvarlig} tom="Alle" /></label>
        <input className="sokefelt" type="search" placeholder="Søk etter oppdrag" aria-label="Søk etter oppdrag" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {d.sektorer.length > 1 && <FlereFiltre aktive={sektor ? 1 : 0}><Segment<InternSektor | ''> etikett="Fagområde" verdi={sektor} sett={setSektor} valg={[{ id: '', navn: 'Alle' }, ...ALLE_OMRADER.filter((s) => d.sektorer.includes(s.id)).map((s) => ({ id: s.id, navn: s.kort }))]} /></FlereFiltre>}
      {vis === 'pagaende' && <VunnetSalg sektor={sektor} />}
      {vis === 'leveranser' ? <Leveranser ider={new Set(d.prosjekter.filter(passer).map((p) => p.id))} /> : liste.length ? <div className="tabell-rull"><table className="pa-tabell klikkbar wi-tabell">
        <thead><tr><th>Kunde</th><th>Oppdrag</th><th>Ansvarlig</th><th className="k-bred">Team</th><th className="k-bred">Periode</th>{vis !== 'avsluttet' && <th>Neste leveranse</th>}<th className="k-bred">Prosjektmappe</th></tr></thead>
        <tbody>{liste.map((p) => { const n = neste(p), m = mappe(p); return (
          <tr key={p.id} className="klikkbar" onClick={() => ga('prosjekter', 'oppdrag', p.id)}>
            <td className="bryt">{p.kundeNavn || <span className="dempet">Internt</span>}</td>
            <td className="bryt"><a href={til('prosjekter', 'oppdrag', p.id)} onClick={(e) => e.stopPropagation()}><b>{p.navn}</b></a>{!['pagar', 'irute', 'risiko', 'ferdig'].includes(p.status) && <> <Merke tekst={PROSJEKT_STATUS[p.status]} farge={PROSJEKT_FARGE[p.status]} /></>}<Forsinket p={p} />{p.beskrivelse && <span className="dempet liten-tekst wi-linje">{helSetning(p.beskrivelse, 160)}</span>}</td>
            <td><Person t={p.ansvarlig} /></td>
            <td className="k-bred"><span className="wi-merker">{p.team.map((t) => <Person key={t.r} t={t.r} navn={false} />)}</span></td>
            <td className="k-bred">{periode(p)}</td>
            {vis !== 'avsluttet' && <td className="bryt">{n ? <>{n.tittel}<span className={`liten-tekst wi-linje${n.dato && n.dato < d.idag ? ' wi-rod' : ' dempet'}`}>{datoKort(n.dato) || 'Uten dato'}</span></> : <span className="dempet">Ingen</span>}</td>}
            <td className="k-bred" onClick={(e) => e.stopPropagation()}>{m && <a href={m.url} target="_blank" rel="noreferrer">Åpne mappen</a>}</td>
          </tr>); })}</tbody></table></div> : <Tomt>{s || kunde || ansvarlig || sektor ? 'Ingen oppdrag passer med filtrene.' : vis === 'avsluttet' ? 'Ingen avsluttede oppdrag.' : 'Ingen pågående oppdrag er registrert.'}</Tomt>}
    </>
  );
}

/** Salgsmuligheter som er vunnet, men ikke koblet til et oppdrag ennå. */
function VunnetSalg({ sektor }: { sektor: InternSektor | '' }) {
  const { d } = useIntern();
  const liste = d.muligheter.filter((m) => m.status === 'vunnet' && !m.prosjekt && (!sektor || m.sektor === sektor)).map((m) => ({ m, v: d.virksomheter.find((v) => hoererTil(v, m.virksomhet)) }));
  if (!liste.length) return null;
  return (
    <Seksjon tittel="Vunnet salg uten oppdrag">
      <ul className="wi-liste">{liste.map(({ m, v }) => <li key={m.id} className="wi-mellom"><span className="wi-navn">{v && <VLogo v={v} />}<span><b>{m.navn}</b><span className="dempet liten-tekst wi-linje">{[v?.navn || m.virksomhetNavn, m.ansvarlig, kr(m.verdi)].filter(Boolean).join(' · ')}</span></span></span><a href={til('prosjekter', 'oppdrag', `ny:${v?.id || ''}:${m.id}`)} aria-label={`Opprett oppdrag for ${m.navn}`}>Opprett oppdrag</a></li>)}</ul>
    </Seksjon>
  );
}
/** Forsinkelsen vises for seg, ved siden av status. */
function Forsinket({ p }: { p: Prosjekt }) {
  const { d } = useIntern(), n = forsinkede(p, d.idag).length;
  return n ? <> <Merke tekst={n === 1 ? '1 forsinket leveranse' : `${n} forsinkede leveranser`} farge="#B23A2A" /></> : p.status === 'risiko' ? <> <Merke tekst="Merket som forsinket" farge="#B23A2A" /></> : null;
}
function Leveranser({ ider }: { ider: Set<string> }) {
  const { d } = useIntern();
  const l = frister(d, 180).filter((f) => f.type === 'Leveranse' && ider.has(f.href.split('/').pop()!));
  const forsinket = l.filter((f) => f.dato < d.idag), kommende = l.filter((f) => f.dato >= d.idag);
  return (
    <>
      {forsinket.length > 0 && <Seksjon tittel={`Forsinkede leveranser (${forsinket.length})`}><FristListe liste={forsinket} idag={d.idag} /></Seksjon>}
      <Seksjon tittel="Kommende leveranser">{kommende.length ? <FristListe liste={kommende} idag={d.idag} /> : <Tomt>Ingen leveranser med dato det neste halvåret.</Tomt>}</Seksjon>
    </>
  );
}

function Profil({ p }: { p: Prosjekt }) {
  const { d, lagre, lagrer } = useIntern();
  const [rediger, setRediger] = useState(false);
  const v = d.virksomheter.find((x) => hoererTil(x, p.kunde));
  const n = neste(p), m = mappe(p), andre = p.lenker.filter((l) => l !== m), tj = (p.tjenester || []).flatMap((t) => d.tjenester.find((x) => x.id === t)?.navn || []);
  return (
    <>
      <p className="wi-tilbake"><a href={til('prosjekter')}>Alle oppdrag</a></p>
      <div className="wi-hode"><div><h1>{p.navn}</h1><p className="wi-merker"><Merke tekst={PROSJEKT_STATUS[p.status]} farge={PROSJEKT_FARGE[p.status]} /><Forsinket p={p} /><SektorMerke s={p.sektor} />{v ? <a href={til('kunder', 'profil', v.id)}>{v.navn}</a> : <span>{p.kundeNavn || 'Internt oppdrag'}</span>}</p></div><button className="knapp" onClick={() => setRediger(true)}>Rediger</button></div>
      {p.beskrivelse && <p className="wi-ingress">{p.beskrivelse}</p>}
      <div className="stats kompakt wi-fakta">
        <div><span className="eyebrow">Ansvarlig</span><Person t={p.ansvarlig} lenke /></div>
        <div><span className="eyebrow">Periode</span><b>{periode(p) || 'Ikke satt'}</b></div>
        <div><span className="eyebrow">Neste leveranse</span><b>{n ? [n.tittel, datoKort(n.dato)].filter(Boolean).join(', ') : 'Ingen'}</b></div>
        <div><span className="eyebrow">Prosjektmappe</span>{m ? <a href={m.url} target="_blank" rel="noreferrer">Åpne mappen</a> : <span className="dempet">Ikke lagt inn</span>}</div>
      </div>
      <div className="rutenett-2">
        <Seksjon tittel="Leveranser" stil={{ ikon: 'mal', farge: '#1F7A52' }}>{p.leveranser.length ? <ul className="wi-liste">{[...p.leveranser].sort((a, b) => Number(!!a.ferdig) - Number(!!b.ferdig) || (a.dato || '9').localeCompare(b.dato || '9')).map((l) => <li key={l.id} className={l.ferdig ? 'ferdig' : ''}><label className="bryter"><input type="checkbox" disabled={lagrer} checked={!!l.ferdig} onChange={(e) => lagre({ type: 'prosjekt', prosjekt: { ...p, leveranser: p.leveranser.map((x) => (x.id === l.id ? { ...x, ferdig: e.target.checked } : x)) } })} /> <span>{l.tittel}</span></label><span className={`liten-tekst ${!l.ferdig && l.dato && l.dato < d.idag ? 'wi-rod' : 'dempet'}`}>{[datoKort(l.dato) || 'Uten dato', finnR(d.radgivere, l.ansvarlig)?.navn].filter(Boolean).join(' · ')}</span></li>)}</ul> : <Tomt>Ingen leveranser registrert.</Tomt>}</Seksjon>
        <Seksjon tittel="Team" stil={{ ikon: 'folk', farge: '#22709E' }}>{p.team.length ? <ul className="wi-liste">{p.team.map((t) => <li key={t.r}><Person t={t.r} lenke /> {t.timer > 0 && <span className="dempet liten-tekst">{timer(t.timer)} per uke</span>}</li>)}</ul> : <Tomt>Ingen rådgivere er satt opp.</Tomt>}</Seksjon>
      </div>
      {andre.length > 0 && <Seksjon tittel="Andre dokumenter" stil={{ ikon: 'dokument', farge: '#5E5B55' }}><ul className="wi-liste">{andre.map((l) => <li key={l.id}><a href={l.url} target="_blank" rel="noreferrer">{l.tittel}</a></li>)}</ul></Seksjon>}
      {!!tj.length && <p className="dempet liten-tekst">Tjenester: {tj.join(', ')}</p>}
      {rediger && <ProsjektPanel p={p} lukk={() => setRediger(false)} />}
    </>
  );
}

function ProsjektPanel({ p, kunde, mulighet: m, forslag, lukk }: { p?: Prosjekt; kunde?: Virksomhet; mulighet?: Salgsmulighet; forslag?: { team: string[]; tjenester: string[]; timer: string; start: string }; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const meg = finnR(d.radgivere, useMeg());
  const [f, setF] = useState({ navn: p?.navn || m?.navn || '', beskrivelse: p?.beskrivelse || '', mappe: (p && mappe(p)?.url) || '', sektor: (p?.sektor || m?.sektor || kunde?.deler[0].sektor || (d.sektorer.length === 1 ? d.sektorer[0] : '')) as InternSektor | '', kunde: p?.kunde || kunde?.id || '', kundeNavn: p?.kundeNavn || kunde?.navn || '', ansvarlig: p?.ansvarlig ?? (finnR(d.radgivere, m?.ansvarlig || kunde?.ansvarlige[0])?.id || forslag?.team[0] || ''), start: p?.start || (p ? '' : forslag?.start || d.idag), slutt: p?.slutt || '', status: (p?.status || 'pagar') as ProsjektStatus });
  const [team, setTeam] = useState(p ? p.team.map((t) => ({ r: t.r, timer: t.timer ? String(t.timer) : '' })) : (forslag?.team || []).map((r) => ({ r, timer: forslag!.timer })));
  const [tjenester, setTj] = useState(p?.tjenester || forslag?.tjenester || m?.tjenester || []);
  const [lev, setLev] = useState<Leveranse[]>(p?.leveranser || []);
  const [lenker, setL] = useState<Lenke[]>(p ? p.lenker.filter((l) => l !== mappe(p)) : []);
  const valgtKunde = d.virksomheter.find((v) => v.id === f.kunde);
  const nyId = () => Math.random().toString(36).slice(2, 10);
  return (
    <Panel tittel={p ? 'Rediger oppdrag' : 'Nytt oppdrag'} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => {
        e.preventDefault();
        const r = await lagre({ type: 'prosjekt', mulighet: m?.id, prosjekt: { ...f, id: p?.id, team: team.filter((t) => t.r).map((t) => ({ r: t.r, timer: Number(t.timer.replace(',', '.')) || 0 })), tjenester, leveranser: lev, lenker: [...(f.mappe.trim() ? [{ ...(p && mappe(p)) || { id: nyId(), tittel: 'Prosjektmappe' }, type: 'mappe', url: f.mappe.trim() }] : []), ...lenker] } });
        if (r.ok) { lukk(); if (r.id) ga('prosjekter', 'oppdrag', r.id); }
      }}>
        {m && <p className="dempet liten-tekst">Fra vunnet salg: {m.navn}</p>}
        <div className="wi-skjema">
          <Felt etikett="Oppdrag" bred><input required autoFocus value={f.navn} onChange={(e) => setF({ ...f, navn: e.target.value })} /></Felt>
          <Felt etikett="Beskrivelse" bred><textarea rows={3} value={f.beskrivelse} onChange={(e) => setF({ ...f, beskrivelse: e.target.value })} /></Felt>
          <Felt etikett="Kunde" bred><select value={f.kunde} onChange={(e) => { const v = d.virksomheter.find((x) => x.id === e.target.value); setF({ ...f, kunde: v?.id || '', kundeNavn: v?.navn || '', sektor: f.sektor || v?.deler[0].sektor || '', ansvarlig: f.ansvarlig || finnR(d.radgivere, v?.ansvarlige[0])?.id || '' }); }}><option value="">Internt oppdrag eller ikke i registeret</option>{f.kunde && !valgtKunde && <option value={f.kunde}>{f.kundeNavn}</option>}{d.virksomheter.map((v) => <option key={v.id} value={v.id}>{v.navn}</option>)}</select></Felt>
          <Felt etikett="Fagområde"><select required value={f.sektor} onChange={(e) => setF({ ...f, sektor: e.target.value as InternSektor })}><option value="">Velg</option>{d.sektorer.map((s) => <option key={s} value={s}>{sektorInfo(s)!.navn}</option>)}</select></Felt>
          <Felt etikett="Ansvarlig rådgiver"><PersonValg verdi={f.ansvarlig} sett={(x) => setF({ ...f, ansvarlig: x })} /></Felt>
          <Felt etikett="Start"><input type="date" value={f.start} onChange={(e) => setF({ ...f, start: e.target.value })} /></Felt>
          <Felt etikett="Slutt"><input type="date" min={f.start || undefined} value={f.slutt} onChange={(e) => setF({ ...f, slutt: e.target.value })} /></Felt>
          <Felt etikett="Prosjektmappe" bred><input type="url" placeholder="https://" value={f.mappe} onChange={(e) => setF({ ...f, mappe: e.target.value })} /></Felt>
          <Felt etikett="Status"><select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value as ProsjektStatus })}>{[...PROSJEKT_VALG, ...(PROSJEKT_ELDRE[f.status] ? [f.status] : [])].map((i) => <option key={i} value={i}>{PROSJEKT_ELDRE[i] || PROSJEKT_STATUS[i]}</option>)}</select></Felt>
        </div>
        <fieldset className="wi-rader team"><legend>Team, og timer per uke hvis det planlegges</legend>
          {team.map((t, i) => { const s = (y: Partial<typeof t>) => setTeam(team.map((z, j) => (j === i ? { ...z, ...y } : z))); return <div key={i}><PersonValg verdi={t.r} sett={(r) => s({ r })} tom="Velg rådgiver" /><input aria-label="Timer per uke" inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" placeholder="Timer" value={t.timer} onChange={(e) => s({ timer: e.target.value })} /><button type="button" className="lenkeknapp" onClick={() => setTeam(team.filter((_, j) => j !== i))}>Fjern</button></div>; })}
          <button type="button" className="lenkeknapp" onClick={() => setTeam([...team, { r: team.length ? '' : f.ansvarlig || meg?.id || '', timer: '' }])}>Legg til rådgiver</button>
        </fieldset>
        <details className="wi-flere" open={lev.length > 0}><summary>Leveranser og flere detaljer</summary>
        <fieldset className="wi-rader leveranser"><legend>Leveranser</legend>
          {lev.map((l, i) => { const s = (y: Partial<Leveranse>) => setLev(lev.map((z, j) => (j === i ? { ...z, ...y } : z))); return <div key={l.id}><input aria-label="Leveranse" placeholder="Leveranse" required value={l.tittel} onChange={(e) => s({ tittel: e.target.value })} /><input type="date" aria-label="Dato" value={l.dato || ''} onChange={(e) => s({ dato: e.target.value })} /><PersonValg verdi={l.ansvarlig} sett={(a) => s({ ansvarlig: a })} tom="Oppdragsansvarlig" /><button type="button" className="lenkeknapp" onClick={() => setLev(lev.filter((_, j) => j !== i))}>Fjern</button></div>; })}
          <button type="button" className="lenkeknapp" onClick={() => setLev([...lev, { id: nyId(), tittel: '' }])}>Legg til leveranse</button>
        </fieldset>
        <fieldset className="wi-valg"><legend>Tjenester</legend>{d.tjenester.map((t) => <label key={t.id} className="bryter"><input type="checkbox" checked={tjenester.includes(t.id)} onChange={(e) => setTj(e.target.checked ? [...tjenester, t.id] : tjenester.filter((x) => x !== t.id))} /> {t.navn}</label>)}</fieldset>
        <LenkeRader lenker={lenker} sett={setL} tittel="Andre dokumenter" />
        </details>
        <Handling>{p && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm(`Slette oppdraget «${p.navn}»? Velg status Avsluttet hvis det skal beholdes som referanse.`) && (await lagre({ type: 'slettProsjekt', id: p.id })).ok) ga('prosjekter'); }}>Slett oppdraget</button>}</Handling>
      </form>
    </Panel>
  );
}
