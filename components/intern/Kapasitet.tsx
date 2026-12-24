'use client';
// Kapasitet uke for uke og rådgiverprofiler. Tallene er planlagt arbeid, ikke målt arbeid.
import { Fragment, useRef, useState } from 'react';
import { Seksjon } from '../felles';
import { Metode } from '../Metode';
import { MineOppgaver } from './Oppgaver';
import { Dokumentvalg } from './Dokumentvalg';
import { lesCvbank, tjenesterFraFag, type CvPerson } from '@/lib/intern/cvbank';
import { helSetning } from '@/lib/tekst';
import { Kundeerfaringen, Radgiverhode } from './Team';
import { NIVAER, utsnitt } from '@/lib/intern/team';
import { NIVA_NAVN, plussDager, samlet, tilstrekkelig, STANDARD_TIMER, ukenr } from '@/lib/intern/kapasitet';
import { Segment } from '../felles';
import { INTERN_SEKTORER, type Niva, PROSJEKT_FARGE, PROSJEKT_STATUS, type Fravaer, type InternSektor, type Prosjekt, type Radgiver } from '@/lib/intern/typer';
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
  const [antall, setAntall] = useState<'4' | '12'>('4');
  const uker = d.uker.slice(0, Number(antall)), rader = d.kapasitet.map((k) => utsnitt(k, 0, uker.length));
  const med = rader.filter(tilstrekkelig).length;
  return (
    <>
      <div className="wi-hode"><h1>Kapasitet</h1><a className="knapp" href={til('prosjekter', 'oppdrag', 'ny')}>Planlegg oppdrag</a></div>
      <div className="wi-filtre"><Segment<'4' | '12'> etikett="Periode" verdi={antall} sett={setAntall} valg={[{ id: '4', navn: '4 uker' }, { id: '12', navn: '12 uker' }]} /></div>
      <p className="wi-tegn">{(['ledig', 'hoy', 'over'] as const).map((n) => <span key={n}><i className={n} />{NIVA_NAVN[n]}</span>)}<span><i className="usikker" />Ufullstendig registrering</span></p>
      <div className="tabell-rull"><table className={`pa-tabell wi-tabell wi-uker${antall === '12' ? ' lang' : ''}`}>
        <thead><tr><th>Rådgiver</th>{uker.map((u) => <th key={u}>Uke {ukenr(u)}<span className="dempet">{ukeTekst(u)}</span></th>)}</tr></thead>
        <tbody>
          {d.radgivere.map((r) => { const k = rader.find((x) => x.r === r.id)!; const vis = apen === r.id; return (
            <Fragment key={r.id}>
              <tr>
                <td><span className="wi-navn"><Person t={r.id} lenke />{k.uker.some((u) => u.oppdrag.length) && <button className="lenkeknapp" aria-expanded={vis} onClick={() => setApen(vis ? '' : r.id)}>{vis ? 'Skjul' : 'Oppdrag'}</button>}</span>{k.registrert && !tilstrekkelig(k) && <span className="wi-bekreft">Mangler timer på {Math.max(...k.uker.map((u) => u.mangler || 0)) === 1 ? 'et oppdrag' : 'flere oppdrag'}</span>}</td>
                {k.registrert ? k.uker.map((u) => <td key={u.uke}><Soyle andel={u.andel} etikett={r.navn} mangler={u.mangler} /></td>) : <td colSpan={uker.length} className="dempet">{k.uker.every((u) => !u.tilgjengelig) ? 'Borte i perioden' : 'Timer er ikke registrert'}</td>}
              </tr>
              {vis && <tr className="wi-detalj"><td className="dempet">Planlagt av tilgjengelig</td>{k.uker.map((u) => <td key={u.uke}><b>{timer(u.planlagt)} av {timer(u.tilgjengelig)}</b>{u.oppdrag.map((o, i) => <span key={i}>{o.navn}: {timer(o.timer)}</span>)}</td>)}</tr>}
            </Fragment>); })}
          {med > 0 && <tr className="wi-sum"><td>Samlet<span className="dempet liten-tekst wi-linje">{med} av {d.radgivere.length} rådgivere</span></td>{uker.map((u, i) => <td key={u}><Soyle andel={samlet(rader, i)} etikett="Samlet" /></td>)}</tr>}
        </tbody>
      </table></div>
      <p className="dempet">{med ? `Samlet belastning gjelder ${med} av ${d.radgivere.length} rådgivere.` : 'Samlet belastning vises når timer er planlagt på oppdragene.'}{med > 0 && med < d.radgivere.length && ' De andre har ikke registrert planlagte timer, eller mangler timer på et oppdrag. Kapasiteten deres er ikke avklart.'}</p>
      <UtenTimer />
      <Metode tittel="Slik beregnes kapasiteten">
        <p>Planlagte timer på oppdragene deles på tilgjengelig arbeidstid. Arbeidstiden er {STANDARD_TIMER.toLocaleString('nb-NO')} timer per uke når annet ikke er registrert, og reduseres for helligdager og registrert fravær. Oppdrag på pause og avsluttede oppdrag er ikke med.</p>
        <p>Høy belastning er fra 80 prosent, overbooket er over 100 prosent. Samlet belastning er summen av planlagte timer delt på summen av tilgjengelig arbeidstid for rådgiverne med planlagte timer på alle oppdragene sine. Manglende registrering regnes ikke som ledig tid. Mangler det timer på et oppdrag i uken, vises belastningen som et minstetall. Timeføring og fakturering ligger i Tripletex. Tallene viser planlagt arbeid og skal ikke brukes til å måle prestasjoner. Oppdrag i fagområder du ikke er logget inn på, vises uten navn.</p>
      </Metode>
    </>
  );
}

/** Pågående oppdrag der noen på teamet mangler planlagte timer. Timene føres rett i listen. */
function UtenTimer() {
  const { d } = useIntern();
  const l = d.prosjekter.filter((p) => p.status !== 'ferdig' && p.status !== 'pause' && (!p.slutt || p.slutt >= d.idag) && (!p.team.length || p.team.some((t) => !t.timer)));
  if (!l.length) return null;
  return (
    <Seksjon tittel={`Oppdrag uten planlagte timer (${l.length})`}>
      <ul className="wi-liste wi-timeforing">{l.map((p) => <Timeforing key={p.id} p={p} />)}</ul>
    </Seksjon>
  );
}
function Timeforing({ p }: { p: Prosjekt }) {
  const { d, lagre, lagrer } = useIntern();
  const [t, setT] = useState<Record<string, string>>({});
  const tall = (r: string, n: number) => { const x = Number((t[r] ?? '').replace(',', '.')); return t[r] && Number.isFinite(x) && x >= 0 ? x : n; };
  return (
    <li><form onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'prosjekt', prosjekt: { ...p, team: p.team.map((x) => ({ ...x, timer: tall(x.r, x.timer) })) } })).ok) setT({}); }}>
      <span><a href={til('prosjekter', 'oppdrag', p.id)}><b>{p.navn}</b></a>{p.kundeNavn && <span className="dempet liten-tekst wi-linje">{p.kundeNavn}</span>}</span>
      {p.team.length ? <span className="wi-timefelt">{p.team.map((x) => { const navn = finnR(d.radgivere, x.r)?.navn || x.r; return <label key={x.r}><span>{navn}</span><input inputMode="decimal" aria-label={`Timer per uke for ${navn} på ${p.navn}`} placeholder="Timer/uke" value={t[x.r] ?? (x.timer ? String(x.timer).replace('.', ',') : '')} onChange={(e) => setT({ ...t, [x.r]: e.target.value })} /></label>; })}</span> : <span className="dempet">Ingen på teamet</span>}
      {p.team.length > 0 && <button className="knapp knapp--sekundar" disabled={lagrer || !Object.values(t).some(Boolean)}>Lagre</button>}
    </form></li>
  );
}

/** Tittelen står allerede på kortet, så «… er rådgiver i Wergeland Apenes.» utelates når det kommer mer. */
const kortOmtale = (t: string) => helSetning(t.replace(/^[^.]{0,80} er (?:senior)?rådgiver i Wergeland Apenes\. (?=\S)/, ''), 330);

function Radgivere() {
  const { d } = useIntern();
  const [kompetanse, setKompetanse] = useState(''), [sektor, setSektor] = useState('');
  const sort = (l: string[]) => [...new Set(l)].sort((a, b) => a.localeCompare(b, 'nb'));
  const alleFag = sort(d.radgivere.flatMap((r) => r.fag || [])), tjenester = d.tjenester.filter((t) => d.radgivere.some((r) => r.kompetanse?.includes(t.id)));
  const vist = d.radgivere.filter((r) => (!kompetanse || r.kompetanse?.includes(kompetanse) || r.fag?.includes(kompetanse)) && (!sektor || [...r.team, ...(r.sektorer || [])].some((x) => x === sektor)));
  return (
    <>
      <Radgiverhode valgt="profiler" />
      <div className="wi-filtre">
        <label className="wi-filter"><span>Fagområde</span><select value={sektor} onChange={(e) => setSektor(e.target.value)}><option value="">Alle</option>{INTERN_SEKTORER.map((s) => <option key={s.id} value={s.id}>{s.navn}</option>)}</select></label>
        {alleFag.length + tjenester.length > 0 && <label className="wi-filter"><span>Fagkompetanse</span><select value={kompetanse} onChange={(e) => setKompetanse(e.target.value)}><option value="">Alle</option>{alleFag.map((f) => <option key={f} value={f}>{f}</option>)}{tjenester.length > 0 && <optgroup label="Tjenester">{tjenester.map((t) => <option key={t.id} value={t.id}>{t.navn}</option>)}</optgroup>}</select></label>}
      </div>
      {!vist.length && <Tomt>Ingen rådgivere er registrert med dette.</Tomt>}
      <div className="wi-radgivere">{vist.map((r) => (
        <a key={r.id} className="wi-radgiver" href={til('kapasitet', 'radgivere', r.id)}>
          <Person t={r.id} str={112} navn={false} />
          <span className="wi-radgiver-navn"><b>{r.fullt}</b>{r.tittel && <span className="dempet">{r.tittel}</span>}{!!r.bekreft?.length && <span className="wi-bekreft">Må bekreftes</span>}</span>
          {r.omtale && <span className="wi-omtale">{kortOmtale(r.omtale)}</span>}
          {!!r.fag?.length && <span className="wi-radgiver-fag">{r.fag.join(' · ')}</span>}
        </a>))}</div>
      <Metode><p>Titler, omtaler og fagkompetanse er hentet fra CV-banken og kan endres i profilen. «Må bekreftes» står der kildene er uenige.</p></Metode>
    </>
  );
}

const FELT = { tittel: 'tittel', omtale: 'omtale', fag: 'fagkompetanse', erfaring: 'erfaring', utdanning: 'utdanning', kundeerfaring: 'kundeerfaring', cv: 'lenke til CV' } as const;
/** Leser CV-banken i nettleseren og viser hva som fylles inn, før noe lagres. */
export function HentCv() {
  const { d, lagre, settFeil } = useIntern();
  const fil = useRef<HTMLInputElement>(null);
  const [cver, setCver] = useState<CvPerson[] | null>(null);
  const [erstatt, setErstatt] = useState(false);
  const [utelatt, setUtelatt] = useState<string[]>([]); // «navn|tjeneste» som ikke skal med
  const les = async (f?: File) => {
    if (!f) return;
    try {
      const { default: JSZip } = await import('jszip');
      const l = await lesCvbank(await JSZip.loadAsync(f).catch(() => { throw new Error('Kunne ikke lese filen. Velg CV-banken som PowerPoint-fil (.pptx).'); }));
      if (!l.length) throw new Error('Fant ingen CV-er i filen.');
      setErstatt(false); setUtelatt([]); setCver(l);
    } catch (e) { settFeil((e as Error).message); }
    finally { if (fil.current) fil.current.value = ''; }
  };
  const norm = (t: string) => t.toLowerCase().replace(/\s+/g, ' ').trim();
  const rader = (cver || []).map((c) => { const r = d.radgivere.find((x) => norm(x.fullt) === norm(c.navn)); const fylles = (Object.keys(FELT) as (keyof typeof FELT)[]).filter((k) => c[k]?.length && (erstatt || !(r?.[k]?.length || (k === 'kundeerfaring' && r?.kundeerfaringSkjult)))); const forslag = r && !r.kompetanse?.length ? tjenesterFraFag(c.fag).filter((t) => d.tjenester.some((x) => x.id === t)) : []; return { c, r, fylles, forslag, kompetanse: forslag.filter((t) => !utelatt.includes(`${c.navn}|${t}`)) }; });
  const med = rader.filter((x) => x.r && (x.fylles.length || x.kompetanse.length));
  return (
    <>
      <input ref={fil} type="file" accept=".pptx" hidden aria-label="CV-bank som PowerPoint-fil" onChange={(e) => les(e.target.files?.[0])} />
      <button className="knapp knapp--sekundar" onClick={() => fil.current?.click()}>Hent inn CV-bank</button>
      {cver && <Panel tittel="Hent inn CV-bank" lukk={() => setCver(null)}>
        <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'cvbank', erstatt, personer: med.map(({ c, r, kompetanse }) => ({ ...c, kompetanse, id: r!.id })) })).ok) setCver(null); }}>
          <ul className="wi-liste">{rader.map(({ c, r, fylles, forslag }) => <li key={c.navn}><b>{c.navn}</b>{c.tittel && `, ${c.tittel}`}<span className="dempet liten-tekst wi-linje">{!r ? 'Står ikke i rådgiverlisten og hentes ikke inn' : fylles.length ? `Fylles inn: ${fylles.map((k) => FELT[k]).join(', ')}` : forslag.length ? 'CV-en er registrert fra før' : 'Alt er registrert fra før'}</span>{forslag.length > 0 && <fieldset className="wi-valg"><legend>Tjenester ut fra fagkompetansen. Ta bort det som ikke stemmer.</legend>{forslag.map((t) => { const id = `${c.navn}|${t}`; return <label key={t} className="bryter"><input type="checkbox" checked={!utelatt.includes(id)} onChange={(e) => setUtelatt(e.target.checked ? utelatt.filter((x) => x !== id) : [...utelatt, id])} /> {d.tjenester.find((x) => x.id === t)!.navn}</label>; })}</fieldset>}{(r && r.tittel === c.tittel && !r.bekreft?.length ? [] : c.bekreft).map((b) => <span key={b} className="wi-bekreft">Må bekreftes. {b}</span>)}</li>)}</ul>
          <label className="bryter"><input type="checkbox" checked={erstatt} onChange={(e) => setErstatt(e.target.checked)} /> Erstatt det som er registrert fra før</label>
          <p className="dempet liten-tekst">Telefonnumre og e-postadresser hentes ikke inn. Tekst som navngir kunder, vises bare for dem som har tilgang til alle fagområdene.</p>
          <Handling />
        </form>
      </Panel>}
    </>
  );
}

function RadgiverProfil({ id }: { id: string }) {
  const { d } = useIntern();
  const [rediger, setRediger] = useState(false);
  const r = d.radgivere.find((x) => x.id === id);
  if (!r) return <Tomt>Fant ikke rådgiveren. <a href={til('kapasitet', 'radgivere')}>Alle rådgivere</a></Tomt>;
  const k = utsnitt(d.kapasitet.find((x) => x.r === r.id)!, 0, 4);
  const oppdrag = d.prosjekter.filter((p) => p.status !== 'ferdig' && (finnR(d.radgivere, p.ansvarlig)?.id === r.id || p.team.some((t) => t.r === r.id)));
  const leveranser = d.prosjekter.filter((p) => p.status !== 'ferdig').flatMap((p) => p.leveranser.filter((l) => !l.ferdig && finnR(d.radgivere, l.ansvarlig || p.ansvarlig)?.id === r.id).map((l) => ({ p, l }))).sort((a, b) => (a.l.dato || '9').localeCompare(b.l.dato || '9'));
  // Statusen gjelder fagområdet der rådgiveren er ansvarlig
  const ansvar = d.virksomheter.map((v) => ({ v, deler: v.deler.filter((x) => finnR(d.radgivere, x.ansvarlig)?.id === r.id) }));
  const kunder = ansvar.filter((x) => x.deler.some((y) => y.status === 'kunde')).map(({ v }) => ({ v, status: 'kunde' as const }));
  const salg = ansvar.filter((x) => !x.deler.some((y) => y.status === 'kunde')).flatMap(({ v, deler }) => { const x = deler.find((y) => y.fase && y.fase !== 'ikke-na'); return x ? [{ v, status: x.status }] : []; });
  const erfaringFra = (r.sektorer || []).filter((s) => !r.team.includes(s)), bekreft = r.bekreft || [];
  const fravaer = (r.fravaer || []).filter((f) => f.til >= d.idag);
  return (
    <>
      <p className="wi-tilbake"><a href={til('kapasitet', 'radgivere')}>Alle rådgivere</a></p>
      <div className="wi-hode"><div className="wi-profilhode"><Person t={r.id} str={72} navn={false} /><div><h1>{r.fullt}</h1>{r.tittel && <p>{r.tittel}</p>}</div></div>
        <span className="seksjon-handlinger">{r.cv && <a className="knapp knapp--sekundar" href={r.cv} target="_blank" rel="noreferrer">Fullstendig CV</a>}<button className="knapp" onClick={() => setRediger(true)}>Rediger profil</button></span></div>
      {bekreft.map((b) => <p key={b} className="wi-bekreft">Må bekreftes. {b}</p>)}
      {r.omtale && <p className="wi-ingress">{r.omtale}</p>}
      <div className="rutenett-2">
        <Seksjon tittel="Fagkompetanse" stil={{ ikon: 'skole', farge: '#5B4B8A' }}>
          {!!r.fag?.length && <ul className="wi-punkter">{r.fag.map((f) => <li key={f}>{f}{r.niva?.[f] && <span className="dempet"> ({NIVAER[r.niva[f]].toLowerCase()})</span>}</li>)}</ul>}
          {!r.fag?.length && !r.kompetanse?.length && <Tomt>Fagkompetanse er ikke registrert.</Tomt>}
          {r.kompetanse?.length ? <><h3>Tjenester</h3><p className="wi-merker">{r.kompetanse.map((t) => { const x = d.tjenester.find((y) => y.id === t); return x && <a key={t} href={til('tjenester', t)}><Merke tekst={r.niva?.[t] ? `${x.navn}: ${NIVAER[r.niva[t]].toLowerCase()}` : x.navn} farge={x.farge} /></a>; })}</p></> : null}
          {!!r.vil?.length && <><h3>Vil jobbe mer med</h3><p>{r.vil.map((t) => d.tjenester.find((y) => y.id === t)?.navn || t).join(', ')}</p></>}
          {erfaringFra.length > 0 && <><h3>Sektorerfaring</h3><p className="wi-merker">{erfaringFra.map((s) => <SektorMerke key={s} s={s} />)}</p></>}
        </Seksjon>
        <Seksjon tittel="Erfaring og utdanning" stil={{ ikon: 'koffert', farge: '#1F7A52' }}>
          <h3>Tidligere erfaring</h3>{r.erfaring ? <p className="wi-fritekst">{r.erfaring}</p> : <Tomt>Ikke registrert.</Tomt>}
          <h3>Utdanning</h3>{r.utdanning ? <p className="wi-fritekst">{r.utdanning}</p> : <Tomt>Ikke registrert.</Tomt>}
        </Seksjon>
      </div>
      <Kundeerfaringen r={r} />
      <div className="rutenett-2">
        <Seksjon tittel="Planlagt kapasitet" stil={{ ikon: 'graf', farge: '#22709E' }}>
          {k.registrert ? <ul className="wi-trinn">{k.uker.map((u) => <li key={u.uke}><div><span>Uke {ukenr(u.uke)}</span><Soyle andel={u.andel} mangler={u.mangler} /></div></li>)}</ul> : <Tomt>Kapasiteten er ikke avklart. Ingen timer er planlagt de neste fire ukene.</Tomt>}
          {k.registrert && !tilstrekkelig(k) && <p className="wi-bekreft">Belastningen kan være høyere. Det mangler planlagte timer på minst ett oppdrag.</p>}
          <p className="dempet liten-tekst">Arbeidstid {timer(r.timerUke ?? STANDARD_TIMER)} per uke{r.timerUke == null ? ' (standard)' : ''}.{fravaer.length > 0 && ` Fravær: ${fravaer.map((f) => (f.fra === f.til ? datoKort(f.fra) : `${datoKort(f.fra)}–${datoKort(f.til)}`)).join(', ')}.`}</p>
        </Seksjon>
        <Seksjon tittel="Pågående oppdrag" stil={{ ikon: 'liste', farge: '#1F7A52' }}>
          {oppdrag.length ? <ul className="wi-liste">{oppdrag.map((p) => { const t = p.team.find((x) => x.r === r.id); return <li key={p.id}><a href={til('prosjekter', 'oppdrag', p.id)}><b>{p.navn}</b></a> <Merke tekst={PROSJEKT_STATUS[p.status]} farge={PROSJEKT_FARGE[p.status]} /><span className="dempet liten-tekst">{[p.kundeNavn, t && `${timer(t.timer)} per uke`].filter(Boolean).join(' · ')}</span></li>; })}</ul> : <Tomt>Ingen oppdrag registrert.</Tomt>}
        </Seksjon>
      </div>
      <MineOppgaver r={r} />
      <>
        <Seksjon tittel="Kommende leveranser" stil={{ ikon: 'mal', farge: '#A35714' }}>
          {leveranser.length ? <ul className="wi-liste">{leveranser.map(({ p, l }) => <li key={l.id}><b>{datoKort(l.dato) || 'Uten dato'}</b> {l.tittel}<span className="dempet liten-tekst"><a href={til('prosjekter', 'oppdrag', p.id)}>{p.navn}</a></span></li>)}</ul> : <Tomt>Ingen leveranser registrert.</Tomt>}
        </Seksjon>
      </>
      <Seksjon tittel="Kunder og salg" stil={{ ikon: 'koffert', farge: '#22709E' }}>
        {kunder.length + salg.length ? <p className="wi-merker">{[...kunder, ...salg].map(({ v, status }) => <a key={v.id} className="wi-brikke" href={til('kunder', 'profil', v.id)}>{v.navn} <span className="dempet">{status ? STATUS_NAVN[status] : 'I salgsprosess'}</span></a>)}</p> : <Tomt>Ikke ansvarlig for noen virksomheter i fagområdene du er logget inn på.</Tomt>}
      </Seksjon>
      <Seksjon tittel="Fagdashbord" stil={{ ikon: 'lag', farge: '#5E5B55' }}>
        {r.team.length ? <p className="wi-merker">{INTERN_SEKTORER.filter((s) => r.team.includes(s.id)).map((s) => <a key={s.id} className="wi-brikke" href={s.sti}>{s.navn}</a>)}</p> : <Tomt>Står ikke i teamet for noen av fagdashbordene.</Tomt>}
        <p className="dempet liten-tekst">Teamene i fagdashbordene. Tilgangen styres av innloggingen.</p>
      </Seksjon>
      {rediger && <RadgiverPanel r={r} lukk={() => setRediger(false)} />}
    </>
  );
}

export function RadgiverPanel({ r, lukk }: { r?: Radgiver; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const [f, setF] = useState({ navn: r?.egen ? r.fullt : '', tittel: r?.tittel || '', timerUke: r?.timerUke != null ? String(r.timerUke) : '', erfaring: r?.erfaring || '', referanser: (r?.referanser || []).join('\n'), cv: r?.cv || '', omtale: r?.omtale || '', fag: (r?.fag || []).join('\n'), utdanning: r?.utdanning || '', kundeerfaring: r?.kundeerfaring || '', bekreftet: false });
  const [kompetanse, setK] = useState(r?.kompetanse || []);
  const [niva, setNiva] = useState<Record<string, Niva | undefined>>(r?.niva || {}), [vil, setVil] = useState(r?.vil || []);
  const [sektorer, setS] = useState<InternSektor[]>(r?.sektorer || r?.team || []);
  const [fravaer, setFr] = useState<Fravaer[]>(r?.fravaer || []);
  const fagliste = [...new Set(f.fag.split('\n').map((x) => x.trim()).filter(Boolean))];
  const nivaRad = (id: string, navn: string, paa: boolean) => <><select aria-label={`Nivå i ${navn}`} disabled={!paa} value={paa ? niva[id] || '' : ''} onChange={(e) => setNiva({ ...niva, [id]: (Number(e.target.value) || undefined) as Niva | undefined })}><option value="">Nivå ikke satt</option>{([1, 2, 3] as Niva[]).map((n) => <option key={n} value={n}>{NIVAER[n]}</option>)}</select><label className="bryter"><input type="checkbox" aria-label={`Vil jobbe mer med ${navn}`} checked={vil.includes(id)} onChange={(e) => setVil(veksle(vil, id, e.target.checked))} /> Vil mer</label></>;
  const veksle = <T,>(l: T[], x: T, paa: boolean) => (paa ? [...l, x] : l.filter((y) => y !== x));
  const send = (skjult = false) => lagre({ type: 'radgiver', radgiver: { id: r?.id, ...f, timerUke: f.timerUke.replace(',', '.'), referanser: f.referanser.split('\n'), fag: f.fag.split('\n'), kompetanse, niva, vil: vil.filter((x) => fagliste.includes(x) || d.tjenester.some((t) => t.id === x)), sektorer, fravaer, skjult } });
  return (
    <Panel tittel={r ? r.fullt : 'Ny rådgiver'} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); const x = await send(); if (x.ok) { lukk(); if (!r && x.id) ga('kapasitet', 'radgivere', x.id); } }}>
        <div className="wi-skjema">
          {(!r || r.egen) && <Felt etikett="Navn" bred><input required value={f.navn} onChange={(e) => setF({ ...f, navn: e.target.value })} /></Felt>}
          <Felt etikett="Stillingstittel"><input value={f.tittel} onChange={(e) => setF({ ...f, tittel: e.target.value })} /></Felt>
          <Felt etikett="Arbeidstid, timer per uke"><input inputMode="decimal" pattern="[0-9]+([.,][0-9]+)?" placeholder={STANDARD_TIMER.toLocaleString('nb-NO')} value={f.timerUke} onChange={(e) => setF({ ...f, timerUke: e.target.value })} /></Felt>
          <Dokumentvalg etikett="CV som lenke eller fil" navn="Lenke til CV" verdi={f.cv} sett={(cv) => setF((x) => ({ ...x, cv }))} />
        </div>
        {!!r?.bekreft?.length && <label className="bryter"><input type="checkbox" checked={f.bekreftet} onChange={(e) => setF({ ...f, bekreftet: e.target.checked })} /> <span>Bekreftet. {r.bekreft.join(' ')}</span></label>}
        <Felt etikett="Kort omtale" bred><textarea rows={3} value={f.omtale} onChange={(e) => setF({ ...f, omtale: e.target.value })} /></Felt>
        <Felt etikett="Fagkompetanse, ett område per linje" bred><textarea rows={4} value={f.fag} onChange={(e) => setF({ ...f, fag: e.target.value })} /></Felt>
        {fagliste.length > 0 && <fieldset className="wi-nivaer"><legend>Nivå og ønsker for fagene (valgfritt)</legend>{fagliste.map((x) => <div key={x}><span>{x}</span>{nivaRad(x, x, true)}</div>)}</fieldset>}
        <fieldset className="wi-nivaer"><legend>Tjenester rådgiveren kan levere. Nivå er valgfritt.</legend>{d.tjenester.map((t) => <div key={t.id}><label className="bryter"><input type="checkbox" checked={kompetanse.includes(t.id)} onChange={(e) => setK(veksle(kompetanse, t.id, e.target.checked))} /> {t.navn}</label>{nivaRad(t.id, t.navn, kompetanse.includes(t.id))}</div>)}</fieldset>
        <fieldset className="wi-valg"><legend>Sektorerfaring</legend>{INTERN_SEKTORER.map((s) => <label key={s.id} className="bryter"><input type="checkbox" checked={sektorer.includes(s.id)} onChange={(e) => setS(veksle(sektorer, s.id, e.target.checked))} /> {s.kort}</label>)}</fieldset>
        <Felt etikett="Tidligere erfaring" bred><textarea rows={3} value={f.erfaring} onChange={(e) => setF({ ...f, erfaring: e.target.value })} /></Felt>
        <Felt etikett="Utdanning" bred><textarea rows={3} value={f.utdanning} onChange={(e) => setF({ ...f, utdanning: e.target.value })} /></Felt>
        {!r?.kundeerfaringSkjult && <Felt etikett="Kundeerfaring (vises bare med tilgang til alle fagområdene)" bred><textarea rows={3} value={f.kundeerfaring} onChange={(e) => setF({ ...f, kundeerfaring: e.target.value })} /></Felt>}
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
