'use client';
// Kunder og salg på tvers av fagområdene. Endringer lagres i kunderegisteret til fagområdet virksomheten hører til.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Seksjon, Segment } from '../felles';
import { Metode } from '../Metode';
import { Logo } from '../visninger/Logo';
import { OPPGAVE_FARGE, OPPGAVE_NAVN } from '../visninger/ks/felles';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import type { KundeKontakt, PitchFase, Selskap } from '@/lib/types';
import type { KundeSak } from '@/lib/intern/politikk';
import { Markedsregister, Muligheter, MulighetListe, MulighetPanel, SakLinje } from './Salg';
import { plussDager, ukenr } from '@/lib/intern/kapasitet';
import { hoererTil, INTERN_SEKTORER, PROSJEKT_FARGE, PROSJEKT_STATUS, sektorInfo, type InternMote, type InternSektor, type InternSvar, type Salgsmulighet, type Virksomhet } from '@/lib/intern/typer';
import { apneTilbud, datoKort, FlereFiltre, Kontakt, Felt, finnR, ga, Handling, kr, Merke, moterI, muligheterFor, nesteFor, oppgaveFor, salgslinjer, type Salgslinje, Panel, Person, PersonValg, PIPELINE, SektorMerke, StatusMerke, STATUS_NAVN, til, Tomt, useIntern, useMeg, lenkeI } from './felles';

export const VLogo = ({ v, str = 28 }: { v: { navn: string; logo?: string }; str?: number }) => <Logo s={v as unknown as Selskap} str={str} />;
export const FASER: PitchFase[] = [...PIPELINE, 'vent', 'ikke-na'];

const TITTEL: Record<string, string> = { pitch: 'Pitchliste', muligheter: 'Salgsmuligheter', salg: 'Salgsoppfølging', moter: 'Møter', marked: 'Markedsregister' };
export function Kunder({ under, id }: { under: string; id: string }) {
  const { d } = useIntern();
  const [ny, setNy] = useState(false);
  if (under === 'profil') return <Profil id={id} />;
  if (!d.sektorer.length) return <Tomt>Logg inn på et av fagområdene for å se kundene der.</Tomt>;
  return (
    <>
      <div className="wi-hode"><h1>{TITTEL[under] || 'Kunder'}</h1><button className="knapp" onClick={() => setNy(true)}>Legg til virksomhet</button></div>
      {under === 'muligheter' ? <Muligheter start={id} /> : under === 'salg' ? <Salgsoppfolging start={id} /> : under === 'moter' ? <Moter start={id} /> : under === 'marked' ? <><p className="wi-tilbake"><a href={til('kunder', 'pitch')}>Pitchliste</a></p><Markedsregister start="" /></>
        : under === 'pitch' ? <Pitchliste key="pitch" start={id} /> : <Kundeliste key="kunder" start={id} />}
      {ny && <NyVirksomhet lukk={() => setNy(false)} />}
    </>
  );
}

/** Felles filtre i Kunder og salg: fagområde og ansvarlig. Visningene legger til status. Sektor ligger under Flere filtre. */
export function useFilter(start = '') {
  const { d } = useIntern();
  const omr = (x: string) => (d.sektorer.includes(x as InternSektor) ? (x as InternSektor) : '');
  const [sektor, setSektor] = useState<InternSektor | ''>(omr(start));
  const [ansvarlig, setAnsvarlig] = useState('');
  const [bransje, setBransje] = useState('');
  useEffect(() => { setSektor(omr(start)); }, [start]); // eslint-disable-line react-hooks/exhaustive-deps
  const bransjer = useMemo(() => [...new Set(d.virksomheter.map((v) => v.bransje).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'nb')), [d.virksomheter]);
  const valg = [{ id: '' as const, navn: 'Alle' }, ...INTERN_SEKTORER.filter((s) => d.sektorer.includes(s.id)).map((s) => ({ id: s.id, navn: s.kort }))];
  const iBransje = (v: Virksomhet) => !bransje || v.bransje === bransje;
  const passer = (v: Virksomhet) => iBransje(v) && (!sektor || v.deler.some((x) => x.sektor === sektor)) && (!ansvarlig || v.deler.some((x) => (!sektor || x.sektor === sektor) && finnR(d.radgivere, x.ansvarlig)?.id === ansvarlig));
  const passerLinje = (l: Salgslinje) => iBransje(l.v) && (!sektor || l.omrader.includes(sektor)) && (!ansvarlig || (l.m ? finnR(d.radgivere, l.ansvarlig)?.id === ansvarlig : l.v.ansvarlige.some((x) => finnR(d.radgivere, x)?.id === ansvarlig)));
  return { sektor, ansvarlig, passer, passerLinje, flere: bransje ? 1 : 0, ui: <>
    <Segment<InternSektor | ''> etikett="Fagområde" verdi={sektor} sett={setSektor} valg={valg} />
    <label className="wi-filter"><span>Ansvarlig</span><PersonValg verdi={ansvarlig} sett={setAnsvarlig} tom="Alle" /></label>
  </>, bransjeUi: bransjer.length > 1 && <label className="wi-filter"><span>Sektor</span><select value={bransje} onChange={(e) => setBransje(e.target.value)}><option value="">Alle</option>{bransjer.map((x) => <option key={x}>{x}</option>)}</select></label> };
}

type Mangel = 'tjenester' | 'ansvarlig' | 'kontakt' | 'neste';
const MANGEL_NAVN: Record<Mangel, string> = { tjenester: 'Tjenester', ansvarlig: 'Ansvarlig rådgiver', kontakt: 'Kontaktperson', neste: 'Neste steg' };
/** Det som ikke er registrert på en aktiv kunde eller et prospekt. Et avtalt møte regnes som neste steg. */
function mangler(d: InternSvar, v: Virksomhet): Mangel[] {
  if (v.status === 'tidligere' || v.fase === 'ikke-na') return [];
  return [v.status === 'kunde' && !v.tjenester.length && 'tjenester', !v.ansvarlige.length && 'ansvarlig', !v.kontakt && 'kontakt', !nesteFor(d, v) && !v.nesteMote && 'neste'].filter((x): x is Mangel => !!x);
}
/** Åpner skjemaet for opplysningen, med det som er registrert fra før. */
function RedigerPanel({ v, hva, lukk }: { v: Virksomhet; hva: Mangel; lukk: () => void }) {
  const { d } = useIntern();
  return hva === 'tjenester' ? <TjenesterPanel v={v} lukk={lukk} /> : hva === 'kontakt' ? <KontaktPanel v={v} lukk={lukk} /> : hva === 'neste' ? <NesteStegPanel v={v} m={nesteFor(d, v)?.m} lukk={lukk} /> : <SalgPanel v={v} lukk={lukk} />;
}
const Tjenestenavn = ({ v }: { v: Virksomhet }) => { const { d } = useIntern(); return <span className="wi-merker">{d.tjenester.filter((t) => v.tjenester.includes(t.id)).map((t) => <span key={t.id} className="wi-tj" style={{ borderColor: t.farge }}>{t.navn}</span>)}</span>; };

/** Søk, filtre og tabell over registrerte virksomheter. Kunder og Pitchliste er to utvalg av samme register. */
function Virksomhetsliste({ start, status, alle, passer, pitch }: { start: string; status: ReactNode; alle: Virksomhet[]; passer: (v: Virksomhet) => boolean; pitch?: boolean }) {
  const { d } = useIntern();
  const f = useFilter(start);
  const [q, setQ] = useState('');
  const [antall, setAntall] = useState(50);
  const [uten, setUten] = useState<Mangel | ''>('');
  const [rediger, setRediger] = useState<{ id: string; hva: Mangel } | null>(null);
  const s = q.trim().toLowerCase();
  const utvalg = alle.filter((v) => passer(v) && f.passer(v) && (!s || v.navn.toLowerCase().includes(s) || v.orgnr?.includes(s.replace(/\s/g, '')) || v.kontakt?.navn.toLowerCase().includes(s))).map((v) => ({ v, m: mangler(d, v) }));
  const liste = uten ? utvalg.filter((x) => x.m.includes(uten)) : utvalg;
  const tall = (Object.keys(MANGEL_NAVN) as Mangel[]).map((id) => ({ id, n: utvalg.filter((x) => x.m.includes(id)).length })).filter((x) => x.n || x.id === uten);
  const valgt = rediger && d.virksomheter.find((v) => v.id === rediger.id);
  const registrer = (v: Virksomhet, hva: Mangel) => <button className="wi-registrer" aria-label={`Registrer ${MANGEL_NAVN[hva].toLowerCase()} for ${v.navn}`} onClick={(e) => { e.stopPropagation(); setRediger({ id: v.id, hva }); }}>Registrer</button>;
  return (
    <>
      <div className="wi-filtre">{f.ui}{status}<input className="sokefelt" type="search" placeholder="Søk etter virksomhet eller kontaktperson" aria-label="Søk etter virksomhet eller kontaktperson" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {f.bransjeUi && <FlereFiltre aktive={f.flere}>{f.bransjeUi}</FlereFiltre>}
      {tall.length > 0 && <div className="wi-mangler" role="group" aria-label="Mangler registrering"><span>Mangler</span>{tall.map((x) => <button key={x.id} aria-pressed={uten === x.id} onClick={() => setUten(uten === x.id ? '' : x.id)}>{MANGEL_NAVN[x.id]} <b>{x.n}</b></button>)}</div>}
      <p className="dempet liten-tekst wi-mellom" role="status"><span>{liste.length} {liste.length === 1 ? 'virksomhet' : 'virksomheter'}</span>{pitch && <a href={til('kunder', 'marked')}>Finn virksomheter i markedsregisteret</a>}</p>
      {liste.length ? <div className="tabell-rull"><table className="pa-tabell klikkbar wi-tabell wi-register">
        <thead><tr><th>Virksomhet</th>{pitch ? <th>Status</th> : <th className="k-bred">Tjenester</th>}<th>Ansvarlig</th><th className="k-bred">Kontaktperson</th><th>Neste steg</th><th className="k-bred">Neste møte</th></tr></thead>
        <tbody>{liste.slice(0, antall).map(({ v, m }) => { const n = nesteFor(d, v); return (
          <tr key={v.id} className="klikkbar" onClick={() => ga('kunder', 'profil', v.id)}>
            <td className="bryt"><span className="wi-navn"><VLogo v={v} /><span><a href={til('kunder', 'profil', v.id)} onClick={(e) => e.stopPropagation()}>{v.navn}</a><span className="wi-merker wi-linje k-omrade">{v.deler.map((x) => <SektorMerke key={x.sektor + x.nokkel} s={x.sektor} />)}</span></span></span></td>
            {pitch ? <td><StatusMerke v={v} /></td> : <td className="k-bred bryt">{v.tjenester.length ? <Tjenestenavn v={v} /> : m.includes('tjenester') && registrer(v, 'tjenester')}</td>}
            <td>{v.ansvarlige.length ? <span className="wi-merker">{v.ansvarlige.map((a) => <Person key={a} t={a} navn={v.ansvarlige.length === 1} />)}</span> : m.includes('ansvarlig') && registrer(v, 'ansvarlig')}</td>
            <td className="k-bred">{v.kontakt ? <Kontakt v={v} /> : m.includes('kontakt') && registrer(v, 'kontakt')}</td>
            <td className="bryt">{n ? <>{n.steg || 'Følges opp'}{n.dato && <span className={`liten-tekst wi-linje ${n.dato < d.idag ? 'wi-rod' : 'dempet'}`}>{datoKort(n.dato)}</span>}</> : m.includes('neste') && registrer(v, 'neste')}</td>
            <td className="k-bred">{datoKort(v.nesteMote)}{!v.nesteMote && v.sistKontakt && <span className="dempet liten-tekst">Sist kontakt {datoKort(v.sistKontakt)}</span>}</td>
          </tr>); })}</tbody>
      </table></div> : <Tomt>Ingen virksomheter passer med filtrene.</Tomt>}
      {liste.length > antall && <button className="knapp knapp--sekundar vis-flere" onClick={() => setAntall(antall + 50)}>Vis flere</button>}
      {rediger && valgt && <RedigerPanel v={valgt} hva={rediger.hva} lukk={() => setRediger(null)} />}
      <Metode tittel="Om registeret">
        <p>Kunder har status «Kunde» eller «Tidligere kunde». Pitchlisten er prospekter og virksomheter i salgsprosess. Markedsregisteret er alle kjente virksomheter i fagområdene, også dem ingen arbeider med.</p>
        <p>Neste steg er det som skal skje først, enten det er registrert på virksomheten eller på en åpen salgsmulighet. Et avtalt møte regnes som neste steg. Tidligere kunder er ikke med blant dem som mangler registreringer.</p>
        <p>Registreringene i fagområdene er slått sammen på organisasjonsnummer. Uten organisasjonsnummer brukes navnet, og bare når det er entydig. Status viser den som er kommet lengst når fagområdene har ulik status.</p>
      </Metode>
    </>
  );
}
const StatusValg = ({ verdi, sett, valg }: { verdi: string; sett: (v: string) => void; valg: [string, string][] }) => <label className="wi-filter"><span>Status</span><select value={verdi} onChange={(e) => sett(e.target.value)}>{valg.map(([i, n]) => <option key={i} value={i}>{n}</option>)}</select></label>;
const erKunde = (v: Virksomhet) => v.status === 'kunde' || v.status === 'tidligere';

function Kundeliste({ start }: { start: string }) {
  const { d } = useIntern();
  const [status, setStatus] = useState('');
  useEffect(() => { setStatus(start === 'tidligere' ? start : 'kunde'); }, [start]);
  const alle = useMemo(() => d.virksomheter.filter(erKunde), [d.virksomheter]);
  return <Virksomhetsliste start={start} alle={alle} passer={(v) => !status || v.status === status} status={<StatusValg verdi={status} sett={setStatus} valg={[['kunde', 'Aktive kunder'], ['tidligere', 'Tidligere kunder'], ['', 'Alle']]} />} />;
}
function Pitchliste({ start }: { start: string }) {
  const { d } = useIntern();
  const [status, setStatus] = useState('');
  useEffect(() => { setStatus((FASER as string[]).includes(start) ? start : ''); }, [start]);
  const alle = useMemo(() => d.virksomheter.filter((v) => !erKunde(v)), [d.virksomheter]);
  return <Virksomhetsliste pitch start={start} alle={alle} passer={(v) => !status || (status === 'uten' ? !v.fase : v.fase === status)} status={<StatusValg verdi={status} sett={setStatus} valg={[['', 'Alle'], ...FASER.map((x) => [x, FASE_NAVN[x]] as [string, string]), ['uten', 'Ingen fase satt']]} />} />;
}

/** Salgsprosess, tilbud og oppfølging samlet. Adressen er «område~status»: en fase, «oppfolging» eller «tilbudsliste». */
function Salgsoppfolging({ start }: { start: string }) {
  const { d } = useIntern();
  const [omrade, tilStatus = ''] = start.split('~');
  const f = useFilter(omrade);
  const [vis, setVis] = useState<'liste' | 'tavle'>('liste');
  const [status, setStatus] = useState(tilStatus);
  const [apen, setApen] = useState<Salgslinje | null>(null);
  const [antall, setAntall] = useState(50);
  useEffect(() => { setStatus(tilStatus); }, [tilStatus]);
  useEffect(() => { try { if (localStorage.getItem('wa-salgsvisning') === 'tavle') setVis('tavle'); } catch { /* ok */ } }, []);
  const bytt = (v: 'liste' | 'tavle') => { setVis(v); try { localStorage.setItem('wa-salgsvisning', v); } catch { /* ok */ } };
  const rader = useMemo(() => {
    const tilbud = new Set(apneTilbud(d).map((l) => l.id)), medOppgave = new Set<string>();
    return salgslinjer(d).map((l) => {
      // Oppgaven gjelder virksomheten og vises på den første linjen
      const o = medOppgave.has(l.v.id) ? null : oppgaveFor(l.v, d.idag); medOppgave.add(l.v.id);
      return { l, o, tilbud: tilbud.has(l.id), forfalt: !!l.nesteDato && l.nesteDato <= d.idag };
    });
  }, [d]);
  const iProsess = (x: (typeof rader)[number]) => !!x.l.m || (!!x.l.fase && PIPELINE.includes(x.l.fase)) || x.tilbud;
  const passer = (x: (typeof rader)[number]) => (status === 'oppfolging' ? !!x.o || x.forfalt : status === 'tilbudsliste' ? x.tilbud : status ? x.l.fase === status && iProsess(x) : iProsess(x) || !!x.o);
  const liste = rader.filter((x) => f.passerLinje(x.l) && passer(x))
    .sort((a, b) => (status === 'tilbudsliste' ? (a.l.frist || '9').localeCompare(b.l.frist || '9') : (a.o?.prio ?? 99) - (b.o?.prio ?? 99) || (a.l.nesteDato || a.l.frist || '9').localeCompare(b.l.nesteDato || b.l.frist || '9')) || a.l.v.navn.localeCompare(b.l.v.navn, 'nb'));
  const sum = liste.reduce((a, x) => a + (x.l.verdi || 0), 0), uten = liste.filter((x) => x.l.verdi == null).length;
  return (
    <>
      <div className="wi-filtre"><Segment etikett="Visning" verdi={vis} sett={bytt} valg={[{ id: 'liste', navn: 'Liste' }, { id: 'tavle', navn: 'Tavle' }]} />{f.ui}
        <StatusValg verdi={status} sett={setStatus} valg={[['', 'Alle'], ['oppfolging', 'Trenger oppfølging'], ['tilbudsliste', 'Åpne tilbud'], ...PIPELINE.map((x) => [x, FASE_NAVN[x]] as [string, string])]} /></div>
      {f.bransjeUi && <FlereFiltre aktive={f.flere}>{f.bransjeUi}</FlereFiltre>}
      {vis === 'tavle' ? <Tavle liste={liste.map((x) => x.l)} faser={PIPELINE.includes(status as PitchFase) ? [status as PitchFase] : PIPELINE} apne={setApen} />
        : !liste.length ? <Tomt>Ingen salgsarbeid passer med filtrene.</Tomt> : <>
          <p className="dempet liten-tekst wi-mellom" role="status"><span>{liste.length} {liste.length === 1 ? 'linje' : 'linjer'}</span>{sum > 0 && <span>Samlet verdi {kr(sum)}{uten ? `, ${uten} uten verdi` : ''}</span>}</p>
          <div className="tabell-rull"><table className="pa-tabell wi-tabell">
            <thead><tr><th>Virksomhet</th><th className="k-omrade">Fagområde</th><th className="k-bred">Kontaktperson</th><th>Ansvarlig</th><th>Fase</th><th className="k-bred">Neste steg</th><th className="k-bred">Dato</th><th className="k-bred">Verdi</th><th></th></tr></thead>
            <tbody>{liste.slice(0, antall).map(({ l, o }) => <tr key={l.id}>
              <td className="bryt"><span className="wi-navn"><VLogo v={l.v} /><span><a href={til('kunder', 'profil', l.v.id)}>{l.v.navn}</a>{l.m && <span className="dempet liten-tekst wi-linje">{l.tittel}</span>}</span></span></td>
              <td className="k-omrade"><span className="wi-merker">{l.omrader.map((s) => <SektorMerke key={s} s={s} />)}</span></td>
              <td className="k-bred"><Kontakt v={l.v} /></td><td><Person t={l.ansvarlig} /></td>
              <td>{l.fase ? <Merke tekst={FASE_NAVN[l.fase]} farge={FASE_FARGE[l.fase]} /> : <StatusMerke v={l.v} />}</td>
              <td className="k-bred bryt">{o && <span className="wi-type wi-linje" style={{ color: OPPGAVE_FARGE[o.type] }}>{OPPGAVE_NAVN[o.type]}</span>}{l.nesteSteg || (o && <span className="dempet">{o.tekst}</span>)}</td>
              <td className="k-bred">{l.nesteDato && <span className={l.nesteDato < d.idag ? 'wi-rod' : undefined}>{datoKort(l.nesteDato)}</span>}{l.frist && <span className="dempet liten-tekst wi-linje">Tilbudsfrist {datoKort(l.frist)}</span>}</td>
              <td className="k-bred tall">{kr(l.verdi)}</td>
              <td><button className="lenkeknapp" aria-label={`Rediger ${l.m ? l.tittel : l.v.navn}`} onClick={() => setApen(l)}>Rediger</button></td></tr>)}</tbody>
          </table></div>
          {liste.length > antall && <button className="knapp knapp--sekundar vis-flere" onClick={() => setAntall(antall + 50)}>Vis flere</button>}
        </>}
      {apen && (apen.m ? <MulighetPanel v={apen.v} m={apen.m} lukk={() => setApen(null)} /> : apen.fase === 'tilbud' || apen.frist || apen.verdi != null ? <TilbudPanel v={apen.v} lukk={() => setApen(null)} /> : <SalgPanel v={apen.v} lukk={() => setApen(null)} />)}
      <Metode>
        <p>En virksomhet med egne salgsmuligheter vises med én linje per mulighet. Andre virksomheter vises med fasen som er satt på virksomheten. Åpne tilbud er linjer i fasen «Tilbud sendt» eller med kommende tilbudsfrist.</p>
        <p>«Trenger oppfølging» er møter uten registrert neste steg, passerte oppfølgingsdatoer, tilbud uten kontakt på 14 dager, virksomheter som skal kontaktes, kunder uten kontakt på 90 dager og virksomheter uten ansvarlig.</p>
      </Metode>
    </>
  );
}
function Tavle({ liste, faser, apne }: { liste: Salgslinje[]; faser: PitchFase[]; apne: (l: Salgslinje) => void }) {
  return (
    <div className="wi-tavle">
      {faser.map((fase) => { const l = liste.filter((x) => x.fase === fase); const sum = l.reduce((a, x) => a + (x.verdi || 0), 0); return (
        <section key={fase} style={{ borderTopColor: FASE_FARGE[fase] }}>
          <h2>{FASE_NAVN[fase]} <span className="dempet">{l.length}</span></h2>
          {sum > 0 && <p className="dempet liten-tekst">{kr(sum)}</p>}
          {l.slice(0, 40).map((x) => <div key={x.id} className="wi-kort">
            <span className="wi-navn"><VLogo v={x.v} str={24} /><span><a href={til('kunder', 'profil', x.v.id)}><b>{x.v.navn}</b></a>{x.m && <span className="liten-tekst wi-linje">{x.tittel}</span>}</span></span>
            {x.v.kontakt && <span className="dempet liten-tekst">{x.v.kontakt.navn}</span>}
            {x.nesteSteg && <span className="liten-tekst">{x.nesteSteg}</span>}
            <span className="wi-kort-bunn">{x.ansvarlig ? <Person t={x.ansvarlig} str={20} /> : <span className="dempet">Ingen ansvarlig</span>}<span className="dempet">{fase === 'mote' ? datoKort(x.v.nesteMote) : x.verdi != null ? kr(x.verdi) : datoKort(x.nesteDato)}</span><button className="lenkeknapp" aria-label={`Rediger ${x.m ? x.tittel : x.v.navn}`} onClick={() => apne(x)}>Rediger</button></span>
          </div>)}
          {l.length > 40 && <a className="liten-tekst" href={til('kunder', 'pitch', fase)}>Alle {l.length}</a>}
          {!l.length && <p className="dempet liten-tekst">Ingen</p>}
        </section>); })}
    </div>
  );
}

function Moter({ start }: { start: string }) {
  const { d } = useIntern();
  const f = useFilter(start);
  const [naar, setNaar] = useState('kommende');
  const [fra, tilD] = naar === 'uke' ? [d.uker[0], plussDager(d.uker[0], 6)] : naar === 'kommende' ? [d.idag, '9999-12-31'] : [plussDager(d.idag, -60), plussDager(d.idag, -1)];
  const l = moterI(d, fra, tilD).filter((x) => f.passer(x.v));
  const liste = naar === 'avholdt' ? l.reverse() : l;
  return (
    <>
      <div className="wi-filtre">{f.ui}<StatusValg verdi={naar} sett={setNaar} valg={[['kommende', 'Kommende'], ['uke', `Uke ${ukenr(d.idag)}`], ['avholdt', 'Siste 60 dager']]} /></div>
      {f.bransjeUi && <FlereFiltre aktive={f.flere}>{f.bransjeUi}</FlereFiltre>}
      {liste.length ? <div className="tabell-rull"><table className="pa-tabell klikkbar wi-tabell">
        <thead><tr><th>Dato</th><th>Virksomhet</th><th className="k-bred">Kontaktperson</th><th>Tema</th><th>Ansvarlig</th><th className="k-bred">Fra WA</th><th className="k-bred">Sted</th></tr></thead>
        <tbody>{liste.map(({ v, m }, i) => (
          <tr key={i} className="klikkbar" onClick={() => ga('kunder', 'profil', v.id)}>
            <td>{datoKort(m.dato)}{m.tid && <span className="dempet liten-tekst wi-linje">kl. {m.tid}</span>}</td>
            <td className="bryt"><span className="wi-navn"><VLogo v={v} /><a href={til('kunder', 'profil', v.id)} onClick={(e) => e.stopPropagation()}>{v.navn}</a></span></td>
            <td className="k-bred bryt">{m.eksterne || <Kontakt v={v} />}</td><td className="bryt">{m.tema}</td><td><Person t={m.ansvarlig || v.ansvarlige[0]} /></td><td className="k-bred bryt">{m.deltakere}</td><td className="k-bred">{m.sted}</td>
          </tr>))}</tbody></table></div> : <Tomt>Ingen møter i perioden.</Tomt>}
    </>
  );
}

// ---------- Ny virksomhet ----------
export type Treff = { orgnr?: string; navn: string; logo?: string; nokler: Partial<Record<InternSektor, string>> };
export function NyVirksomhet({ lukk, start }: { lukk: () => void; start?: Treff }) {
  const { d, lagre } = useIntern();
  const meg = useMeg();
  const [q, setQ] = useState('');
  const [treff, setTreff] = useState<Treff[] | null>(null);
  const [valgt, setValgt] = useState<Treff | null>(start || null);
  const [sektorer, setSektorer] = useState<InternSektor[]>(() => { const n = start ? (Object.keys(start.nokler) as InternSektor[]) : []; const u = n.filter((s) => s !== 'pa'); return (u.length ? u : n).slice(0, 1); });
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
          <fieldset className="wi-valg"><legend>Fagområde</legend>{INTERN_SEKTORER.filter((s) => d.sektorer.includes(s.id)).map((s) => <label key={s.id} className="bryter"><input type="checkbox" checked={sektorer.includes(s.id)} onChange={(e) => setSektorer(e.target.checked ? [...sektorer, s.id] : sektorer.filter((x) => x !== s.id))} /> {s.navn}</label>)}</fieldset>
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

interface Detaljer { kontakter: (KundeKontakt & { sektor: InternSektor })[]; moter: InternMote[]; notater: { id: string; tekst: string; av: string; dato: string; sektor: InternSektor }[]; kommentarer: { sektor: InternSektor; tekst: string; av?: string; dato?: string }[] }
function Profil({ id }: { id: string }) {
  const { d } = useIntern();
  const [rediger, setRediger] = useState<'' | 'salg' | 'mote' | 'kontakt' | 'omrade' | 'tilbud'>('');
  const [hva, setHva] = useState<Mangel | null>(null);
  const [valgt, setValgt] = useState<InternMote | (KundeKontakt & { sektor: InternSektor }) | null>(null);
  const [x, setX] = useState<Detaljer | null | undefined>(undefined);
  const v = d.virksomheter.find((y) => hoererTil(y, id));
  const vid = v?.id;
  useEffect(() => { setX(undefined); }, [vid]);
  // Hentes på nytt etter hver lagring (d endres), så historikken alltid er oppdatert
  useEffect(() => {
    if (!vid) return;
    let av = false;
    fetch(`/api/intern?profil=${encodeURIComponent(vid)}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((y) => { if (!av) setX(y); }).catch(() => { if (!av) setX(null); });
    return () => { av = true; };
  }, [vid, d]);
  if (!v) return /^\d{9}$/.test(id) ? <MarkedProfil orgnr={id} /> : <Tomt>Fant ikke virksomheten i fagområdene du er logget inn på. <a href={til('kunder')}>Til kundene</a></Tomt>;
  const prosjekter = d.prosjekter.filter((p) => hoererTil(v, p.kunde));
  const o = oppgaveFor(v, d.idag), neste = nesteFor(d, v), mangel = mangler(d, v);
  const arendal = (d.arendalsuka?.tider || []).filter((t) => t.status !== 'Ledig' && hoererTil(v, t.virksomhet));
  const fakta = (navn: string, id: Mangel, verdi: ReactNode, endre = 'Endre') => <div className={mangel.includes(id) ? 'mangler' : undefined}><span className="eyebrow">{navn}</span>{verdi || <span className="dempet">{id === 'neste' && v.nesteMote ? `Møte ${datoKort(v.nesteMote)}` : 'Ikke registrert'}</span>}<button className="lenkeknapp" aria-label={`${verdi ? endre : 'Registrer'} ${navn.toLowerCase()}`} onClick={() => setHva(id)}>{verdi ? endre : 'Registrer'}</button></div>;
  const moter = x?.moter || v.moter;
  const kommende = moter.filter((m) => m.dato >= d.idag).reverse(), tidligere = moter.filter((m) => m.dato < d.idag);
  const manglerOmrade = d.sektorer.filter((s) => !v.deler.some((y) => y.sektor === s));
  const lukk = () => { setRediger(''); setValgt(null); };
  const venter = <p className="dempet"><span className="spinner" /> Henter …</p>;
  const feilet = <p className="dempet">Kunne ikke hente opplysningene. Last siden på nytt.</p>;
  return (
    <>
      <p className="wi-tilbake">{erKunde(v) ? <a href={til('kunder')}>Kunder</a> : <a href={til('kunder', 'pitch')}>Pitchliste</a>}</p>
      <div className="wi-hode"><div className="wi-profilhode"><VLogo v={v} str={56} /><div><h1>{v.navn}</h1><p className="wi-merker"><StatusMerke v={v} />{v.deler.map((y) => <SektorMerke key={y.sektor + y.nokkel} s={y.sektor} />)}{(v.bransje || v.orgnr) && <span className="dempet liten-tekst">{[v.bransje, v.orgnr && `Org.nr. ${v.orgnr}`].filter(Boolean).join(' · ')}</span>}</p></div></div>
        <div className="seksjon-handlinger"><button className="knapp" onClick={() => setRediger('salg')}>Oppdater salg</button><button className="knapp knapp--sekundar" onClick={() => setRediger('mote')}>Nytt møte</button></div></div>
      {o && <p className="merknad">{o.tekst}</p>}
      <div className="stats kompakt wi-fakta">
        {fakta('Tjenester', 'tjenester', v.tjenester.length > 0 && <Tjenestenavn v={v} />)}
        {fakta('Ansvarlig rådgiver', 'ansvarlig', v.ansvarlige.length > 0 && <span className="wi-merker">{v.ansvarlige.map((a) => <Person key={a} t={a} lenke />)}</span>)}
        {fakta('Kontaktperson', 'kontakt', v.kontakt && <Kontakt v={v} />, 'Legg til')}
        {fakta('Neste steg', 'neste', neste && <span><b>{neste.steg || 'Følges opp'}</b>{neste.dato && <span className={`liten-tekst wi-linje ${neste.dato < d.idag ? 'wi-rod' : 'dempet'}`}>{datoKort(neste.dato)}</span>}</span>)}
      </div>
      <p className="wi-fakta-rad"><span>Siste kontakt <b>{datoKort(v.sistKontakt) || 'Ikke registrert'}</b></span><span>Neste møte <b>{datoKort(v.nesteMote) || 'Ikke avtalt'}</b></span><span>Tilbud <b>{v.tilbudsverdi != null ? kr(v.tilbudsverdi) : 'Ikke registrert'}</b>{v.tilbudsfrist && `, frist ${datoKort(v.tilbudsfrist)}`} <button className="lenkeknapp" aria-label="Rediger tilbud" onClick={() => setRediger('tilbud')}>Rediger</button></span></p>
      <div className="rutenett-2">
        <MulighetListe v={v} />
        <Seksjon tittel="Oppdrag" stil={{ ikon: 'liste', farge: '#2F6F99' }} hoyre={<a href={til('prosjekter', 'oppdrag', `ny:${v.id}`)}>Nytt oppdrag</a>}>
          {prosjekter.length ? <ul className="wi-liste">{prosjekter.map((p) => <li key={p.id}><a href={til('prosjekter', 'oppdrag', p.id)}><b>{p.navn}</b></a> <Merke tekst={PROSJEKT_STATUS[p.status]} farge={PROSJEKT_FARGE[p.status]} /><span className="dempet liten-tekst">{[finnR(d.radgivere, p.ansvarlig)?.navn, ...(p.tjenester || []).map((t) => d.tjenester.find((y) => y.id === t)?.navn), p.slutt && `Til ${datoKort(p.slutt)}`].filter(Boolean).join(' · ')}</span></li>)}</ul> : <Tomt>Ingen oppdrag registrert.</Tomt>}
        </Seksjon>
      </div>
      {arendal.length > 0 && <Seksjon tittel="Arendalsuka 2027" stil={{ ikon: 'kalender', farge: '#2F6F99' }} hoyre={<a href={til('arendalsuka', 'program')}>Programmet</a>}><ul className="wi-liste">{arendal.map((t) => <li key={t.id}><b>Kl. {t.start.replace(':', '.')}–{t.slutt.replace(':', '.')}</b> {t.status}<span className="dempet liten-tekst">{[t.pakke, t.pris != null ? kr(t.pris) : 'Pris ikke avklart'].filter(Boolean).join(' · ')}</span></li>)}</ul></Seksjon>}
      <div className="rutenett-2">
        <Seksjon tittel="Møter" stil={{ ikon: 'kalender', farge: '#A35714' }} hoyre={<button className="lenkeknapp" onClick={() => setRediger('mote')}>Nytt møte</button>}>
          {moter.length ? <ul className="wi-liste">{[...kommende, ...tidligere].slice(0, 12).map((m) => <li key={m.sektor + m.id}><b>{datoKort(m.dato)}{m.tid ? ` kl. ${m.tid}` : ''}</b> {m.tema} <button className="lenkeknapp" onClick={() => { setValgt(m); setRediger('mote'); }}>Rediger</button><span className="dempet liten-tekst">{[m.deltakere && `Fra WA: ${m.deltakere}`, m.eksterne && `Fra virksomheten: ${m.eksterne}`, m.nesteSteg && `Neste steg: ${m.nesteSteg}`].filter(Boolean).join(' · ')}</span></li>)}</ul> : <Tomt>Ingen møter registrert.</Tomt>}
        </Seksjon>
        <Seksjon tittel="Kontaktpersoner" stil={{ ikon: 'person', farge: '#22709E' }} hoyre={<button className="lenkeknapp" onClick={() => setRediger('kontakt')}>Legg til</button>}>
          {x === undefined ? venter : !x ? feilet : x.kontakter.length ? <ul className="wi-liste">{x.kontakter.map((k) => <li key={k.sektor + k.id}><b>{k.navn}</b> {k.rolle} <button className="lenkeknapp" onClick={() => { setValgt(k); setRediger('kontakt'); }}>Rediger</button><span className="dempet liten-tekst">{k.epost && <a href={`mailto:${k.epost}`}>{k.epost}</a>}{k.epost && k.mobil && ' · '}{k.mobil && <a href={`tel:${k.mobil.replace(/\s/g, '')}`}>{k.mobil}</a>}</span></li>)}</ul> : <Tomt>Ingen kontaktpersoner registrert.</Tomt>}
        </Seksjon>
      </div>
      <TjenesteValg v={v} />
      <Seksjon tittel="Notater og historikk" stil={{ ikon: 'dokument', farge: '#5E5B55' }}>
        <NyttNotat v={v} />
        {x === undefined ? venter : !x ? feilet : <Historikk v={v} x={x} />}
      </Seksjon>
      <Seksjon tittel="Status i fagområdene" stil={{ ikon: 'vekst', farge: '#1F7A52' }} hoyre={manglerOmrade.length > 0 && <button className="lenkeknapp" onClick={() => setRediger('omrade')}>Legg til fagområde</button>}>
        <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Fagområde</th><th>Status</th><th>Ansvarlig</th><th>Neste steg</th><th>Følges opp</th><th></th></tr></thead><tbody>
          {v.deler.map((y) => <tr key={y.sektor + y.nokkel}><td>{sektorInfo(y.sektor)!.navn}</td><td><StatusMerke v={y} /></td><td><Person t={y.ansvarlig} /></td><td className="bryt">{y.nesteSteg}</td><td>{datoKort(y.nesteDato)}</td><td><a href={lenkeI(y.sektor, y.nokkel, v.orgnr)}>Marked og analyse</a></td></tr>)}
        </tbody></table></div>
      </Seksjon>
      <Signaler orgnr={v.orgnr} deler={v.deler} />
      {hva && <RedigerPanel v={v} hva={hva} lukk={() => setHva(null)} />}
      {rediger === 'salg' && <SalgPanel v={v} lukk={lukk} />}
      {rediger === 'mote' && <MotePanel v={v} mote={valgt as InternMote | null} lukk={lukk} />}
      {rediger === 'kontakt' && <KontaktPanel v={v} kontakt={valgt as (KundeKontakt & { sektor: InternSektor }) | null} lukk={lukk} />}
      {rediger === 'tilbud' && <TilbudPanel v={v} lukk={lukk} />}
      {rediger === 'omrade' && <OmradePanel v={v} mulige={manglerOmrade} lukk={lukk} />}
    </>
  );
}

function NyttNotat({ v }: { v: Virksomhet }) {
  const { lagre, lagrer } = useIntern();
  const [t, setT] = useState('');
  const [s, setS] = useState<string>(v.deler[0].sektor);
  return (
    <form className="wi-notat" onSubmit={async (e) => { e.preventDefault(); if (t.trim() && (await lagre({ type: 'kunde', id: v.id, sektorer: [s], notat: t })).ok) setT(''); }}>
      <textarea rows={2} aria-label="Nytt notat" placeholder="Nytt notat" value={t} onChange={(e) => setT(e.target.value)} />
      <div>{v.deler.length > 1 && <label className="wi-filter"><span>Synlig i</span><select value={s} onChange={(e) => setS(e.target.value)}>{v.deler.map((x) => <option key={x.sektor + x.nokkel} value={x.sektor}>{sektorInfo(x.sektor)!.navn}</option>)}</select></label>}<button className="knapp knapp--sekundar" disabled={lagrer || !t.trim()}>Lagre notat</button></div>
    </form>
  );
}
function Historikk({ v, x }: { v: Virksomhet; x: Detaljer }) {
  const { d } = useIntern();
  const [alle, setAlle] = useState(false);
  const rader = [
    ...x.notater.map((n) => ({ dato: n.dato, art: 'Notat', tekst: n.tekst, av: n.av, s: n.sektor })),
    ...x.kommentarer.map((k) => ({ dato: k.dato || '', art: 'Kommentar', tekst: k.tekst, av: k.av, s: k.sektor })),
    ...x.moter.filter((m) => m.dato < d.idag).map((m) => ({ dato: m.dato, art: 'Møte', tekst: m.tema, av: m.ansvarlig, s: m.sektor })),
    ...muligheterFor(d, v).flatMap((m) => m.historikk.map((h) => ({ dato: h.dato, art: 'Salgsmulighet', tekst: `${m.navn}: ${h.hva}`, av: h.av, s: m.sektor }))),
  ].sort((a, b) => b.dato.localeCompare(a.dato));
  if (!rader.length) return <Tomt>Ingen historikk registrert.</Tomt>;
  return <><ul className="wi-liste">{(alle ? rader : rader.slice(0, 8)).map((r, i) => <li key={i}><b>{datoKort(r.dato) || 'Uten dato'}</b> <span className="wi-fritekst">{r.tekst}</span><span className="dempet liten-tekst">{[r.art, r.av, sektorInfo(r.s)?.navn].filter(Boolean).join(' · ')}</span></li>)}</ul>{rader.length > 8 && <button className="lenkeknapp" onClick={() => setAlle(!alle)}>{alle ? 'Vis færre' : `Vis alle ${rader.length}`}</button>}</>;
}

/** Virksomhet som står i markedsregisteret, men som ingen arbeider med ennå. */
function MarkedProfil({ orgnr }: { orgnr: string }) {
  const [r, setR] = useState<{ orgnr: string; navn: string; logo?: string; bransje?: string; nokler: Treff['nokler'] } | null | undefined>(undefined);
  const [ny, setNy] = useState(false);
  useEffect(() => { let av = false; setR(undefined); fetch(`/api/intern/register?orgnr=${orgnr}`).then((x) => (x.ok ? x.json() : null)).then((x) => { if (!av) setR(x?.virksomhet || null); }).catch(() => { if (!av) setR(null); }); return () => { av = true; }; }, [orgnr]);
  if (r === undefined) return <p className="dempet"><span className="spinner" /> Henter …</p>;
  if (!r) return <Tomt>Fant ikke virksomheten i fagområdene du er logget inn på. <a href={til('kunder')}>Til kundene</a></Tomt>;
  const deler = (Object.entries(r.nokler) as [InternSektor, string][]).map(([sektor, nokkel]) => ({ sektor, nokkel }));
  return (
    <>
      <p className="wi-tilbake"><a href={til('kunder', 'marked')}>Markedsregisteret</a></p>
      <div className="wi-hode"><div className="wi-profilhode"><VLogo v={r} str={56} /><div><h1>{r.navn}</h1><p className="wi-merker"><Merke tekst="Ikke i salgsarbeidet" farge="#6F6B62" />{deler.map((x) => <SektorMerke key={x.sektor} s={x.sektor} />)}<span className="dempet liten-tekst">{[r.bransje, `Org.nr. ${r.orgnr}`].filter(Boolean).join(' · ')}</span></p></div></div>
        <button className="knapp" onClick={() => setNy(true)}>Legg til i Kunder og salg</button></div>
      <Signaler orgnr={r.orgnr} deler={deler} />
      <Seksjon tittel="Marked og analyse" stil={{ ikon: 'graf', farge: '#22709E' }}><ul className="wi-liste">{deler.map((x) => <li key={x.sektor}><a href={lenkeI(x.sektor, x.nokkel, r.orgnr)}>Profilen i {sektorInfo(x.sektor)!.navn}</a></li>)}</ul></Seksjon>
      {ny && <NyVirksomhet start={r} lukk={() => setNy(false)} />}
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
        {v.deler.length > 1 && <div><Segment etikett="Gjelder" verdi={gjelder} sett={bytt} valg={[{ id: 'alle', navn: 'Alle områdene' }, ...v.deler.map((x) => ({ id: x.sektor as string, navn: sektorInfo(x.sektor)!.kort }))]} />{ulikt && <p className="dempet liten-tekst">Fagområdene har ulike verdier. Bare feltene du endrer, lagres.</p>}</div>}
        <SalgFelt felt={felt} sett={(x) => setFelt({ ...felt, ...x })} />
        <Handling sperret={!Object.keys(endret).length} />
      </form>
    </Panel>
  );
}
/** Neste steg og dato, uten resten av salgsskjemaet. Lagres på salgsmuligheten når den er valgt, ellers der virksomhetens neste steg står. */
export function NesteStegPanel({ v, m, lukk }: { v: Virksomhet; m?: Salgsmulighet; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const meg = finnR(d.radgivere, useMeg())?.id;
  const [del] = useState(() => v.deler.filter((x) => x.nesteSteg || x.nesteDato).sort((a, b) => (a.nesteDato || '9').localeCompare(b.nesteDato || '9'))[0] || v.deler.find((x) => meg && finnR(d.radgivere, x.ansvarlig)?.id === meg) || v.deler[0]);
  const fra = m || del;
  const [f, setF] = useState({ nesteSteg: fra.nesteSteg || '', nesteDato: fra.nesteDato || '' });
  const uendret = f.nesteSteg === (fra.nesteSteg || '') && f.nesteDato === (fra.nesteDato || '');
  return (
    <Panel tittel={`Neste steg for ${m ? m.navn : v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); const r = m ? await lagre({ type: 'mulighet', mulighet: { id: m.id, virksomhet: v.id, ...f } }) : await lagre({ type: 'kunde', id: v.id, sektorer: [del.sektor], nokkel: del.nokkel, felt: f }); if (r.ok) lukk(); }}>
        <p><a href={til('kunder', 'profil', v.id)} onClick={lukk}>{v.navn}</a>{(v.deler.length > 1 || m) && <span className="dempet"> · {sektorInfo(m?.sektor || del.sektor)!.navn}</span>}</p>
        <Felt etikett="Neste steg" bred><input autoFocus value={f.nesteSteg} onChange={(e) => setF({ ...f, nesteSteg: e.target.value })} /></Felt>
        <Felt etikett="Følges opp"><input type="date" value={f.nesteDato} onChange={(e) => setF({ ...f, nesteDato: e.target.value })} /></Felt>
        <Handling sperret={uendret} />
      </form>
    </Panel>
  );
}
function TjenesterPanel({ v, lukk }: { v: Virksomhet; lukk: () => void }) {
  const { feil } = useIntern();
  return <Panel tittel={`Tjenester for ${v.navn}`} lukk={lukk}><TjenesteListe v={v} />{feil && <p className="feilmelding" role="alert">{feil}</p>}<div className="reg-handling"><button className="knapp" onClick={lukk}>Ferdig</button></div></Panel>;
}
const HvorLagres = ({ v, verdi, sett }: { v: Virksomhet; verdi: string; sett: (s: string) => void }) => (v.deler.length > 1 ? <Felt etikett="Registreres i"><select value={verdi} onChange={(e) => sett(e.target.value)}>{v.deler.map((x) => <option key={x.sektor} value={x.sektor}>{sektorInfo(x.sektor)!.navn}</option>)}</select></Felt> : null);

function MotePanel({ v, mote, lukk }: { v: Virksomhet; mote?: InternMote | null; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const meg = finnR(d.radgivere, useMeg());
  const [s, setS] = useState<string>(mote?.sektor || v.deler[0].sektor);
  const [m, setM] = useState({ dato: mote?.dato || d.idag, tid: mote?.tid || '', tema: mote?.tema || '', sted: mote?.sted || '', eksterne: mote?.eksterne || '', nesteSteg: mote?.nesteSteg || '' });
  const [ansvarlig, setAnsvarlig] = useState(mote ? mote.ansvarlig || '' : finnR(d.radgivere, v.ansvarlige[0])?.navn || meg?.navn || '');
  const [med, setMed] = useState<string[]>(() => (mote?.deltakere || '').split(',').map((x) => x.trim()).filter((x) => x && x !== mote?.ansvarlig));
  return (
    <Panel tittel={`Møte med ${v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'kunde', id: v.id, fra: s, mote: { ...m, id: mote?.id, tema: m.tema || 'Møte', ansvarlig, deltakere: [...new Set([ansvarlig, ...med].filter(Boolean))].join(', ') } })).ok) lukk(); }}>
        <div className="wi-skjema">
          <Felt etikett="Dato"><input type="date" required value={m.dato} onChange={(e) => setM({ ...m, dato: e.target.value })} /></Felt>
          <Felt etikett="Klokkeslett"><input type="time" value={m.tid} onChange={(e) => setM({ ...m, tid: e.target.value })} /></Felt>
          <Felt etikett="Tema" bred><input value={m.tema} onChange={(e) => setM({ ...m, tema: e.target.value })} /></Felt>
          <Felt etikett="Ansvarlig"><PersonValg som="navn" verdi={ansvarlig} sett={setAnsvarlig} /></Felt>
          <Felt etikett="Sted"><input value={m.sted} onChange={(e) => setM({ ...m, sted: e.target.value })} /></Felt>
          <Felt etikett="Deltakere fra virksomheten" bred><input value={m.eksterne} onChange={(e) => setM({ ...m, eksterne: e.target.value })} /></Felt>
          <Felt etikett="Neste steg" bred><input value={m.nesteSteg} onChange={(e) => setM({ ...m, nesteSteg: e.target.value })} /></Felt>
          {!mote && <HvorLagres v={v} verdi={s} sett={setS} />}
        </div>
        <fieldset className="wi-valg"><legend>Andre deltakere fra WA</legend>{d.radgivere.filter((r) => r.navn !== ansvarlig).map((r) => <label key={r.id} className="bryter"><input type="checkbox" checked={med.includes(r.navn)} onChange={(e) => setMed(e.target.checked ? [...med, r.navn] : med.filter((x) => x !== r.navn))} /> {r.navn}</label>)}</fieldset>
        <Handling tekst={mote ? 'Lagre' : 'Registrer møtet'} />
        <p className="dempet liten-tekst">Det sendes ingen kalenderinvitasjon.</p>
      </form>
    </Panel>
  );
}
function KontaktPanel({ v, kontakt, lukk }: { v: Virksomhet; kontakt?: (KundeKontakt & { sektor: InternSektor }) | null; lukk: () => void }) {
  const { lagre } = useIntern();
  const [s, setS] = useState<string>(kontakt?.sektor || v.deler[0].sektor);
  const [k, setK] = useState({ navn: kontakt?.navn || '', rolle: kontakt?.rolle || '', epost: kontakt?.epost || '', mobil: kontakt?.mobil || '' });
  return (
    <Panel tittel={kontakt ? 'Rediger kontaktperson' : 'Ny kontaktperson'} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'kunde', id: v.id, fra: s, kontaktperson: { ...k, id: kontakt?.id } })).ok) lukk(); }}>
        <div className="wi-skjema">
          <Felt etikett="Navn"><input required value={k.navn} onChange={(e) => setK({ ...k, navn: e.target.value })} /></Felt>
          <Felt etikett="Rolle"><input value={k.rolle} onChange={(e) => setK({ ...k, rolle: e.target.value })} /></Felt>
          <Felt etikett="E-post"><input type="email" value={k.epost} onChange={(e) => setK({ ...k, epost: e.target.value })} /></Felt>
          <Felt etikett="Telefon"><input type="tel" value={k.mobil} onChange={(e) => setK({ ...k, mobil: e.target.value })} /></Felt>
          {!kontakt && <HvorLagres v={v} verdi={s} sett={setS} />}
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
    <Panel tittel={`Vis ${v.navn} i flere fagområder`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'nySelskap', orgnr: v.orgnr, navn: v.navn, sektorer: valgt, felt: { status: v.status, fase: v.fase, ansvarlig: v.ansvarlige[0], nesteSteg: v.nesteSteg, nesteDato: v.nesteDato } })).ok) lukk(); }}>
        <fieldset className="wi-valg"><legend>Fagområde</legend>{mulige.map((s) => <label key={s} className="bryter"><input type="checkbox" checked={valgt.includes(s)} onChange={(e) => setValgt(e.target.checked ? [...valgt, s] : valgt.filter((x) => x !== s))} /> {sektorInfo(s)!.navn}</label>)}</fieldset>
        <p className="dempet liten-tekst">Virksomheten vises fortsatt én gang i den felles oversikten. Status og ansvarlig følger med til det nye fagområdet.</p>
        <Handling tekst="Legg til" sperret={!valgt.length} />
      </form>
    </Panel>
  );
}

function TjenesteValg({ v }: { v: Virksomhet }) {
  return <Seksjon tittel="Tjenester" stil={{ ikon: 'koffert', farge: '#5B4B8A' }}><TjenesteListe v={v} /></Seksjon>;
}
/** Hva virksomheten kjøper, og hva som er aktuelt å tilby. Lagres ved hvert valg. */
function TjenesteListe({ v }: { v: Virksomhet }) {
  const { d, lagre, lagrer } = useIntern();
  const sett = (id: string, til: '' | 'kjoper' | 'aktuell') => lagre({ type: 'tillegg', id: v.id, tjenester: til === 'kjoper' ? [...v.tjenester, id] : v.tjenester.filter((x) => x !== id), aktuelle: til === 'aktuell' ? [...v.aktuelle, id] : v.aktuelle.filter((x) => x !== id) });
  return (
      <ul className="wi-tjenestevalg">{d.tjenester.map((t) => { const na = v.tjenester.includes(t.id) ? 'kjoper' : v.aktuelle.includes(t.id) ? 'aktuell' : ''; return (
        <li key={t.id}><a href={til('tjenester', t.id)}>{t.navn}</a><select aria-label={`${t.navn} for ${v.navn}`} className={na} disabled={lagrer} value={na} onChange={(e) => sett(t.id, e.target.value as '')}><option value="">Ikke vurdert</option><option value="kjoper">Kjøper i dag</option><option value="aktuell">Aktuell å tilby</option></select></li>); })}</ul>
  );
}

/** Politiske saker og nyheter om virksomheten. Hentes når profilen åpnes; ingen KI-kjøring. */
function Signaler({ orgnr, deler }: { orgnr?: string; deler: { sektor: InternSektor; nokkel: string }[] }) {
  const [s, setS] = useState<{ tilgang: boolean; liste: KundeSak[] } | null | undefined>(undefined);
  const [n, setN] = useState<{ antall: number; liste: { tittel: string; url: string; dato: string; kilde: string }[] } | null | undefined>(undefined);
  useEffect(() => {
    if (!orgnr) return;
    let av = false; setS(undefined); setN(undefined);
    const hent = (u: string, sett: (x: never) => void) => fetch(u).then((r) => (r.ok ? r.json() : null)).then((x) => { if (!av) sett(x as never); }).catch(() => { if (!av) sett(null as never); });
    hent(`/api/intern/forslag?del=virksomhet&orgnr=${orgnr}`, setS); hent(`/api/intern/nyheter?orgnr=${orgnr}`, setN);
    return () => { av = true; };
  }, [orgnr]);
  const venter = <p className="dempet"><span className="spinner" /> Henter …</p>, feilet = <p className="dempet">Kunne ikke hente opplysningene. Last siden på nytt.</p>;
  const helse = deler.find((x) => x.sektor === 'helse');
  return (
    <div className="rutenett-2">
      <Seksjon tittel="Politiske saker" stil={{ ikon: 'varsel', farge: '#C2410C' }}>
        {!orgnr ? <Tomt>Virksomheten mangler org.nr. og kan ikke kobles til politiske saker.</Tomt> : s === undefined ? venter : s === null ? feilet
          : !s.tilgang ? <Tomt>Politiske saker vises når du er logget inn på WA Public Affairs eller WA Maritim.</Tomt>
          : s.liste.length ? <ul className="wi-saker">{s.liste.slice(0, 5).map((x) => <li key={x.sak.id}><SakLinje sak={x.sak} kobling={x.kobling} grunn={x.grunn} /></li>)}</ul> : <Tomt>Ingen politiske saker er koblet til virksomheten.</Tomt>}
        {helse && <p className="liten-tekst"><a href={lenkeI('helse', helse.nokkel)}>Legemidler, metoder og tilgangsløp i WA Helse</a></p>}
      </Seksjon>
      <Seksjon tittel="Nyheter" stil={{ ikon: 'avis', farge: '#2F6F99' }}>
        {!orgnr ? <Tomt>Virksomheten mangler org.nr. og kan ikke kobles til nyheter.</Tomt> : n === undefined ? venter : !n ? feilet
          : n.liste.length ? <ul className="wi-liste">{n.liste.slice(0, 6).map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.tittel}</a><span className="dempet liten-tekst">{x.kilde} · {datoKort(x.dato)}</span></li>)}</ul> : <Tomt>Ingen nyheter nevner virksomheten.</Tomt>}
      </Seksjon>
    </div>
  );
}
