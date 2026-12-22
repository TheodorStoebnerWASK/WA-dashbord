'use client';
// Kunder og salg på tvers av dashbordene. Endringer lagres i kunderegisteret til dashbordet virksomheten hører til.
import { useEffect, useMemo, useState } from 'react';
import { Seksjon, Segment } from '../felles';
import { Metode } from '../Metode';
import { Logo } from '../visninger/Logo';
import { OPPGAVE_FARGE, OPPGAVE_NAVN } from '../visninger/ks/felles';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import type { PitchFase, Selskap } from '@/lib/types';
import { plussDager, ukenr } from '@/lib/intern/kapasitet';
import { INTERN_SEKTORER, PROSJEKT_FARGE, PROSJEKT_STATUS, sektorInfo, type InternSektor, type Virksomhet } from '@/lib/intern/typer';
import { datoKort, Felt, finnR, ga, Handling, kr, Merke, moterI, oppgaveFor, Panel, Person, PersonValg, PIPELINE, SektorMerke, StatusMerke, STATUS_NAVN, til, Tomt, useIntern, useMeg } from './felles';

export const VLogo = ({ v, str = 28 }: { v: { navn: string; logo?: string }; str?: number }) => <Logo s={v as unknown as Selskap} str={str} />;
const FASER: PitchFase[] = [...PIPELINE, 'vent', 'ikke-na'];

export function Kunder({ under, id }: { under: string; id: string }) {
  const [ny, setNy] = useState(false);
  if (under === 'profil') return <Profil id={id} />;
  return (
    <>
      <div className="wi-hode"><h1>Kunder og salg</h1><button className="knapp" onClick={() => setNy(true)}>Legg til virksomhet</button></div>
      {under === 'salg' ? <Salgsprosess /> : under === 'oppfolging' ? <Oppfolging /> : under === 'moter' ? <Moter /> : <Register start={id} />}
      {ny && <NyVirksomhet lukk={() => setNy(false)} />}
    </>
  );
}

/** Felles filter: satsingsområde og ansvarlig. */
function useFilter() {
  const { d } = useIntern();
  const [sektor, setSektor] = useState<InternSektor | ''>('');
  const [ansvarlig, setAnsvarlig] = useState('');
  const valg = [{ id: '' as const, navn: 'Alle' }, ...INTERN_SEKTORER.filter((s) => d.sektorer.includes(s.id)).map((s) => ({ id: s.id, navn: s.kort }))];
  const passer = (v: Virksomhet) => (!sektor || v.deler.some((x) => x.sektor === sektor)) && (!ansvarlig || v.deler.some((x) => (!sektor || x.sektor === sektor) && finnR(d.radgivere, x.ansvarlig)?.id === ansvarlig));
  return { passer, ui: <>
    <Segment<InternSektor | ''> etikett="Satsingsområde" verdi={sektor} sett={setSektor} valg={valg} />
    <label className="wi-filter"><span>Ansvarlig</span><PersonValg verdi={ansvarlig} sett={setAnsvarlig} tom="Alle" /></label>
  </> };
}

function Register({ start }: { start: string }) {
  const { d } = useIntern();
  const f = useFilter();
  const [q, setQ] = useState('');
  const [status, setStatus] = useState(start);
  const [antall, setAntall] = useState(100);
  useEffect(() => setStatus(start), [start]);
  const liste = useMemo(() => d.virksomheter.filter((v) => (!q || v.navn.toLowerCase().includes(q.toLowerCase()) || v.orgnr?.includes(q.replace(/\s/g, ''))) && (!status || (status === 'uten' ? !v.status && !v.fase : v.status === status || v.fase === status))), [d.virksomheter, q, status]).filter(f.passer);
  if (!d.sektorer.length) return <Tomt>Logg inn på et av dashbordene for å se kundene der.</Tomt>;
  return (
    <>
      <div className="wi-filtre">
        {f.ui}
        <label className="wi-filter"><span>Status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Alle</option>
            <optgroup label="Kundestatus">{Object.entries(STATUS_NAVN).map(([i, n]) => <option key={i} value={i}>{n}</option>)}<option value="uten">Ikke satt</option></optgroup>
            <optgroup label="Salgsfase">{FASER.map((x) => <option key={x} value={x}>{FASE_NAVN[x]}</option>)}</optgroup>
          </select>
        </label>
        <input className="sokefelt" type="search" placeholder="Søk etter virksomhet" aria-label="Søk etter virksomhet" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <p className="dempet liten-tekst" role="status">{liste.length} {liste.length === 1 ? 'virksomhet' : 'virksomheter'}</p>
      {liste.length ? <div className="tabell-rull"><table className="pa-tabell klikkbar wi-tabell">
        <thead><tr><th>Virksomhet</th><th className="k-omrade">Område</th><th>Ansvarlig</th><th>Status</th><th className="k-bred">Siste kontakt</th><th className="k-bred">Neste møte</th><th className="k-bred">Tilbudsverdi</th></tr></thead>
        <tbody>{liste.slice(0, antall).map((v) => (
          <tr key={v.id} className="klikkbar" onClick={() => ga('kunder', 'profil', v.id)}>
            <td><span className="wi-navn"><VLogo v={v} /><a href={til('kunder', 'profil', v.id)} onClick={(e) => e.stopPropagation()}>{v.navn}</a></span></td>
            <td className="k-omrade"><span className="wi-merker">{v.deler.map((x) => <SektorMerke key={x.sektor + x.nokkel} s={x.sektor} />)}</span></td>
            <td>{v.ansvarlige.length ? <span className="wi-merker">{v.ansvarlige.map((a) => <Person key={a} t={a} navn={v.ansvarlige.length === 1} />)}</span> : <span className="dempet">Ingen</span>}</td>
            <td><StatusMerke v={v} /></td>
            <td className="k-bred">{datoKort(v.sistKontakt)}</td><td className="k-bred">{datoKort(v.nesteMote)}</td><td className="k-bred tall">{kr(v.tilbudsverdi)}</td>
          </tr>))}</tbody>
      </table></div> : <Tomt>Ingen virksomheter passer med filtrene.</Tomt>}
      {liste.length > antall && <button className="lenkeknapp" onClick={() => setAntall(antall + 200)}>Vis flere</button>}
      <Metode tittel="Om registeret">
        <p>Listen er kunderegistrene i dashbordene slått sammen på organisasjonsnummer. Står en virksomhet i flere dashbord, vises den én gang med alle områdene. Uten organisasjonsnummer brukes navnet, og bare når det er entydig.</p>
        <p>Status viser den som er kommet lengst når dashbordene har ulik status. Profilen viser hva som står i hvert av dem.</p>
      </Metode>
    </>
  );
}

function Salgsprosess() {
  const { d } = useIntern();
  const f = useFilter();
  const liste = d.virksomheter.filter((v) => v.fase && PIPELINE.includes(v.fase)).filter(f.passer);
  return (
    <>
      <div className="wi-filtre">{f.ui}</div>
      <div className="wi-tavle">
        {PIPELINE.map((fase) => { const l = liste.filter((v) => v.fase === fase); const sum = l.reduce((a, v) => a + (v.tilbudsverdi || 0), 0); return (
          <section key={fase} style={{ borderTopColor: FASE_FARGE[fase] }}>
            <h2>{FASE_NAVN[fase]} <span className="dempet">{l.length}</span></h2>
            {sum > 0 && <p className="dempet liten-tekst">{kr(sum)}</p>}
            {l.map((v) => <a key={v.id} className="wi-kort" href={til('kunder', 'profil', v.id)}>
              <span className="wi-navn"><VLogo v={v} str={24} /><b>{v.navn}</b></span>
              {v.nesteSteg && <span className="liten-tekst">{v.nesteSteg}</span>}
              <span className="wi-kort-bunn">{v.ansvarlige[0] ? <Person t={v.ansvarlige[0]} str={20} /> : <span className="dempet">Ingen ansvarlig</span>}<span className="dempet">{fase === 'mote' ? datoKort(v.nesteMote) : v.tilbudsverdi != null ? kr(v.tilbudsverdi) : datoKort(v.nesteDato)}</span></span>
            </a>)}
            {!l.length && <p className="dempet liten-tekst">Ingen</p>}
          </section>); })}
      </div>
    </>
  );
}

function Oppfolging() {
  const { d } = useIntern();
  const f = useFilter();
  const liste = d.virksomheter.filter(f.passer).map((v) => ({ v, o: oppgaveFor(v, d.idag) })).filter((x) => x.o).sort((a, b) => a.o!.prio - b.o!.prio || a.v.navn.localeCompare(b.v.navn, 'nb'));
  return (
    <>
      <div className="wi-filtre">{f.ui}</div>
      {liste.length ? <ul className="wi-frister">{liste.map(({ v, o }) => (
        <li key={v.id}><a href={til('kunder', 'profil', v.id)}><VLogo v={v} str={32} />
          <span className="wi-frist-tekst"><span className="wi-type" style={{ color: OPPGAVE_FARGE[o!.type] }}>{OPPGAVE_NAVN[o!.type]}</span><b>{v.navn}</b><span className="dempet liten-tekst">{o!.tekst}</span></span>
          <span className="wi-frist-hvem">{v.ansvarlige[0] && <Person t={v.ansvarlige[0]} />}</span><span className="wi-frist-dato"><span className="wi-merker">{v.deler.map((x) => <SektorMerke key={x.sektor + x.nokkel} s={x.sektor} />)}</span></span>
        </a></li>))}</ul> : <Tomt>Ingen virksomheter trenger oppfølging nå.</Tomt>}
      <Metode tittel="Slik velges virksomhetene">Møter uten registrert neste steg, passerte oppfølgingsdatoer, tilbud uten kontakt på 14 dager, virksomheter som skal kontaktes, kunder uten kontakt på 90 dager og virksomheter uten ansvarlig.</Metode>
    </>
  );
}

function Moter() {
  const { d } = useIntern();
  const f = useFilter();
  const [naar, setNaar] = useState<'uke' | 'kommende' | 'avholdt'>('kommende');
  const [fra, tilD] = naar === 'uke' ? [d.uker[0], plussDager(d.uker[0], 6)] : naar === 'kommende' ? [d.idag, '9999-12-31'] : [plussDager(d.idag, -60), plussDager(d.idag, -1)];
  const l = moterI(d, fra, tilD).filter((x) => f.passer(x.v));
  const liste = naar === 'avholdt' ? l.reverse() : l;
  return (
    <>
      <div className="wi-filtre"><Segment etikett="Periode" verdi={naar} sett={setNaar} valg={[{ id: 'uke', navn: `Uke ${ukenr(d.idag)}` }, { id: 'kommende', navn: 'Kommende' }, { id: 'avholdt', navn: 'Siste 60 dager' }]} />{f.ui}</div>
      {liste.length ? <ul className="wi-frister">{liste.map(({ v, m }, i) => (
        <li key={i}><a href={til('kunder', 'profil', v.id)}><VLogo v={v} str={32} />
          <span className="wi-frist-tekst"><b>{v.navn}</b><span className="dempet liten-tekst">{[m.tema, m.deltakere && `Fra WA: ${m.deltakere}`, m.sted].filter(Boolean).join(' · ')}</span></span>
          <span className="wi-frist-hvem">{(m.ansvarlig || v.ansvarlige[0]) && <Person t={m.ansvarlig || v.ansvarlige[0]} />}</span>
          <span className="wi-frist-dato"><b>{datoKort(m.dato)}</b><span className="dempet liten-tekst">{m.tid}</span></span>
        </a></li>))}</ul> : <Tomt>Ingen møter i perioden.</Tomt>}
    </>
  );
}

// ---------- Ny virksomhet ----------
type Treff = { orgnr?: string; navn: string; logo?: string; nokler: Partial<Record<InternSektor, string>> };
function NyVirksomhet({ lukk }: { lukk: () => void }) {
  const { d, lagre } = useIntern();
  const meg = useMeg();
  const [q, setQ] = useState('');
  const [treff, setTreff] = useState<Treff[] | null>(null);
  const [valgt, setValgt] = useState<Treff | null>(null);
  const [sektorer, setSektorer] = useState<InternSektor[]>([]);
  const [felt, setFelt] = useState({ status: 'prospekt', fase: '', ansvarlig: '', nesteSteg: '', nesteDato: '' });
  useEffect(() => { const m = finnR(d.radgivere, meg); if (m) setFelt((f) => (f.ansvarlig ? f : { ...f, ansvarlig: m.navn })); }, [meg, d.radgivere]);
  useEffect(() => {
    if (q.trim().length < 2) { setTreff(null); return; }
    const t = setTimeout(() => fetch(`/api/intern?sok=${encodeURIComponent(q.trim())}`).then((r) => r.json()).then((x) => setTreff(x.treff || [])).catch(() => setTreff([])), 300);
    return () => clearTimeout(t);
  }, [q]);
  const velg = (t: Treff) => { setValgt(t); const n = (Object.keys(t.nokler) as InternSektor[]).filter((s) => s !== 'pa'); setSektorer(n.length ? n : d.sektorer.length === 1 ? d.sektorer : t.nokler.pa ? ['pa'] : []); };
  const finnes = valgt && d.virksomheter.find((v) => (valgt.orgnr ? v.orgnr === valgt.orgnr : v.navn.toLowerCase() === valgt.navn.toLowerCase()));
  return (
    <Panel tittel="Legg til virksomhet" lukk={lukk}>
      {!valgt ? <>
        <Felt etikett="Navn eller org.nr."><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} /></Felt>
        {treff && <ul className="reg-treff">
          {treff.map((t) => <li key={(t.orgnr || '') + t.navn}><button type="button" onClick={() => velg(t)}><span className="wi-navn"><VLogo v={t} str={24} />{t.navn}</span><span className="wi-merker">{(Object.keys(t.nokler) as InternSektor[]).map((s) => <SektorMerke key={s} s={s} />)}</span></button></li>)}
          <li><button type="button" onClick={() => velg({ navn: q.trim(), nokler: {} })}><span>Opprett «{q.trim()}» uten org.nr.</span></button></li>
        </ul>}
      </> : finnes ? <p className="merknad">{valgt.navn} er allerede registrert. <a href={til('kunder', 'profil', finnes.id)} onClick={lukk}>Åpne profilen</a>. <button className="lenkeknapp" onClick={() => setValgt(null)}>Velg en annen</button></p> : (
        <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); const r = await lagre({ type: 'nySelskap', orgnr: valgt.orgnr, navn: valgt.navn, sektorer, felt }); if (r.ok) { lukk(); if (r.id) ga('kunder', 'profil', r.id); } }}>
          <div className="reg-valgt"><span className="wi-navn"><VLogo v={valgt} str={24} /><b>{valgt.navn}</b> <span className="dempet liten-tekst">{valgt.orgnr}</span></span><button type="button" className="lenkeknapp" onClick={() => setValgt(null)}>Bytt</button></div>
          <fieldset className="wi-valg"><legend>Satsingsområde</legend>{INTERN_SEKTORER.filter((s) => d.sektorer.includes(s.id)).map((s) => <label key={s.id} className="bryter"><input type="checkbox" checked={sektorer.includes(s.id)} onChange={(e) => setSektorer(e.target.checked ? [...sektorer, s.id] : sektorer.filter((x) => x !== s.id))} /> {s.navn}</label>)}</fieldset>
          <SalgFelt felt={felt} sett={(x) => setFelt({ ...felt, ...x })} />
          <Handling tekst="Legg til" sperret={!sektorer.length} />
        </form>)}
    </Panel>
  );
}
type SF = { status: string; fase: string; ansvarlig: string; nesteSteg: string; nesteDato: string };
const SalgFelt = ({ felt, sett }: { felt: SF; sett: (x: Partial<SF>) => void }) => (
  <div className="wi-skjema">
    <Felt etikett="Kundestatus"><select value={felt.status} onChange={(e) => sett({ status: e.target.value })}><option value="">Ikke satt</option>{Object.entries(STATUS_NAVN).map(([i, n]) => <option key={i} value={i}>{n}</option>)}</select></Felt>
    <Felt etikett="Salgsfase"><select value={felt.fase} onChange={(e) => sett({ fase: e.target.value })}><option value="">Ikke satt</option>{[...FASER, ...(felt.fase === 'vunnet' ? ['vunnet' as PitchFase] : [])].map((x) => <option key={x} value={x}>{FASE_NAVN[x]}</option>)}</select></Felt>
    <Felt etikett="Ansvarlig rådgiver"><PersonValg som="navn" verdi={felt.ansvarlig} sett={(v) => sett({ ansvarlig: v })} /></Felt>
    <Felt etikett="Følges opp"><input type="date" value={felt.nesteDato} onChange={(e) => sett({ nesteDato: e.target.value })} /></Felt>
    <Felt etikett="Neste steg" bred><input value={felt.nesteSteg} onChange={(e) => sett({ nesteSteg: e.target.value })} /></Felt>
  </div>
);

// ---------- Profil ----------
const lenkeI = (s: InternSektor, nokkel: string, orgnr?: string) => (s === 'pa' ? `/pa#kunder/pprofil/${orgnr || nokkel}` : `${sektorInfo(s)!.sti}#kunder/profil/${encodeURIComponent(nokkel)}`);

function Profil({ id }: { id: string }) {
  const { d } = useIntern();
  const [rediger, setRediger] = useState<'' | 'salg' | 'mote' | 'kontakt' | 'omrade' | 'tilbud'>('');
  const v = d.virksomheter.find((x) => x.id === id);
  if (!v) return <Tomt>Fant ikke virksomheten i dashbordene du er logget inn på. <a href={til('kunder')}>Til alle virksomheter</a></Tomt>;
  const prosjekter = d.prosjekter.filter((p) => p.kunde === v.id);
  const o = oppgaveFor(v, d.idag);
  const kommende = v.moter.filter((m) => m.dato >= d.idag).reverse(), tidligere = v.moter.filter((m) => m.dato < d.idag);
  const manglerOmrade = d.sektorer.filter((s) => !v.deler.some((x) => x.sektor === s));
  const lukk = () => setRediger('');
  return (
    <>
      <p className="wi-tilbake"><a href={til('kunder')}>Alle virksomheter</a></p>
      <div className="wi-hode"><div className="wi-profilhode"><VLogo v={v} str={56} /><div><h1>{v.navn}</h1><p className="wi-merker"><StatusMerke v={v} />{v.deler.map((x) => <SektorMerke key={x.sektor + x.nokkel} s={x.sektor} />)}{v.orgnr && <span className="dempet liten-tekst">Org.nr. {v.orgnr}</span>}</p></div></div>
        <div className="seksjon-handlinger"><button className="knapp" onClick={() => setRediger('salg')}>Oppdater salg</button><button className="knapp knapp--sekundar" onClick={() => setRediger('mote')}>Nytt møte</button></div></div>
      {o && <p className="merknad">{o.tekst}</p>}
      <div className="stats kompakt wi-fakta">
        <div><span className="eyebrow">Ansvarlig</span>{v.ansvarlige.length ? <span className="wi-merker">{v.ansvarlige.map((a) => <Person key={a} t={a} lenke />)}</span> : <b>Ingen</b>}</div>
        <div><span className="eyebrow">Siste kontakt</span><b>{datoKort(v.sistKontakt) || 'Ikke registrert'}</b></div>
        <div><span className="eyebrow">Neste møte</span><b>{datoKort(v.nesteMote) || 'Ikke avtalt'}</b></div>
        <div><span className="eyebrow">Tilbud</span><b>{v.tilbudsverdi != null ? kr(v.tilbudsverdi) : 'Ikke registrert'}</b>{v.tilbudsfrist && <span className="dempet liten-tekst">Frist {datoKort(v.tilbudsfrist)}</span>}<button className="lenkeknapp" onClick={() => setRediger('tilbud')}>Rediger</button></div>
      </div>
      <Seksjon tittel="Salgsprosess" stil={{ ikon: 'vekst', farge: '#1F7A52' }} hoyre={manglerOmrade.length > 0 && <button className="lenkeknapp" onClick={() => setRediger('omrade')}>Legg til satsingsområde</button>}>
        <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Dashbord</th><th>Status</th><th>Ansvarlig</th><th>Neste steg</th><th>Følges opp</th><th></th></tr></thead><tbody>
          {v.deler.map((x) => <tr key={x.sektor + x.nokkel}><td>{sektorInfo(x.sektor)!.navn}</td><td><StatusMerke v={x} /></td><td><Person t={x.ansvarlig} /></td><td className="bryt">{x.nesteSteg}</td><td>{datoKort(x.nesteDato)}</td><td><a href={lenkeI(x.sektor, x.nokkel, v.orgnr)}>Åpne profil{x.notater ? ` (${x.notater} ${x.notater === 1 ? 'notat' : 'notater'})` : ''}</a></td></tr>)}
        </tbody></table></div>
      </Seksjon>
      <TjenesteValg v={v} />
      <div className="rutenett-2">
        <Seksjon tittel="Møter" stil={{ ikon: 'kalender', farge: '#A35714' }}>
          {v.moter.length ? <ul className="wi-liste">{[...kommende, ...tidligere.slice(0, 6)].map((m) => <li key={m.sektor + m.id}><b>{datoKort(m.dato)}{m.tid ? ` kl. ${m.tid}` : ''}</b> {m.tema}<span className="dempet liten-tekst">{[m.deltakere && `Fra WA: ${m.deltakere}`, m.eksterne && `Fra kunden: ${m.eksterne}`, m.nesteSteg && `Neste steg: ${m.nesteSteg}`].filter(Boolean).join(' · ')}</span></li>)}</ul> : <Tomt>Ingen møter registrert.</Tomt>}
        </Seksjon>
        <Seksjon tittel="Kontaktpersoner" stil={{ ikon: 'person', farge: '#22709E' }} hoyre={<button className="lenkeknapp" onClick={() => setRediger('kontakt')}>Legg til</button>}>
          {v.kontakter.length ? <ul className="wi-liste">{v.kontakter.map((k) => <li key={k.sektor + k.id}><b>{k.navn}</b> {k.rolle}<span className="dempet liten-tekst">{k.epost && <a href={`mailto:${k.epost}`}>{k.epost}</a>}{k.epost && k.mobil && ' · '}{k.mobil && <a href={`tel:${k.mobil.replace(/\s/g, '')}`}>{k.mobil}</a>}</span></li>)}</ul> : <Tomt>Ingen kontaktpersoner registrert.</Tomt>}
        </Seksjon>
      </div>
      <Seksjon tittel="Prosjekter" stil={{ ikon: 'liste', farge: '#2F6F99' }} hoyre={<a href={til('prosjekter', 'oppdrag', `ny:${v.id}`)}>Nytt prosjekt</a>}>
        {prosjekter.length ? <ul className="wi-liste">{prosjekter.map((p) => <li key={p.id}><a href={til('prosjekter', 'oppdrag', p.id)}><b>{p.navn}</b></a> <Merke tekst={PROSJEKT_STATUS[p.status]} farge={PROSJEKT_FARGE[p.status]} /></li>)}</ul> : <Tomt>Ingen prosjekter registrert.</Tomt>}
      </Seksjon>
      <Signaler v={v} />
      {rediger === 'salg' && <SalgPanel v={v} lukk={lukk} />}
      {rediger === 'mote' && <MotePanel v={v} lukk={lukk} />}
      {rediger === 'kontakt' && <KontaktPanel v={v} lukk={lukk} />}
      {rediger === 'tilbud' && <TilbudPanel v={v} lukk={lukk} />}
      {rediger === 'omrade' && <OmradePanel v={v} mulige={manglerOmrade} lukk={lukk} />}
    </>
  );
}

function SalgPanel({ v, lukk }: { v: Virksomhet; lukk: () => void }) {
  const { lagre } = useIntern();
  const [gjelder, setGjelder] = useState<string>(v.deler.length === 1 ? v.deler[0].sektor : 'alle');
  const fra = (g: string): SF => { const l = v.deler.filter((x) => g === 'alle' || x.sektor === g); const lik = (n: 'status' | 'fase' | 'ansvarlig' | 'nesteSteg' | 'nesteDato') => (l.every((x) => x[n] === l[0][n]) ? l[0][n] || '' : ''); return { status: lik('status'), fase: lik('fase'), ansvarlig: lik('ansvarlig'), nesteSteg: lik('nesteSteg'), nesteDato: lik('nesteDato') }; };
  const [start, setStart] = useState(() => fra(gjelder));
  const [felt, setFelt] = useState(start);
  const bytt = (g: string) => { const n = fra(g); setGjelder(g); setStart(n); setFelt(n); };
  const endret = Object.fromEntries((Object.keys(felt) as (keyof SF)[]).filter((n) => felt[n] !== start[n]).map((n) => [n, felt[n]]));
  const ulikt = gjelder === 'alle' && v.deler.some((x) => x.status !== v.deler[0].status || x.fase !== v.deler[0].fase || x.ansvarlig !== v.deler[0].ansvarlig);
  return (
    <Panel tittel={`Oppdater ${v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'kunde', id: v.id, sektorer: gjelder === 'alle' ? undefined : [gjelder], felt: endret })).ok) lukk(); }}>
        {v.deler.length > 1 && <div><Segment etikett="Gjelder" verdi={gjelder} sett={bytt} valg={[{ id: 'alle', navn: 'Alle områdene' }, ...v.deler.map((x) => ({ id: x.sektor as string, navn: sektorInfo(x.sektor)!.kort }))]} />{ulikt && <p className="dempet liten-tekst">Dashbordene har ulike verdier. Bare feltene du endrer, lagres.</p>}</div>}
        <SalgFelt felt={felt} sett={(x) => setFelt({ ...felt, ...x })} />
        <Handling sperret={!Object.keys(endret).length} />
      </form>
    </Panel>
  );
}
const HvorLagres = ({ v, verdi, sett }: { v: Virksomhet; verdi: string; sett: (s: string) => void }) => (v.deler.length > 1 ? <Felt etikett="Registreres i"><select value={verdi} onChange={(e) => sett(e.target.value)}>{v.deler.map((x) => <option key={x.sektor} value={x.sektor}>{sektorInfo(x.sektor)!.navn}</option>)}</select></Felt> : null);

function MotePanel({ v, lukk }: { v: Virksomhet; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const meg = finnR(d.radgivere, useMeg());
  const [s, setS] = useState<string>(v.deler[0].sektor);
  const [m, setM] = useState({ dato: d.idag, tid: '', tema: '', sted: '', eksterne: '', nesteSteg: '' });
  const [ansvarlig, setAnsvarlig] = useState(finnR(d.radgivere, v.ansvarlige[0])?.navn || meg?.navn || '');
  const [med, setMed] = useState<string[]>([]);
  return (
    <Panel tittel={`Møte med ${v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'kunde', id: v.id, sektorer: [s], mote: { ...m, tema: m.tema || 'Møte', ansvarlig, deltakere: [...new Set([ansvarlig, ...med].filter(Boolean))].join(', ') } })).ok) lukk(); }}>
        <div className="wi-skjema">
          <Felt etikett="Dato"><input type="date" required value={m.dato} onChange={(e) => setM({ ...m, dato: e.target.value })} /></Felt>
          <Felt etikett="Klokkeslett"><input type="time" value={m.tid} onChange={(e) => setM({ ...m, tid: e.target.value })} /></Felt>
          <Felt etikett="Tema" bred><input value={m.tema} onChange={(e) => setM({ ...m, tema: e.target.value })} /></Felt>
          <Felt etikett="Ansvarlig"><PersonValg som="navn" verdi={ansvarlig} sett={setAnsvarlig} /></Felt>
          <Felt etikett="Sted"><input value={m.sted} onChange={(e) => setM({ ...m, sted: e.target.value })} /></Felt>
          <Felt etikett="Deltakere fra kunden" bred><input value={m.eksterne} onChange={(e) => setM({ ...m, eksterne: e.target.value })} /></Felt>
          <Felt etikett="Neste steg" bred><input value={m.nesteSteg} onChange={(e) => setM({ ...m, nesteSteg: e.target.value })} /></Felt>
          <HvorLagres v={v} verdi={s} sett={setS} />
        </div>
        <fieldset className="wi-valg"><legend>Andre deltakere fra WA</legend>{d.radgivere.filter((r) => r.navn !== ansvarlig).map((r) => <label key={r.id} className="bryter"><input type="checkbox" checked={med.includes(r.navn)} onChange={(e) => setMed(e.target.checked ? [...med, r.navn] : med.filter((x) => x !== r.navn))} /> {r.navn}</label>)}</fieldset>
        <Handling tekst="Registrer møtet" />
        <p className="dempet liten-tekst">Det sendes ingen kalenderinvitasjon.</p>
      </form>
    </Panel>
  );
}
function KontaktPanel({ v, lukk }: { v: Virksomhet; lukk: () => void }) {
  const { lagre } = useIntern();
  const [s, setS] = useState<string>(v.deler[0].sektor);
  const [k, setK] = useState({ navn: '', rolle: '', epost: '', mobil: '' });
  return (
    <Panel tittel="Ny kontaktperson" lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'kunde', id: v.id, sektorer: [s], kontaktperson: k })).ok) lukk(); }}>
        <div className="wi-skjema">
          <Felt etikett="Navn"><input required value={k.navn} onChange={(e) => setK({ ...k, navn: e.target.value })} /></Felt>
          <Felt etikett="Rolle"><input value={k.rolle} onChange={(e) => setK({ ...k, rolle: e.target.value })} /></Felt>
          <Felt etikett="E-post"><input type="email" value={k.epost} onChange={(e) => setK({ ...k, epost: e.target.value })} /></Felt>
          <Felt etikett="Telefon"><input type="tel" value={k.mobil} onChange={(e) => setK({ ...k, mobil: e.target.value })} /></Felt>
          <HvorLagres v={v} verdi={s} sett={setS} />
        </div><Handling />
      </form>
    </Panel>
  );
}
export function TilbudPanel({ v, lukk }: { v: Virksomhet; lukk: () => void }) {
  const { lagre } = useIntern();
  const [verdi, setVerdi] = useState(v.tilbudsverdi != null ? String(v.tilbudsverdi) : '');
  const [frist, setFrist] = useState(v.tilbudsfrist || '');
  return (
    <Panel tittel={`Tilbud til ${v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'tillegg', id: v.id, tilbudsverdi: verdi.replace(/\s/g, ''), tilbudsfrist: frist })).ok) lukk(); }}>
        <div className="wi-skjema"><Felt etikett="Verdi i kroner, uten mva."><input inputMode="numeric" pattern="[0-9 \u00a0]*" value={verdi} onChange={(e) => setVerdi(e.target.value)} /></Felt><Felt etikett="Tilbudsfrist"><input type="date" value={frist} onChange={(e) => setFrist(e.target.value)} /></Felt></div>
        <Handling />
      </form>
    </Panel>
  );
}
function OmradePanel({ v, mulige, lukk }: { v: Virksomhet; mulige: InternSektor[]; lukk: () => void }) {
  const { lagre } = useIntern();
  const [valgt, setValgt] = useState<InternSektor[]>([]);
  return (
    <Panel tittel={`Vis ${v.navn} i flere dashbord`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'nySelskap', orgnr: v.orgnr, navn: v.navn, sektorer: valgt, felt: { status: v.status, fase: v.fase, ansvarlig: v.ansvarlige[0], nesteSteg: v.nesteSteg, nesteDato: v.nesteDato } })).ok) lukk(); }}>
        <fieldset className="wi-valg"><legend>Satsingsområde</legend>{mulige.map((s) => <label key={s} className="bryter"><input type="checkbox" checked={valgt.includes(s)} onChange={(e) => setValgt(e.target.checked ? [...valgt, s] : valgt.filter((x) => x !== s))} /> {sektorInfo(s)!.navn}</label>)}</fieldset>
        <p className="dempet liten-tekst">Virksomheten vises fortsatt én gang i WA Intern. Status og ansvarlig følger med til det nye dashbordet.</p>
        <Handling tekst="Legg til" sperret={!valgt.length} />
      </form>
    </Panel>
  );
}

function TjenesteValg({ v }: { v: Virksomhet }) {
  const { d, lagre, lagrer } = useIntern();
  const sett = (id: string, til: '' | 'kjoper' | 'aktuell') => lagre({ type: 'tillegg', id: v.id, tjenester: til === 'kjoper' ? [...v.tjenester, id] : v.tjenester.filter((x) => x !== id), aktuelle: til === 'aktuell' ? [...v.aktuelle, id] : v.aktuelle.filter((x) => x !== id) });
  return (
    <Seksjon tittel="Tjenester" stil={{ ikon: 'koffert', farge: '#5B4B8A' }}>
      <ul className="wi-tjenestevalg">{d.tjenester.map((t) => { const na = v.tjenester.includes(t.id) ? 'kjoper' : v.aktuelle.includes(t.id) ? 'aktuell' : ''; return (
        <li key={t.id}><a href={til('tjenester', t.id)}>{t.navn}</a><select aria-label={`${t.navn} for ${v.navn}`} className={na} disabled={lagrer} value={na} onChange={(e) => sett(t.id, e.target.value as '')}><option value="">Ikke vurdert</option><option value="kjoper">Kjøper i dag</option><option value="aktuell">Aktuell å tilby</option></select></li>); })}</ul>
    </Seksjon>
  );
}

/** Politiske signaler fra WA Public Affairs. Hentes når profilen åpnes; ingen KI-kjøring. */
function Signaler({ v }: { v: Virksomhet }) {
  const { d } = useIntern();
  const [s, setS] = useState<{ tittel: string; dato?: string; type?: string; dokUrl?: string }[] | null | undefined>(undefined);
  const har = d.sektorer.includes('pa') && !!v.orgnr;
  useEffect(() => {
    if (!har) return;
    let av = false; setS(undefined);
    fetch(`/api/pa/marked?del=profil&orgnr=${v.orgnr}`).then((r) => (r.ok ? r.json() : null)).then((x) => { if (!av) setS(x ? x.signaler || [] : null); }).catch(() => { if (!av) setS(null); });
    return () => { av = true; };
  }, [har, v.orgnr]);
  const andre = v.deler.filter((x) => x.sektor !== 'pa');
  return (
    <Seksjon tittel="Politiske og kommersielle signaler" stil={{ ikon: 'varsel', farge: '#C2410C' }} hoyre={<span className="seksjon-handlinger">{andre.map((x) => <a key={x.sektor + x.nokkel} href={lenkeI(x.sektor, x.nokkel, v.orgnr)}>Signaler i {sektorInfo(x.sektor)!.navn}</a>)}</span>}>
      {!har ? <Tomt>{v.orgnr ? 'Politiske signaler vises når du er logget inn på WA Public Affairs.' : 'Virksomheten mangler org.nr. og kan ikke kobles til politiske signaler.'}</Tomt>
        : s === undefined ? <p className="dempet"><span className="spinner" /> Henter signaler …</p>
        : s === null ? <Tomt>Ingen signaler å vise akkurat nå. Virksomheten står kanskje ikke i markedsregisteret.</Tomt>
        : s.length ? <><ul className="wi-liste">{s.slice(0, 6).map((x, i) => <li key={i}><b>{datoKort(x.dato)}</b> {x.dokUrl ? <a href={x.dokUrl} target="_blank" rel="noreferrer">{x.tittel}</a> : x.tittel}<span className="dempet liten-tekst">{x.type}</span></li>)}</ul>{s.length > 6 && <a href={`/pa#kunder/pprofil/${v.orgnr}`}>Alle {s.length} i WA Public Affairs</a>}</>
        : <Tomt>Ingen politiske signaler er koblet til virksomheten.</Tomt>}
    </Seksjon>
  );
}
