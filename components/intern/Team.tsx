'use client';
// Hvem kan hva, hvem har jobbet for hvem, og hvilket team passer til en kunde. Reglene ligger i lib/intern/team.ts.
import { useMemo, useState, type ReactNode } from 'react';
import { Segment, Seksjon } from '../felles';
import { Metode } from '../Metode';
import { VLogo } from './Kunder';
import { Relevante } from './Casebank';
import { plussDager, ukenr } from '@/lib/intern/kapasitet';
import { behovsliste, erArbeid, perArt, erfaringer, finnKandidater, foreslaTeam, kompetanser, NIVAER, type Behov, type Erfaring, type Kandidat } from '@/lib/intern/team';
import { hoererTil, INTERN_SEKTORER, sektorInfo, type InternSektor, type Jobbet, type Radgiver, type Virksomhet } from '@/lib/intern/typer';
import { datoKort, Felt, finnR, ga, Handling, Panel, Person, PersonValg, til, timer, Tomt, useIntern } from './felles';

const nb = (a: string, b: string) => a.localeCompare(b, 'nb');
export function useErfaringer() {
  const { d } = useIntern();
  return useMemo(() => erfaringer(d, (t) => finnR(d.radgivere, t)), [d]);
}
const ErfaringTekst = ({ e }: { e: Erfaring }) => <>{e.prosjekt ? <a href={til('prosjekter', 'oppdrag', e.prosjekt)}>{e.hva}</a> : e.hva}{e.periode && <span className="dempet">, {e.periode}</span>}</>;

/** Erfaringen med én kunde, delt i kundeoppdrag, kundeansvar, CV og møter og salg */
const Erfaringer = ({ l, rediger }: { l: Erfaring[]; rediger?: (e: Erfaring) => void }) => <>{perArt(l).map((a) => <span key={a.id} className="wi-linje wi-art"><small>{a.navn}</small>{a.rader.map((e, i) => <span key={i} className="wi-linje"><ErfaringTekst e={e} />{e.id && rediger && <> <button className="lenkeknapp" aria-label={`Rediger ${e.hva}`} onClick={() => rediger(e)}>Rediger</button></>}</span>)}</span>)}</>;

type Radgivervisning = 'profiler' | 'kompetanse' | 'kunder' | 'team';
const RADGIVERSTI: Record<Radgivervisning, string[]> = { profiler: ['radgivere'], kompetanse: ['kompetanse'], kunder: ['kompetanse', 'kunder'], team: ['team'] };
/** Overskriften og valget mellom visningene under Rådgivere. */
export function Radgiverhode({ valgt, children }: { valgt: Radgivervisning; children?: ReactNode }) {
  return (
    <>
      <div className="wi-hode"><h1>Rådgivere</h1>{children}</div>
      <div className="wi-filtre"><Segment<Radgivervisning> etikett="Visning" verdi={valgt} sett={(v) => ga('kapasitet', ...RADGIVERSTI[v])} valg={[{ id: 'profiler', navn: 'Profiler' }, { id: 'kompetanse', navn: 'Kompetanse' }, { id: 'kunder', navn: 'Kundeerfaring' }, { id: 'team', navn: 'Finn team' }]} /></div>
    </>
  );
}

// ---------- Kompetanse og erfaring ----------
export function Kompetanse({ fane }: { fane: string }) {
  const kunder = fane === 'kunder';
  const [ny, setNy] = useState(false);
  return (
    <>
      <Radgiverhode valgt={kunder ? 'kunder' : 'kompetanse'}><button className="knapp knapp--sekundar" onClick={() => setNy(true)}>Registrer erfaring</button></Radgiverhode>
      {kunder ? <Kundeerfaring /> : <Fagliste />}
      {ny && <JobbetPanel lukk={() => setNy(false)} />}
    </>
  );
}
function Fagliste() {
  const { d } = useIntern();
  const [q, setQ] = useState(''), [sarbar, setSarbar] = useState(false);
  const s = q.trim().toLowerCase(), navn = (id: string) => finnR(d.radgivere, id)?.fullt.toLowerCase() || '';
  const alle = kompetanser(d), treff = alle.filter((k) => (!s || k.navn.toLowerCase().includes(s) || k.hvem.some((x) => navn(x.r).includes(s))) && (!sarbar || (k.tjeneste && k.hvem.length < 2)));
  const tabell = (l: typeof alle, tittel: string) => l.length > 0 && (
    <Seksjon tittel={tittel}>
      <div className="tabell-rull"><table className="pa-tabell wi-tabell wi-kompetanse">
        <thead><tr><th>{tittel === 'Fag' ? 'Fag' : 'Tjeneste'}</th><th>Rådgivere</th><th>Vil jobbe mer med dette</th></tr></thead>
        <tbody>{l.map((k) => <tr key={k.id}>
          <td className="bryt">{k.tjeneste ? <a href={til('tjenester', k.id)}><b>{k.navn}</b></a> : <b>{k.navn}</b>}{k.tjeneste && k.hvem.length === 1 && <span className="wi-bekreft">Bare én rådgiver</span>}</td>
          <td>{k.hvem.length ? <span className="wi-kan">{k.hvem.map((x) => <span key={x.r}><Person t={x.r} lenke />{x.niva && <span className="dempet liten-tekst">{NIVAER[x.niva]}</span>}</span>)}</span> : <span className="dempet">Ingen registrert</span>}</td>
          <td>{k.vil.length ? <span className="wi-kan">{k.vil.map((r) => <Person key={r} t={r} lenke />)}</span> : <span className="dempet">Ingen</span>}</td>
        </tr>)}</tbody></table></div>
    </Seksjon>);
  return (
    <>
      <div className="wi-filtre"><input className="sokefelt" type="search" placeholder="Søk etter fag, tjeneste eller rådgiver" aria-label="Søk i kompetansen" value={q} onChange={(e) => setQ(e.target.value)} /><label className="bryter"><input type="checkbox" checked={sarbar} onChange={(e) => setSarbar(e.target.checked)} /> Tjenester med ingen eller én rådgiver</label></div>
      {!treff.length && <Tomt>Ingen kompetanse passer med søket.</Tomt>}
      {tabell(treff.filter((k) => k.tjeneste), 'Tjenester')}
      {tabell(treff.filter((k) => !k.tjeneste), 'Fag')}
      <Metode><p>Tjenester, fag, nivå og ønsker registreres i rådgiverprofilen. Nivået er rådgiverens egen vurdering og skal ikke brukes til å måle prestasjoner. Står det ikke noe nivå, er det ikke registrert.</p></Metode>
    </>
  );
}
/** Det Finn team trenger, og som ikke er registrert på rådgiveren. */
export function ProfilMangler() {
  const { d } = useIntern();
  const alle = useErfaringer();
  const rader = d.radgivere.map((r) => ({ r, l: [
    !r.kompetanse?.length && 'tjenester', !r.fag?.length && 'fagkompetanse',
    !r.kundeerfaring && !r.kundeerfaringSkjult && !alle.some((e) => e.r === r.id && erArbeid(e)) && 'kundeerfaring', !d.kapasitet.find((k) => k.r === r.id)?.registrert && 'planlagte timer',
  ].filter(Boolean) as string[] })).filter((x) => x.l.length);
  if (!rader.length) return null;
  return (
    <Seksjon tittel="Mangler i profilene" stil={{ ikon: 'person', farge: '#8A6100' }}>
      <div className="tabell-rull"><table className="pa-tabell wi-tabell wi-kompetanse wi-mangel"><thead><tr><th>Rådgiver</th><th>Ikke registrert</th></tr></thead>
        <tbody>{rader.map(({ r, l }) => <tr key={r.id}><td><Person t={r.id} lenke /></td><td className="bryt">{l.join(', ')[0].toUpperCase() + l.join(', ').slice(1)}</td></tr>)}</tbody></table></div>
    </Seksjon>
  );
}

function Kundeerfaring() {
  const { d } = useIntern();
  const alle = useErfaringer();
  const [q, setQ] = useState(''), [r, setR] = useState(''), [bare, setBare] = useState(true);
  const [apen, setApen] = useState<{ r: string; id: string } | null>(null), [vis, setVis] = useState(40);
  const grupper = useMemo(() => { const m = new Map<string, { navn: string; v?: Virksomhet; rader: Erfaring[] }>(); for (const e of alle) { const k = e.v || e.navn.toLowerCase(); const g = m.get(k) || { navn: e.navn, v: d.virksomheter.find((v) => v.id === e.v), rader: [] }; g.rader.push(e); m.set(k, g); } return [...m.values()].sort((a, b) => nb(a.navn, b.navn)); }, [alle, d]);
  const s = q.trim().toLowerCase();
  const treff = grupper.map((g) => ({ ...g, rader: g.rader.filter((e) => (!bare || erArbeid(e) || e.type === 'cv') && (!r || e.r === r) && (!s || [g.navn, g.v?.bransje, e.hva, finnR(d.radgivere, e.r)?.fullt].some((x) => x?.toLowerCase().includes(s)))) })).filter((g) => g.rader.length);
  // Kunder i CV-ene som ikke står i registeret, finnes bare i teksten
  const iCv = s.length > 1 ? d.radgivere.filter((x) => (!r || x.id === r) && [x.kundeerfaring, ...(x.referanser || [])].some((t) => t?.toLowerCase().includes(s))) : [];
  const valgt = apen && d.radgivere.find((x) => x.id === apen.r)?.jobbet?.find((j) => j.id === apen.id);
  return (
    <>
      <div className="wi-filtre"><input className="sokefelt" type="search" placeholder="Søk etter kunde, bransje eller oppdrag" aria-label="Søk i kundeerfaringen" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="wi-filter"><span>Rådgiver</span><PersonValg verdi={r} sett={setR} tom="Alle" /></label>
        <label className="bryter"><input type="checkbox" checked={!bare} onChange={(e) => setBare(!e.target.checked)} /> Ta med møter og salgsarbeid</label></div>
      {iCv.length > 0 && <div className="wi-merker wi-icv"><span>«{q.trim()}» er nevnt i CV-en til</span>{iCv.map((x) => <Person key={x.id} t={x.id} lenke />)}</div>}
      {treff.length ? <div className="tabell-rull"><table className="pa-tabell wi-tabell wi-kompetanse">
        <thead><tr><th>Kunde</th><th>Hvem har jobbet med hva</th></tr></thead>
        <tbody>{treff.slice(0, vis).map((g) => <tr key={g.v?.id || g.navn}>
          <td className="bryt"><span className="wi-navn">{g.v && <VLogo v={g.v} str={24} />}<span>{g.v ? <a href={til('kunder', 'profil', g.v.id)}><b>{g.navn}</b></a> : <b>{g.navn}</b>}{g.v?.bransje && <span className="dempet liten-tekst wi-linje">{g.v.bransje}</span>}</span></span></td>
          <td><ul className="wi-hvem">{[...new Set(g.rader.map((e) => e.r))].map((x) => <li key={x}><Person t={x} lenke /><span><Erfaringer l={g.rader.filter((e) => e.r === x)} rediger={(e) => setApen({ r: x, id: e.id! })} /></span></li>)}</ul></td>
        </tr>)}</tbody></table></div> : iCv.length > 0 ? null : <Tomt>{s || r ? 'Ingen erfaring passer med filtrene.' : 'Ingen kundeerfaring er registrert.'}</Tomt>}
      {treff.length > vis && <button className="lenkeknapp" onClick={() => setVis(vis + 100)}>Vis flere ({treff.length - vis})</button>}
      {valgt && <JobbetPanel r={apen!.r} j={valgt} lukk={() => setApen(null)} />}
      <Metode><p>Kundeoppdrag er oppdrag som er i gang eller avsluttet, og erfaring som er registrert på rådgiveren. Planlagte oppdrag, møter og salgsarbeid regnes ikke som gjennomført arbeid. Møtene er bekreftet og gjelder de siste tolv månedene. Kunder i fagområder du ikke har tilgang til, er ikke med. Timer og fakturering ligger i Tripletex.</p></Metode>
    </>
  );
}

/** Kundeerfaringen samlet ett sted i rådgiverprofilen: oppdrag, registrert erfaring, referanseprosjekter og CV, med møter og salg for seg. */
export function Kundeerfaringen({ r }: { r: Radgiver }) {
  const { d } = useIntern();
  const alle = useErfaringer().filter((e) => e.r === r.id), arbeid = alle.filter(erArbeid), kjennskap = alle.filter((e) => ['planlagt', 'salg', 'mote'].includes(e.type));
  const [apen, setApen] = useState<Jobbet | 'ny' | null>(null);
  // Avsluttede oppdrag uten kunde står ikke på noen kunde i listen
  const uten = d.prosjekter.filter((p) => p.status === 'ferdig' && !p.kunde && !p.kundeNavn && p.team.some((t) => t.r === r.id)), iCv = [...new Map(alle.filter((e) => e.type === 'cv' && !arbeid.some((x) => x.navn === e.navn)).map((e) => [e.navn, e])).values()].sort((a, b) => nb(a.navn, b.navn));
  const liste = (l: Erfaring[]) => <ul className="wi-liste">{[...new Set(l.map((e) => e.navn))].sort(nb).map((k) => { const mine = l.filter((e) => e.navn === k); return <li key={k}>{mine[0].v ? <a href={til('kunder', 'profil', mine[0].v)}><b>{k}</b></a> : <b>{k}</b>}{mine.map((e, i) => <span key={i} className="liten-tekst wi-linje"><ErfaringTekst e={e} />{e.id && <> <button className="lenkeknapp" aria-label={`Rediger ${e.hva}`} onClick={() => setApen(r.jobbet!.find((j) => j.id === e.id)!)}>Rediger</button></>}</span>)}</li>; })}</ul>;
  const cv = !!r.kundeerfaring || !!r.referanser?.length || !!r.kundeerfaringSkjult || iCv.length > 0;
  return (
    <Seksjon tittel="Kundeerfaring" stil={{ ikon: 'koffert', farge: '#1F7A52' }} hoyre={<button className="lenkeknapp" onClick={() => setApen('ny')}>Registrer erfaring</button>}>
      <div className={cv ? 'rutenett-2' : undefined}>
        <div><h3>Kundeoppdrag og kundeansvar</h3>
          {arbeid.length > 0 && liste(arbeid)}{uten.length > 0 && <ul className="wi-liste">{uten.map((p) => <li key={p.id}><a href={til('prosjekter', 'oppdrag', p.id)}>{p.navn}</a></li>)}</ul>}
          {!arbeid.length && !uten.length && <Tomt>Ingen kundeoppdrag er registrert i fagområdene du har tilgang til.</Tomt>}</div>
        {cv && <div><h3>Referanseprosjekter og CV</h3>
          {!!r.referanser?.length && <ul className="wi-liste">{r.referanser.map((x) => <li key={x}>{x}</li>)}</ul>}
          {r.kundeerfaring && <p className="wi-fritekst">{r.kundeerfaring}</p>}
          {iCv.length > 0 && <p className="wi-merker"><span className="dempet liten-tekst">I kunderegisteret:</span>{iCv.map((e) => <a key={e.navn} className="wi-brikke" href={til('kunder', 'profil', e.v!)}>{e.navn}</a>)}</p>}
          {r.kundeerfaringSkjult && <p className="dempet">Kundeerfaringen fra CV-en vises for dem som har tilgang til alle fagområdene.</p>}</div>}
      </div>
      {kjennskap.length > 0 && <details className="wi-flere wi-flere--luft"><summary>Møter, salg og planlagte oppdrag ({new Set(kjennskap.map((e) => e.navn)).size})</summary>{liste(kjennskap)}</details>}
      {apen && <JobbetPanel r={r.id} j={apen === 'ny' ? undefined : apen} lukk={() => setApen(null)} />}
    </Seksjon>
  );
}

export function JobbetPanel({ r, j, kunde, lukk }: { r?: string; j?: Jobbet; kunde?: Virksomhet; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const [hvem, setHvem] = useState(r || '');
  const [f, setF] = useState({ kundeNavn: j?.kundeNavn || kunde?.navn || '', sektor: (j?.sektor || kunde?.deler[0].sektor || (d.sektorer.length === 1 ? d.sektorer[0] : '')) as InternSektor | '', hva: j?.hva || '', rolle: j?.rolle || '', fra: j?.fra || '', til: j?.til || '' });
  const [tj, setTj] = useState(j?.tjenester || []);
  const iRegisteret = d.virksomheter.find((v) => v.navn.toLowerCase() === f.kundeNavn.trim().toLowerCase());
  const id = j?.kunde && f.kundeNavn === j.kundeNavn ? j.kunde : iRegisteret?.id;
  const aar = { inputMode: 'numeric' as const, pattern: '(19|20)[0-9][0-9]', maxLength: 4, placeholder: 'ÅÅÅÅ', title: 'Årstall med fire siffer' };
  return (
    <Panel tittel={j ? 'Rediger erfaring' : 'Registrer erfaring'} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'jobbet', r: hvem, jobbet: { ...f, id: j?.id, kunde: id, tjenester: tj } })).ok) lukk(); }}>
        <div className="wi-skjema">
          {!r && <Felt etikett="Rådgiver" bred><select required value={hvem} onChange={(e) => setHvem(e.target.value)}><option value="">Velg</option>{d.radgivere.map((x) => <option key={x.id} value={x.id}>{x.fullt}</option>)}</select></Felt>}
          <Felt etikett="Kunde" bred><input required list="wi-kundenavn" value={f.kundeNavn} onChange={(e) => { const v = d.virksomheter.find((x) => x.navn === e.target.value); setF({ ...f, kundeNavn: e.target.value, sektor: f.sektor || v?.deler[0].sektor || '' }); }} /></Felt>
          <datalist id="wi-kundenavn">{d.virksomheter.map((v) => <option key={v.id} value={v.navn} />)}</datalist>
          <Felt etikett="Hva ble gjort" bred><input required maxLength={300} value={f.hva} onChange={(e) => setF({ ...f, hva: e.target.value })} /></Felt>
          <Felt etikett="Rolle"><input maxLength={100} value={f.rolle} onChange={(e) => setF({ ...f, rolle: e.target.value })} /></Felt>
          <Felt etikett="Fagområde"><select required value={f.sektor} onChange={(e) => setF({ ...f, sektor: e.target.value as InternSektor })}><option value="">Velg</option>{d.sektorer.map((s) => <option key={s} value={s}>{sektorInfo(s)!.navn}</option>)}</select></Felt>
          <Felt etikett="Fra år"><input {...aar} value={f.fra} onChange={(e) => setF({ ...f, fra: e.target.value })} /></Felt>
          <Felt etikett="Til år"><input {...aar} value={f.til} onChange={(e) => setF({ ...f, til: e.target.value })} /></Felt>
        </div>
        <fieldset className="wi-valg"><legend>Tjenester</legend>{d.tjenester.map((t) => <label key={t.id} className="bryter"><input type="checkbox" checked={tj.includes(t.id)} onChange={(e) => setTj(e.target.checked ? [...tj, t.id] : tj.filter((x) => x !== t.id))} /> {t.navn}</label>)}</fieldset>
        <Handling>{j && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm('Slette registreringen?') && (await lagre({ type: 'slettJobbet', r: hvem, id: j.id })).ok) lukk(); }}>Slett</button>}</Handling>
      </form>
    </Panel>
  );
}

// ---------- Finn team ----------
/** Adressen kan ha med kunde og salgsmulighet: kapasitet/team/<kunde>~<mulighet>. */
export function FinnTeam({ id }: { id: string }) {
  const { d } = useIntern();
  const [kundeId = '', mulighetId = ''] = id.split('~');
  return <Teamvalg key={id} start={d.virksomheter.find((v) => hoererTil(v, kundeId))} mulighet={mulighetId} />;
}
const UKER = [4, 8, 12];
function Teamvalg({ start, mulighet }: { start?: Virksomhet; mulighet: string }) {
  const { d } = useIntern();
  const alle = useErfaringer();
  const m = d.muligheter.find((x) => x.id === mulighet);
  const fagliste = useMemo(() => [...new Set(d.radgivere.flatMap((r) => r.fag || []))].sort(nb), [d]);
  const [kundetekst, setKundetekst] = useState(start?.navn || '');
  const [tjenester, setTj] = useState<string[]>(m?.tjenester.length ? m.tjenester : start?.aktuelle || []);
  const [fag, setFag] = useState<string[]>([]), [ordtekst, setOrd] = useState('');
  const [sektor, setSektor] = useState<InternSektor | ''>(m?.sektor || start?.deler[0].sektor || '');
  const [timerTekst, setTimer] = useState(''), [antall, setAntall] = useState(3), [fra, setFra] = useState(0), [uker, setUker] = useState(4);
  const [egne, setEgne] = useState<string[] | null>(null), [visAlle, setVisAlle] = useState(false);
  const kunde = d.virksomheter.find((v) => v.navn.toLowerCase() === kundetekst.trim().toLowerCase());
  const ukevalg = UKER.filter((n) => fra + n <= d.uker.length || n === 4), antallUker = Math.min(uker, d.uker.length - fra);
  const b: Behov = { kunde, tjenester, fag, sektor, ord: [...(kunde ? [] : [kundetekst]), ...ordtekst.split(',')].map((x) => x.trim()).filter((x) => x.length > 1), timer: Number(timerTekst.replace(',', '.')) || undefined, fra, uker: antallUker };
  const behov = behovsliste(b, d), harBehov = !!kunde || behov.length > 0;
  const k = harBehov ? finnKandidater(d, alle, b) : [];
  const valgt = (egne ?? foreslaTeam(k, behov.map((x) => x.id), antall)).filter((r) => d.radgivere.some((x) => x.id === r));
  const team = valgt.map((r) => k.find((x) => x.r.id === r)).filter((x): x is Kandidat => !!x);
  const uavklart = team.filter((x) => x.nokTid === null), liste = (l: string[]) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} og ${l[l.length - 1]}` : l[0]);
  const veksle = (r: string) => setEgne(valgt.includes(r) ? valgt.filter((x) => x !== r) : [...valgt, r]);
  // Nytt behov gir nytt forslag
  const endre = <T,>(sett: (v: T) => void) => (v: T) => { sett(v); setEgne(null); };
  const bytt = (l: string[], x: string) => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x]);
  const dekning = behov.map((x) => ({ ...x, hvem: team.filter((t) => t.dekker.includes(x.id)) }));
  const vunnet = m?.status === 'vunnet' && !m.prosjekt ? m.id : '';
  const tid = (x: Kandidat) => (x.ledig == null ? <span className="wi-uavklart">Kapasiteten er ikke avklart</span> : <span className={x.nokTid ? 'wi-gronn' : x.nokTid === null ? 'wi-uavklart' : 'wi-rod'}>{x.ledig === 0 ? 'Ingen ledig tid' : x.usikker ? `Inntil ${timer(x.ledig)} ledig per uke. Timer mangler på et oppdrag` : `${timer(x.ledig)} ledig per uke`}</span>);
  const rader = visAlle ? k : k.slice(0, 8);
  return (
    <>
      <Radgiverhode valgt="team" />
      {m && <p className="dempet">{m.navn}</p>}
      <div className="wi-finnteam">
        <form className="wi-behov" onSubmit={(e) => e.preventDefault()} aria-label="Behov">
          <Felt etikett="Kunde"><input list="wi-teamkunder" value={kundetekst} placeholder="Kunde eller prospekt" onChange={(e) => { const v = d.virksomheter.find((x) => x.navn === e.target.value); setKundetekst(e.target.value); setEgne(null); if (v && !sektor) setSektor(v.deler[0].sektor); }} /></Felt>
          <datalist id="wi-teamkunder">{d.virksomheter.map((v) => <option key={v.id} value={v.navn} />)}</datalist>
          {kundetekst.trim() && !kunde && <p className="dempet liten-tekst">Kunden står ikke i registeret. Navnet søkes opp i CV-ene.</p>}
          <fieldset className="wi-valg"><legend>Tjenester</legend>{d.tjenester.map((t) => <label key={t.id} className="bryter"><input type="checkbox" checked={tjenester.includes(t.id)} onChange={() => endre(setTj)(bytt(tjenester, t.id))} /> {t.navn}</label>)}</fieldset>
          {fagliste.length > 0 && <Felt etikett="Fag"><select value="" onChange={(e) => e.target.value && endre(setFag)(bytt(fag, e.target.value))}><option value="">Legg til fag</option>{fagliste.filter((x) => !fag.includes(x)).map((x) => <option key={x} value={x}>{x}</option>)}</select></Felt>}
          {fag.length > 0 && <p className="wi-merker">{fag.map((x) => <button type="button" key={x} className="wi-brikke" aria-label={`Fjern ${x}`} onClick={() => endre(setFag)(bytt(fag, x))}>{x} <span aria-hidden>×</span></button>)}</p>}
          <Felt etikett="Ord i erfaringen, med komma mellom"><input value={ordtekst} placeholder="havbruk, budsjett" onChange={(e) => endre(setOrd)(e.target.value)} /></Felt>
          <Felt etikett="Fagområde"><select value={sektor} onChange={(e) => endre(setSektor)(e.target.value as InternSektor | '')}><option value="">Alle</option>{INTERN_SEKTORER.map((s) => <option key={s.id} value={s.id}>{s.navn}</option>)}</select></Felt>
          <div className="wi-skjema">
            <Felt etikett="Fra uke"><select value={fra} onChange={(e) => { const n = Number(e.target.value); endre(setFra)(n); if (n + uker > d.uker.length) setUker(4); }}>{d.uker.slice(0, -3).map((u, i) => <option key={u} value={i}>Uke {ukenr(u)}, {datoKort(u)}</option>)}</select></Felt>
            <Felt etikett="Periode"><select value={uker} onChange={(e) => endre(setUker)(Number(e.target.value))}>{ukevalg.map((n) => <option key={n} value={n}>{n} uker</option>)}</select></Felt>
            <Felt etikett="Timer per uke, hver"><input inputMode="decimal" value={timerTekst} onChange={(e) => endre(setTimer)(e.target.value)} /></Felt>
            <Felt etikett="Antall i teamet"><select value={antall} onChange={(e) => endre(setAntall)(Number(e.target.value))}>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>Inntil {n}</option>)}</select></Felt>
          </div>
        </form>
        <div className="wi-teamsvar" aria-live="polite">
          {!harBehov ? <Tomt>Velg kunde, tjeneste, fag eller fagområde.</Tomt> : <>
            <Seksjon tittel={egne ? 'Valgt team' : 'Foreslått team'} hoyre={egne && <button className="lenkeknapp" onClick={() => setEgne(null)}>Tilbake til forslaget</button>}>
              {valgt.length ? <>
                <ul className="wi-teamrad">{valgt.map((r) => { const x = team.find((t) => t.r.id === r), p = d.radgivere.find((t) => t.id === r)!; return <li key={r}><a href={til('kapasitet', 'radgivere', r)}><Person t={r} str={64} navn={false} /><b>{p.fullt}</b></a>{p.tittel && <span className="dempet liten-tekst">{p.tittel}</span>}<span className="liten-tekst">{x && tid(x)}</span>{x && x.merknader.length > 0 && <span className="wi-bekreft">Mulig interessekonflikt</span>}</li>; })}</ul>
                {dekning.length > 0 && <ul className="wi-dekning">{dekning.map((x) => <li key={x.id} className={x.hvem.length ? undefined : 'mangler'}><b>{x.navn}</b><span>{x.hvem.length ? x.hvem.map((t) => t.r.navn).join(', ') : 'Ikke dekket'}</span></li>)}</ul>}
                {uavklart.length > 0 && <p className="wi-bekreft">Avklar kapasiteten med {liste(uavklart.map((x) => x.r.navn))} før teamet settes.</p>}
                <button className="knapp" onClick={() => ga('prosjekter', 'oppdrag', ['ny', kunde?.id || '', vunnet, valgt.join('+'), tjenester.join('+'), b.timer || '', fra ? d.uker[fra] : ''].join('~'))}>Opprett oppdrag med teamet</button>
              </> : <Tomt>{k.length ? k.some((x) => x.dokumentert) ? 'Ingen av dem som passer, har ledig tid i perioden. Velg fra listen under.' : 'Ingen har dokumentert erfaring med dette. Rådgiverne under kjenner kunden fra møter eller salg, eller vil jobbe med området.' : 'Ingen rådgivere er registrert med dette.'}</Tomt>}
            </Seksjon>
            {k.length > 0 && <Seksjon tittel="Rådgivere som passer">
              <ul className="wi-kandidater">{rader.map((x) => <li key={x.r.id} className={valgt.includes(x.r.id) ? 'valgt' : undefined}>
                <Person t={x.r.id} str={44} navn={false} />
                <div><a href={til('kapasitet', 'radgivere', x.r.id)}><b>{x.r.fullt}</b></a> <span className="liten-tekst">{tid(x)}</span>
                  <ul>{x.grunner.map((g) => <li key={g}>{g}</li>)}</ul>
                  {x.merknader.map((g) => <span key={g} className="wi-bekreft">{g}</span>)}</div>
                <button className="knapp knapp--sekundar" aria-pressed={valgt.includes(x.r.id)} aria-label={`${valgt.includes(x.r.id) ? 'Ta ut' : 'Velg'} ${x.r.fullt}`} onClick={() => veksle(x.r.id)}>{valgt.includes(x.r.id) ? 'Ta ut' : 'Velg'}</button>
              </li>)}</ul>
              {k.length > rader.length && <button className="lenkeknapp" onClick={() => setVisAlle(true)}>Vis alle {k.length}</button>}
            </Seksjon>}
          </>}
          {harBehov && <Relevante kunde={kunde} tjenester={tjenester} sektor={sektor} />}
          <Metode tittel="Slik lages forslaget">
            <p>Rekkefølgen følger faste regler. Dokumentert arbeid for kunden veier tyngst, deretter tjenester og fag etter registrert nivå, treff på ord, erfaring fra samme bransje og fagområde. Møter og salgsarbeid vises, men er ikke nok til å bli foreslått. Grunnene står på hver rådgiver.</p>
            <p>Teamet settes sammen så flest mulig av behovene er dekket. Rådgivere uten nok ledig tid foreslås ikke, men kan velges. Mangler det planlagte timer, er kapasiteten ikke avklart, og rådgiveren vises med merknad. Perioden er {datoKort(d.uker[fra])} til {datoKort(plussDager(d.uker[fra + antallUker - 1], 4))}.</p>
            <p>Forslaget bygger bare på det som er registrert. Mulige interessekonflikter er kunder i samme bransje og må vurderes av en rådgiver. Forslaget skal ikke brukes til å måle prestasjoner.</p>
          </Metode>
        </div>
      </div>
    </>
  );
}
/** Hvem hos oss som kjenner kunden. Brukes i kundeprofilen. */
export function Kundeteam({ v }: { v: Virksomhet }) {
  const alle = useErfaringer().filter((e) => hoererTil(v, e.v));
  const [ny, setNy] = useState(false);
  const hvem = [...new Set([...alle.filter(erArbeid), ...alle].map((e) => e.r))];
  return (
    <Seksjon tittel="Hvem kjenner kunden" stil={{ ikon: 'folk', farge: '#22709E' }} hoyre={<span className="seksjon-handlinger"><button className="lenkeknapp" onClick={() => setNy(true)}>Registrer erfaring</button><a href={til('kapasitet', 'team', v.id)}>Finn team</a></span>}>
      {hvem.length ? <ul className="wi-hvem">{hvem.map((r) => <li key={r}><Person t={r} lenke /><span><Erfaringer l={alle.filter((e) => e.r === r)} /></span></li>)}</ul> : <Tomt>Ingen erfaring med kunden er registrert.</Tomt>}
      {ny && <JobbetPanel kunde={v} lukk={() => setNy(false)} />}
    </Seksjon>
  );
}
