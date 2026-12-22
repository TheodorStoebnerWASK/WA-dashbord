'use client';
// Forsiden i WA Intern: fagdashbordene øverst, deretter byråets uke, egne oppgaver, salg og kapasitet. Alle sammendrag lenker til visningen de bygger på.
import { useEffect, useState, type CSSProperties } from 'react';
import { Seksjon, Segment } from '../felles';
import { omradeSti } from '../plattform/Topp';
import { Ikon, IkonFlis } from '../Ikon';
import { Metode } from '../Metode';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import { INTERN_SEKTORER, type InternSektor, type Radgiver } from '@/lib/intern/typer';
import type { Forslag, SakKort } from '@/lib/intern/politikk';
import { OPPGAVE_FARGE, OPPGAVE_NAVN } from '../visninger/ks/felles';
import { VLogo } from './Kunder';
import { sakSti, useForslag } from './Salg';
import { plussDager, samlet, ukenr } from '@/lib/intern/kapasitet';
import { apneTilbud, dagerTil, datoKort, finnR, frister, FRIST_STIL, kr, moterI, muligheterFor, oppgaveFor, omDager, Person, PIPELINE, salgslinjer, pst, Soyle, til, Tomt, useIntern, useMeg } from './felles';

export function FristListe({ liste, idag }: { liste: ReturnType<typeof frister>; idag: string }) {
  return (
    <ul className="wi-frister">
      {liste.map((f, i) => { const n = dagerTil(idag, f.dato); const s = FRIST_STIL[f.type]; return (
        <li key={i}><a href={f.href}>
          <IkonFlis ikon={s.ikon} farge={s.farge} str={32} />
          <span className="wi-frist-tekst"><span className="wi-type" style={{ color: s.farge }}>{f.type}</span><b>{f.hva}</b>{f.kunde && <span className="dempet liten-tekst">{f.kunde}</span>}</span>
          <span className="wi-frist-hvem">{f.hvem && <Person t={f.hvem} />}</span>
          <span className={`wi-frist-dato${n < 0 ? ' over' : ''}`}><b>{omDager(n)}</b><span className="dempet liten-tekst">{datoKort(f.dato)}</span></span>
        </a></li>); })}
    </ul>
  );
}

/** Bilder til fagkortene, lagt i public/omrade/<id>.jpg. Bare bilder vi har rett til å bruke, med kreditering. Uten bilde vises en flate i fagområdets farge. */
const FOTO: Partial<Record<InternSektor, { utsnitt?: string; kredit: string; url: string }>> = {};

/** De mest brukte sidene i hvert fagområde. Resten står i innholdslisten på områdets forside. */
const DIREKTE: Record<InternSektor, { navn: string; hash: string }[]> = {
  helse: [{ navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'EMA', hash: 'marked/kommer' }, { navn: 'Nye metoder', hash: 'marked/beslutning' }, { navn: 'Blå resept', hash: 'marked/blaresept' }, { navn: 'Markedsoversikt', hash: 'marked/markedsoversikt' }, { navn: 'Helsepolitikk', hash: 'politikk' }],
  maritim: [{ navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'Tidlige signaler', hash: 'kunder/signaler' }, { navn: 'Pitchliste', hash: 'kunder/kontakter' }, { navn: 'Markedsoversikt', hash: 'marked/selskaper' }, { navn: 'Anbud', hash: 'anbud' }, { navn: 'Maritim politikk', hash: 'politikk' }],
  kritisk: [{ navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'Aktuelt om selskapene', hash: 'kunder/kundeoversikt' }, { navn: 'Pitchliste', hash: 'kunder/kontakter' }, { navn: 'Markedsoversikt', hash: 'marked/selskaper' }, { navn: 'Anbud', hash: 'anbud' }, { navn: 'Politikk', hash: 'politikk' }],
  pa: [{ navn: 'Salgsmuligheter', hash: 'kunder/ovmuligheter' }, { navn: 'Politiske signaler', hash: 'kunder/ovsignaler' }, { navn: 'Pitchliste', hash: 'kunder/pselskaper' }, { navn: 'Min overvåking', hash: 'kunder/ovmin' }, { navn: 'Kundeoppfølging', hash: 'kunder/ovkunder' }, { navn: 'Politiske nyheter', hash: 'nyheter' }],
};

function Fagdashbord() {
  const { d } = useIntern();
  return (
    <section className="wi-fagkort" aria-label="Fagdashbord">
      {INTERN_SEKTORER.map((s) => { const har = d.sektorer.includes(s.id), href = har ? omradeSti(s.id) : `/login?til=${s.id}`; return (
        <article key={s.id} style={{ '--omr': s.farge } as CSSProperties}>
          <a className="wi-fagkort-topp" href={href}>
            {FOTO[s.id] ? <img src={`/omrade/${s.id}.jpg`} alt="" width={960} height={600} style={{ objectPosition: FOTO[s.id]!.utsnitt }} /> : <span className="wi-fagkort-flate"><Ikon navn={s.ikon} str={56} /></span>}
            <span className="wi-fagkort-tekst"><h2>{s.navn}</h2><span>{s.om}</span></span>
          </a>
          {har && <ul>{DIREKTE[s.id].map((x) => <li key={x.hash}><a href={`${s.sti}#${x.hash}`}>{x.navn}</a></li>)}</ul>}
          <a className="wi-fagkort-knapp" href={href}>{har ? 'Åpne fagdashbord' : 'Logg inn'}<span aria-hidden="true">→</span></a>
        </article>); })}
    </section>
  );
}

const FELLES: { navn: string; href: string; om: string }[] = [
  { navn: 'Kunder og salg', href: til('kunder'), om: 'Alle virksomheter på tvers av fagområdene, salgsprosess, oppfølging og møter' },
  { navn: 'Prosjekter', href: til('prosjekter'), om: 'Oppdrag, tilbud og leveranser' },
  { navn: 'Politikk', href: '/pa#oversikt', om: 'Stortinget, regjeringen, økonomi, opinion og lokalpolitikk' },
  { navn: 'Nyheter', href: til('nyheter'), om: 'Nyheter fra alle fagområdene' },
  { navn: 'Byrået', href: til('byraet'), om: 'Kapasitet, rådgivere, tjenester og ressurser' },
];
/** Hvordan plattformen henger sammen: det som er felles, og det som ligger i hvert fagområde. */
function Organisering() {
  const { d } = useIntern();
  return (
    <section className="wi-organisering" aria-label="Slik er plattformen organisert">
      <h2>Slik er plattformen organisert</h2>
      <div>
        <div>
          <h3>Felles for hele byrået</h3>
          <p>Ligger i menyen øverst.</p>
          <dl>{FELLES.filter((x) => x.navn !== 'Politikk' || d.sektorer.includes('pa')).map((x) => <div key={x.navn}><dt><a href={x.href}>{x.navn}</a></dt><dd>{x.om}</dd></div>)}</dl>
        </div>
        <div>
          <h3>Fire fagområder</h3>
          <p>Ligger på linjen under menyen. Hvert område har egen meny og egne salgsmuligheter, kunder, markedsdata og nyheter.</p>
          <dl>{INTERN_SEKTORER.map((s) => <div key={s.id}><dt><a href={d.sektorer.includes(s.id) ? omradeSti(s.id) : `/login?til=${s.id}`}>{s.navn}</a></dt><dd>{OMRADE_INNHOLD[s.id]}</dd></div>)}</dl>
        </div>
      </div>
      <p>Kunder og møter som registreres i et fagområde, vises også i det felles Kunder og salg.</p>
    </section>
  );
}
const OMRADE_INNHOLD: Record<InternSektor, string> = {
  helse: 'EMA, Nye metoder, blå resept, kliniske studier og helsepolitikk',
  maritim: 'Tidlige signaler, anbud og maritim politikk',
  kritisk: 'Aktuelt om selskapene, anbud og politikk for energi, samferdsel og beredskap',
  pa: 'Politiske signaler, overvåking og kundeoppfølging',
};

function Nokkeltall() {
  const { d } = useIntern();
  const kunder = d.virksomheter.filter((v) => v.status === 'kunde').length, tilbud = apneTilbud(d);
  const verdi = tilbud.reduce((a, x) => a + (x.verdi || 0), 0), utenVerdi = tilbud.filter((x) => x.verdi == null).length;
  const moter = moterI(d, d.uker[0], plussDager(d.uker[0], 6)).length;
  const registrert = d.kapasitet.filter((k) => k.registrert).length;
  const tall: { navn: string; tall?: string | number; hint?: string; href: string }[] = [
    { navn: 'Aktive kunder', tall: kunder, href: til('kunder', 'register', 'kunde') },
    { navn: 'Åpne tilbud', tall: tilbud.length, hint: verdi ? `${kr(verdi)}${utenVerdi ? `, ${utenVerdi} uten verdi` : ''}` : undefined, href: til('prosjekter', 'tilbud') },
    { navn: 'Kundemøter', tall: moter, href: til('kunder', 'moter') },
    { navn: 'Planlagt kapasitet', tall: registrert ? pst(samlet(d.kapasitet, 0)) : undefined, hint: registrert ? `${registrert} av ${d.radgivere.length} rådgivere` : undefined, href: til('kapasitet') },
  ];
  return <Seksjon tittel="Byrået denne uken" hoyre={<span className="dempet">Uke {ukenr(d.idag)}</span>}><div className="wi-nokkel">{tall.map((x) => <a key={x.navn} href={x.href}>{x.tall == null ? <b className="mangler">Ikke registrert</b> : <b>{x.tall}</b>}<span>{x.navn}{x.hint && <small>{x.hint}</small>}</span></a>)}</div></Seksjon>;
}

const bilder = INTERN_SEKTORER.filter((s) => FOTO[s.id]);
const MAKS = 5;
export function Oversikt() {
  const { d } = useIntern();
  const meg = useMeg();
  const [alle, setAlle] = useState(false);
  const fr = frister(d);
  const dato = new Date(d.idag + 'T12:00').toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="wi-forside">
      <div className="wi-identitet"><h1>WA Intern</h1><p>{dato[0].toUpperCase() + dato.slice(1)}</p></div>
      <Organisering />
      <Fagdashbord />
      <Nokkeltall />
      <div className="rutenett-2">
        <MineOppgaver r={finnR(d.radgivere, meg)} fr={fr} />
        <Seksjon tittel="Kommende frister" hoyre={<span className="dempet">Neste tre uker</span>}>
          {fr.length ? <>
            <FristListe liste={alle ? fr : fr.slice(0, MAKS)} idag={d.idag} />
            {fr.length > MAKS && <button className="lenkeknapp" onClick={() => setAlle(!alle)}>{alle ? 'Vis færre' : `Vis alle ${fr.length}`}</button>}
          </> : <Tomt>Ingen frister de neste tre ukene.</Tomt>}
        </Seksjon>
      </div>
      <div className="rutenett-2">
        <Salgsarbeid />
        <NyeMuligheter />
      </div>
      <div className="rutenett-2 wi-siste">
        <KundeNytt />
        <Kapasitetsbilde />
      </div>
      <nav className="wi-snarveier" aria-label="Snarveier">
        <a href={til('tjenester')}>Tjenesteoversikt</a><a href={til('ressurser', 'casebank')}>Casebank</a><a href={til('ressurser', 'tilbud')}>Salgspresentasjoner</a><a href={til('ressurser', 'arendalsuka')}>Arendalsuka</a>
      </nav>
      <Metode tittel={bilder.length ? 'Om tallene og bildene' : 'Om tallene'}>
        <p>Kunder, salg og møter hentes fra kunderegistrene i fagområdene du er logget inn på. En virksomhet telles én gang, også når den står i flere fagområder. I oversikten per fagområde telles den i hvert av dem.</p>
        <p>Åpne tilbud er salgsmuligheter og virksomheter i fasen «Tilbud sendt» eller med kommende tilbudsfrist. Kapasitet er planlagte timer på oppdragene delt på tilgjengelig arbeidstid, uten helligdager og fravær. Rådgivere uten registrert arbeidstid eller oppdrag er ikke med i prosenten.</p>
        <p>Frister gjelder de neste tre ukene. Leveranser og oppfølginger som er passert, blir stående i 30 dager.</p>
        {bilder.length > 0 && <p>Bilder: {bilder.map((s, i) => <span key={s.id}>{i > 0 && ' · '}<a href={FOTO[s.id]!.url} target="_blank" rel="noreferrer">{s.navn}</a>: {FOTO[s.id]!.kredit}</span>)}.</p>}
      </Metode>
    </div>
  );
}

/** Salgsfasene, og hvor mange kunder hvert fagområde har registrert. */
function Salgsarbeid() {
  const { d } = useIntern();
  const [omrade, setOmrade] = useState('');
  const linjer = salgslinjer(d).filter((l) => !omrade || (l.omrader as string[]).includes(omrade));
  const antall = PIPELINE.map((f) => linjer.filter((l) => l.fase === f).length), maks = Math.max(1, ...antall);
  const kunder = (s: InternSektor) => {
    if (!d.sektorer.includes(s)) return 'Ikke tilgjengelig';
    if (d.mangler.includes(s)) return 'Kunne ikke leses';
    const n = d.virksomheter.filter((v) => v.deler.some((x) => x.sektor === s && x.status === 'kunde')).length;
    return n ? `${n} ${n === 1 ? 'kunde' : 'kunder'}` : 'Ingen registrerte kunder';
  };
  return (
    <Seksjon tittel="Salgsarbeid" hoyre={<a href={til('kunder', 'salg', ...(omrade ? [omrade] : []))}>Salgsprosessen</a>}>
      {d.sektorer.length > 1 && <Segment etikett="Fagområde" verdi={omrade} sett={setOmrade} valg={[{ id: '', navn: 'Alle' }, ...INTERN_SEKTORER.filter((s) => d.sektorer.includes(s.id)).map((s) => ({ id: s.id as string, navn: s.kort }))]} />}
      {antall.some(Boolean) ? <ul className="wi-trinn">
        {PIPELINE.map((f, i) => <li key={f}><a href={til('kunder', 'salg', `${omrade}~${f}`)}><span>{FASE_NAVN[f]}</span><span className="wi-spor"><span className="wi-fyll" style={{ width: `${(antall[i] / maks) * 100}%`, background: FASE_FARGE[f] }} /></span><b>{antall[i]}</b></a></li>)}
      </ul> : <Tomt>Ingen virksomheter i salgsprosess.</Tomt>}
      <ul className="wi-omradetall">{INTERN_SEKTORER.filter((s) => !omrade || s.id === omrade).map((s) => { const t = kunder(s.id); return <li key={s.id}><b>{s.kort}</b>{d.sektorer.includes(s.id) && !d.mangler.includes(s.id) ? <a href={til('kunder', 'register', s.id)}>{t}</a> : <span className="dempet">{t}</span>}</li>; })}</ul>
    </Seksjon>
  );
}

const UKE = ['Denne uken', 'Neste uke', 'Om to uker', 'Om tre uker'];
/** Vises først når noen har registrert timer. */
function Kapasitetsbilde() {
  const { d } = useIntern();
  if (!d.kapasitet.some((k) => k.registrert)) return null;
  return (
    <Seksjon tittel="Kapasitet" hoyre={<a href={til('kapasitet')}>Alle rådgivere</a>}>
      <ul className="wi-trinn">{d.uker.map((u, i) => <li key={u}><a href={til('kapasitet')}><span>{UKE[i]}</span><Soyle andel={samlet(d.kapasitet, i)} etikett={UKE[i]} /></a></li>)}</ul>
    </Seksjon>
  );
}

/** Det rådgiveren selv skal gjøre: egne frister, og egne virksomheter som trenger oppfølging uten at det er satt dato. */
function MineOppgaver({ r, fr }: { r?: Radgiver; fr: ReturnType<typeof frister> }) {
  const { d } = useIntern();
  const [alle, setAlle] = useState(false);
  if (!r) return <Seksjon tittel="Mine oppgaver"><Tomt>Velg navnet ditt øverst på siden for å se oppgavene dine.</Tomt></Seksjon>;
  const erMin = (t?: string) => finnR(d.radgivere, t)?.id === r.id;
  const egne = fr.filter((f) => erMin(f.hvem));
  const uten = d.virksomheter.filter((v) => v.ansvarlige.some(erMin) && !egne.some((f) => f.href === til('kunder', 'profil', v.id)))
    .map((v) => ({ v, o: oppgaveFor(v, d.idag) })).filter((x) => x.o).sort((a, b) => a.o!.prio - b.o!.prio);
  const n = egne.length + uten.length, vis = alle ? n : MAKS;
  const apne = d.virksomheter.flatMap((v) => muligheterFor(d, v)).filter((m) => m.status === 'apen' && erMin(m.ansvarlig)).length;
  const visUten = uten.slice(0, Math.max(0, vis - egne.length));
  return (
    <Seksjon tittel="Mine oppgaver" hoyre={<span className="seksjon-handlinger">{apne > 0 && <a href={til('kunder', 'muligheter')}>{apne} {apne === 1 ? 'åpen salgsmulighet' : 'åpne salgsmuligheter'}</a>}<a href={til('kapasitet', 'radgivere', r.id)}>Min profil</a></span>}>
      {n ? <>
        {egne.length > 0 && <FristListe liste={egne.slice(0, vis)} idag={d.idag} />}
        {visUten.length > 0 && <ul className="wi-frister">{visUten.map(({ v, o }) => <li key={v.id}><a href={til('kunder', 'profil', v.id)}><VLogo v={v} str={32} /><span className="wi-frist-tekst"><span className="wi-type" style={{ color: OPPGAVE_FARGE[o!.type] }}>{OPPGAVE_NAVN[o!.type]}</span><b>{v.navn}</b><span className="dempet liten-tekst">{o!.tekst}</span></span></a></li>)}</ul>}
        {n > MAKS && <button className="lenkeknapp" onClick={() => setAlle(!alle)}>{alle ? 'Vis færre' : `Vis alle ${n}`}</button>}
      </> : <Tomt>Ingen oppgaver nå.</Tomt>}
    </Seksjon>
  );
}

const venter = <p className="dempet"><span className="spinner" /> Henter …</p>, feilet = <p className="dempet">Kunne ikke hente opplysningene. Last siden på nytt.</p>;
const utenTilgang = <Tomt>Vises når du er logget inn på WA Public Affairs eller WA Maritim.</Tomt>;
function NyeMuligheter() {
  const { svar, feil } = useForslag('');
  return (
    <Seksjon tittel="Nye salgsmuligheter" hoyre={<a href={til('kunder', 'muligheter', 'nye')}>{svar?.antall ? `Alle ${svar.antall}` : 'Alle'}</a>}>
      {feil ? feilet : !svar ? venter : !svar.tilgang ? utenTilgang : svar.liste.length ? <ul className="wi-liste">{enPerSak(svar.liste).slice(0, MAKS).map(({ f, flere }) => <li key={f.id}><a className="wi-navn" href={til('kunder', 'profil', f.orgnr)}><VLogo v={f} str={28} /><b>{f.navn}</b></a><span className="dempet liten-tekst">{f.sak.tittel}{flere > 0 && `. Gjelder også ${flere} ${flere === 1 ? 'annen virksomhet' : 'andre virksomheter'}.`}</span></li>)}</ul> : <Tomt>Ingen nye forslag.</Tomt>}
    </Seksjon>
  );
}
/** Samme sak gir ofte flere forslag. Forsiden viser den første virksomheten og hvor mange saken ellers gjelder. */
function enPerSak(l: Forslag[]) {
  const per = new Map<string, { f: Forslag; flere: number }>();
  for (const f of l) { const x = per.get(f.sak.id); if (x) x.flere++; else per.set(f.sak.id, { f, flere: 0 }); }
  return [...per.values()];
}
function KundeNytt() {
  const { d } = useIntern();
  const [s, setS] = useState<{ tilgang: boolean; liste: { sak: SakKort; kunder: { id: string; navn: string; logo?: string }[] }[] } | null | undefined>(undefined);
  useEffect(() => { let av = false; fetch('/api/intern/forslag?del=kunder').then((r) => (r.ok ? r.json() : null)).then((x) => { if (!av) setS(x); }).catch(() => { if (!av) setS(null); }); return () => { av = true; }; }, []);
  if (s && !s.liste.length) return null; // uten tilgang eller nye saker tar den ikke plass på forsiden
  return (
    <Seksjon tittel="Nytt for kundene" hoyre={<span className="dempet liten-tekst">Siste 30 dager</span>}>
      {s === undefined ? venter : s === null ? feilet : <ul className="wi-liste">{s.liste.slice(0, 4).map((x) => <li key={x.sak.id}><a href={sakSti(d.sektorer, x.sak.id)}><b>{x.sak.tittel}</b></a><span className="wi-merker liten-tekst">{x.kunder.slice(0, 3).map((k) => <a key={k.id} className="wi-navn" href={til('kunder', 'profil', k.id)}><VLogo v={k} str={18} />{k.navn}</a>)}{x.kunder.length > 3 && <span className="dempet">og {x.kunder.length - 3} til</span>}</span></li>)}</ul>}
    </Seksjon>
  );
}
