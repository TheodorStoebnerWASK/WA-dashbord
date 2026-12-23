'use client';
// Forsiden i WA Intern: fagdashbordene øverst, deretter byråets uke, egne oppgaver, salg og kapasitet. Alle sammendrag lenker til visningen de bygger på.
import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { Seksjon, Segment } from '../felles';
import { IkonFlis } from '../Ikon';
import { Metode } from '../Metode';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import { INTERN_SEKTORER, type InternSektor, type Radgiver, type Salgsmulighet, type Virksomhet } from '@/lib/intern/typer';
import type { SakKort } from '@/lib/intern/politikk';
import { OPPGAVE_FARGE, OPPGAVE_NAVN } from '../visninger/ks/felles';
import { NesteStegPanel, VLogo } from './Kunder';
import { sakSti } from './Salg';
import { plussDager, samlet, ukenr } from '@/lib/intern/kapasitet';
import { apneTilbud, dagerTil, datoKort, finnR, frister, lenkeUtvalg, type Frist, FRIST_STIL, kr, moterI, muligheterFor, oppgaveFor, omDager, Person, PIPELINE, pst, Soyle, til, Tomt, useIntern, useMeg } from './felles';

/** «neste» gir en knapp for å registrere neste steg ved frister som gjelder en virksomhet eller salgsmulighet. */
export function FristListe({ liste, idag, neste }: { liste: Frist[]; idag: string; neste?: (x: Oppfolging) => void }) {
  return (
    <ul className="wi-frister">
      {liste.map((f, i) => { const n = dagerTil(idag, f.dato); const s = FRIST_STIL[f.type]; return (
        <li key={i} className={neste ? 'med-handling' : undefined}><a href={f.href}>
          <IkonFlis ikon={s.ikon} farge={s.farge} str={32} />
          <span className="wi-frist-tekst"><span className="wi-type" style={{ color: s.farge }}>{f.type}</span><b>{f.hva}</b>{f.kunde && <span className="dempet liten-tekst">{f.kunde}</span>}</span>
          <span className="wi-frist-hvem">{f.hvem && !neste && <Person t={f.hvem} />}</span>
          <span className={`wi-frist-dato${n < 0 ? ' over' : ''}`}><b>{omDager(n)}</b><span className="dempet liten-tekst">{datoKort(f.dato)}</span></span>
        </a>{neste && f.v && <NesteKnapp navn={f.hva} apne={() => neste({ v: f.v!, m: f.m })} />}</li>); })}
    </ul>
  );
}
type Oppfolging = { v: Virksomhet; m?: Salgsmulighet };
const NesteKnapp = ({ navn, apne }: { navn: string; apne: () => void }) => <button className="wi-neste" aria-label={`Registrer neste steg for ${navn}`} onClick={apne}>Neste steg</button>;
/** De første i listen, med mulighet for å vise resten. */
function Flere<T>({ alle, vis }: { alle: T[]; vis: (l: T[]) => ReactNode }) {
  const [apen, setApen] = useState(false);
  return <>{vis(apen ? alle : alle.slice(0, MAKS))}{alle.length > MAKS && <button className="lenkeknapp" onClick={() => setApen(!apen)}>{apen ? 'Vis færre' : `Vis alle ${alle.length}`}</button>}</>;
}

/** De viktigste sidene i hvert fagområde, høyst fire. Resten står i områdets egen meny. Bildene ligger i public/omrade/<id>.jpg. */
const DIREKTE: Record<InternSektor, { navn: string; hash: string }[]> = {
  helse: [{ navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'EMA', hash: 'marked/kommer' }, { navn: 'Nye metoder', hash: 'marked/beslutning' }, { navn: 'Markedsoversikt', hash: 'marked/markedsoversikt' }],
  maritim: [{ navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'Tidlige signaler', hash: 'kunder/signaler' }, { navn: 'Anbud', hash: 'anbud' }, { navn: 'Markedsoversikt', hash: 'marked/selskaper' }],
  kritisk: [{ navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'Pitchliste', hash: 'kunder/kontakter' }, { navn: 'Anbud', hash: 'anbud' }, { navn: 'Markedsoversikt', hash: 'marked/selskaper' }],
  pa: [{ navn: 'Salgsmuligheter', hash: 'signaler/ovmuligheter' }, { navn: 'Politiske signaler', hash: 'signaler/ovsignaler' }, { navn: 'Min overvåking', hash: 'signaler/ovmin' }, { navn: 'Marked', hash: 'marked' }],
};

/** Hele kortet åpner fagdashbordet: lenken på knappen dekker kortet, og snarveiene ligger over den. */
function Fagdashbord() {
  const { d } = useIntern();
  return (
    <section className="wi-fagkort" aria-label="Fagdashbord">
      {INTERN_SEKTORER.map((s) => { const har = d.sektorer.includes(s.id); return (
        <article key={s.id} style={{ '--omr': s.farge } as CSSProperties}>
          <img src={`/omrade/${s.id}.jpg`} alt="" width={960} height={600} />
          <div className="wi-fagkort-tekst"><h2>{s.navn}</h2><span>{s.om}</span></div>
          {har && <ul>{DIREKTE[s.id].map((x) => <li key={x.hash}><a href={`${s.sti}#${x.hash}`}>{x.navn}</a></li>)}</ul>}
          <a className="wi-fagkort-knapp" href={har ? s.sti : `/login?til=${s.id}`} aria-label={har ? `Åpne ${s.navn}` : `Logg inn på ${s.navn}`}>{har ? 'Åpne fagdashbord' : 'Logg inn'}<span aria-hidden="true">→</span></a>
        </article>); })}
    </section>
  );
}

const SNARVEIER: { navn: string; href: string }[] = [
  { navn: 'Tjenesteoversikt', href: til('tjenester') }, { navn: 'Casebank', href: til('ressurser', 'casebank') }, { navn: 'Salgspresentasjoner', href: til('ressurser', 'tilbud') },
  { navn: 'Rådgivere', href: til('kapasitet', 'radgivere') }, { navn: 'Kapasitet', href: til('kapasitet', 'uker') }, { navn: 'Arendalsuka 2027', href: til('arendalsuka') },
];

function Nokkeltall() {
  const { d } = useIntern();
  const kunder = d.virksomheter.filter((v) => v.status === 'kunde').length, tilbud = apneTilbud(d);
  const verdi = tilbud.reduce((a, x) => a + (x.verdi || 0), 0), utenVerdi = tilbud.filter((x) => x.verdi == null).length;
  const moter = moterI(d, d.uker[0], plussDager(d.uker[0], 6)).length;
  const registrert = d.kapasitet.filter((k) => k.registrert).length;
  const tall: { navn: string; tall?: string | number; hint?: string; href: string }[] = [
    { navn: 'Aktive kunder', tall: kunder, href: til('kunder', 'register', 'kunde') },
    { navn: 'Åpne tilbud', tall: tilbud.length, hint: verdi ? `${kr(verdi)}${utenVerdi ? `, ${utenVerdi} uten verdi` : ''}` : undefined, href: til('kunder', 'salg', '~tilbud') },
    { navn: 'Kundemøter', tall: moter, href: til('kunder', 'moter') },
    { navn: 'Planlagt kapasitet', tall: registrert ? pst(samlet(d.kapasitet, 0)) : undefined, hint: registrert ? `${registrert} av ${d.radgivere.length} rådgivere` : undefined, href: til('kapasitet') },
  ];
  return <Seksjon tittel="Byrået denne uken" hoyre={<span className="dempet">Uke {ukenr(d.idag)}</span>}><div className="wi-nokkel">{tall.map((x) => <a key={x.navn} href={x.href}>{x.tall == null ? <b className="mangler">Ikke registrert</b> : <b>{x.tall}</b>}<span>{x.navn}{x.hint && <small>{x.hint}</small>}</span></a>)}</div></Seksjon>;
}

const MAKS = 5;
export function Oversikt() {
  const { d } = useIntern();
  const meg = useMeg();
  const fr = frister(d), forfalt = fr.filter((f) => f.dato < d.idag), kommende = fr.filter((f) => f.dato >= d.idag);
  const dato = new Date(d.idag + 'T12:00').toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <div className="wi-forside">
      <div className="wi-identitet"><h1>WA Intern</h1><p>{dato[0].toUpperCase() + dato.slice(1)}</p></div>
      <Fagdashbord />
      <Nokkeltall />
      <div className="rutenett-2">
        <MineOppgaver r={finnR(d.radgivere, meg)} fr={fr} />
        <div>
          {forfalt.length > 0 && <Seksjon tittel="Forfalte oppfølginger" hoyre={<span className="wi-rod">{forfalt.length} forfalt</span>}><Flere alle={forfalt} vis={(l) => <FristListe liste={l} idag={d.idag} />} /></Seksjon>}
          <Seksjon tittel="Kommende frister" hoyre={<span className="dempet">Neste tre uker</span>}>
            {kommende.length ? <Flere alle={kommende} vis={(l) => <FristListe liste={l} idag={d.idag} />} /> : <Tomt>Ingen frister de neste tre ukene.</Tomt>}
          </Seksjon>
        </div>
      </div>
      <div className="rutenett-2">
        <Salgsarbeid />
        <NyeMuligheter />
      </div>
      <Seksjon tittel="Snarveier"><nav className="wi-snarveier" aria-label="Snarveier">{SNARVEIER.map((x) => <a key={x.navn} href={x.href}>{x.navn}</a>)}</nav></Seksjon>
      <div className="rutenett-2 wi-siste">
        <KundeNytt />
        <Kapasitetsbilde />
      </div>
      <Metode tittel="Om tallene">
        <p>Kunder, salg og møter hentes fra kunderegistrene i fagområdene du er logget inn på. En virksomhet telles én gang, også når den står i flere fagområder. I oversikten per fagområde telles den i hvert av dem.</p>
        <p>Åpne tilbud er salgsmuligheter og virksomheter i fasen «Tilbud sendt» eller med kommende tilbudsfrist. Kapasitet er planlagte timer på oppdragene delt på tilgjengelig arbeidstid, uten helligdager og fravær. Rådgivere uten registrerte timer er ikke med i prosenten.</p>
        <p>Frister gjelder de neste tre ukene. Leveranser og oppfølginger som er passert, blir stående som forfalt til de er ferdige eller har fått ny dato.</p>
        <p>Oppdateringer om kundene er politiske saker med dokumentert eller sannsynlig kobling, og nyheter der kunden er omtalt.</p>
      </Metode>
    </div>
  );
}

/** Salgsfasene, og hvor mange kunder hvert fagområde har registrert. */
function Salgsarbeid() {
  const { d } = useIntern();
  const [omrade, setOmrade] = useState('');
  // Samme telling som i Salgsoversikten: én per virksomhet og fagområde
  const deler = d.virksomheter.flatMap((v) => v.deler).filter((x) => !omrade || x.sektor === omrade);
  const antall = PIPELINE.map((f) => deler.filter((x) => x.utvalg.includes(f)).length), maks = Math.max(1, ...antall);
  const kunder = (s: InternSektor) => {
    if (!d.sektorer.includes(s)) return 'Ikke tilgjengelig';
    if (d.mangler.includes(s)) return 'Kunne ikke leses';
    const n = d.virksomheter.filter((v) => v.deler.some((x) => x.sektor === s && x.status === 'kunde')).length;
    return n ? `${n} ${n === 1 ? 'kunde' : 'kunder'}` : 'Ingen registrerte kunder';
  };
  return (
    <Seksjon tittel="Salgsarbeid" hoyre={<a href={til('kunder', 'salg', ...(omrade ? [omrade] : []))}>Salgsoversikt</a>}>
      {d.sektorer.length > 1 && <Segment etikett="Fagområde" verdi={omrade} sett={setOmrade} valg={[{ id: '', navn: 'Alle' }, ...INTERN_SEKTORER.filter((s) => d.sektorer.includes(s.id)).map((s) => ({ id: s.id as string, navn: s.kort }))]} />}
      {antall.some(Boolean) ? <ul className="wi-trinn">
        {PIPELINE.map((f, i) => <li key={f}><a href={omrade ? lenkeUtvalg(omrade as InternSektor, f) : til('kunder', 'salg')}><span>{FASE_NAVN[f]}</span><span className="wi-spor"><span className="wi-fyll" style={{ width: `${(antall[i] / maks) * 100}%`, background: FASE_FARGE[f] }} /></span><b>{antall[i]}</b></a></li>)}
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

/** Det rådgiveren selv skal gjøre: forfalt, kommende, og egne virksomheter som trenger oppfølging uten at det er satt dato. */
function MineOppgaver({ r, fr }: { r?: Radgiver; fr: Frist[] }) {
  const { d } = useIntern();
  const [neste, setNeste] = useState<Oppfolging | null>(null);
  if (!r) return <Seksjon tittel="Mine oppgaver"><Tomt>Velg navnet ditt i brukermenyen øverst til høyre for å se oppgavene dine.</Tomt></Seksjon>;
  const erMin = (t?: string) => finnR(d.radgivere, t)?.id === r.id;
  const egne = fr.filter((f) => erMin(f.hvem)), forfalt = egne.filter((f) => f.dato < d.idag), kommende = egne.filter((f) => f.dato >= d.idag);
  const uten = d.virksomheter.filter((v) => v.ansvarlige.some(erMin) && !egne.some((f) => f.v?.id === v.id))
    .map((v) => ({ v, o: oppgaveFor(v, d.idag) })).filter((x) => x.o).sort((a, b) => a.o!.prio - b.o!.prio);
  const apne = d.virksomheter.flatMap((v) => muligheterFor(d, v)).filter((m) => m.status === 'apen' && erMin(m.ansvarlig)).length;
  return (
    <Seksjon tittel="Mine oppgaver" hoyre={<span className="seksjon-handlinger">{apne > 0 && <a href={til('kunder', 'salg', '~muligheter')}>{apne} {apne === 1 ? 'åpen salgsmulighet' : 'åpne salgsmuligheter'}</a>}<a href={til('kapasitet', 'radgivere', r.id)}>Min profil</a></span>}>
      {!egne.length && !uten.length && <Tomt>Ingen oppgaver nå.</Tomt>}
      {forfalt.length > 0 && <><h3 className="wi-rod">Forfalt</h3><Flere alle={forfalt} vis={(l) => <FristListe liste={l} idag={d.idag} neste={setNeste} />} /></>}
      {kommende.length > 0 && <><h3>Kommende</h3><Flere alle={kommende} vis={(l) => <FristListe liste={l} idag={d.idag} neste={setNeste} />} /></>}
      {uten.length > 0 && <><h3>Trenger oppfølging</h3><Flere alle={uten} vis={(l) => <ul className="wi-frister">{l.map(({ v, o }) => <li key={v.id} className="med-handling"><a href={til('kunder', 'profil', v.id)}><VLogo v={v} str={32} /><span className="wi-frist-tekst"><span className="wi-type" style={{ color: OPPGAVE_FARGE[o!.type] }}>{OPPGAVE_NAVN[o!.type]}</span><b>{v.navn}</b><span className="dempet liten-tekst">{o!.tekst}</span></span></a><NesteKnapp navn={v.navn} apne={() => setNeste({ v })} /></li>)}</ul>} /></>}
      {neste && <NesteStegPanel v={neste.v} m={neste.m} lukk={() => setNeste(null)} />}
    </Seksjon>
  );
}

const venter = <p className="dempet"><span className="spinner" /> Henter …</p>, feilet = <p className="dempet">Kunne ikke hente opplysningene. Last siden på nytt.</p>;
function useHent<T>(u: string) {
  const [s, setS] = useState<T | null | undefined>(undefined);
  useEffect(() => { let av = false; fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((x) => { if (!av) setS(x); }).catch(() => { if (!av) setS(null); }); return () => { av = true; }; }, [u]);
  return s;
}
type Kort = { id: string; navn: string; logo?: string };
const Virksomheter = ({ l, antall = l.length }: { l: Kort[]; antall?: number }) => <span className="wi-merker liten-tekst">{l.slice(0, 3).map((k) => <a key={k.id} className="wi-navn" href={til('kunder', 'profil', k.id)}><VLogo v={k} str={18} />{k.navn}</a>)}{antall > 3 && <span className="dempet">og {antall - 3} til</span>}</span>;

/** Forslagene fra politisk overvåking, én rad per sak med antall virksomheter den berører. */
function NyeMuligheter() {
  const { d } = useIntern();
  const s = useHent<{ tilgang: boolean; antall: number; liste: { sak: SakKort; antall: number; virksomheter: Kort[] }[] }>('/api/intern/forslag?del=saker');
  return (
    <Seksjon tittel="Nye salgsmuligheter" hoyre={s?.tilgang && <a href={d.sektorer.includes('pa') ? '/pa#signaler/ovmuligheter' : '/maritim#kunder/salg'}>Alle i {d.sektorer.includes('pa') ? 'WA Public Affairs' : 'WA Maritim'}</a>}>
      {s === undefined ? venter : s === null ? feilet : !s.tilgang ? <Tomt>Vises når du er logget inn på WA Public Affairs eller WA Maritim.</Tomt> : s.liste.length ? <ul className="wi-liste">{s.liste.slice(0, MAKS).map((x) => <li key={x.sak.id} className="wi-saksrad"><b className="wi-antall">{x.antall}<small>{x.antall === 1 ? 'virksomhet' : 'virksomheter'}</small></b><div><a href={sakSti(d.sektorer, x.sak.id)}><b>{x.sak.tittel}</b></a><Virksomheter l={x.virksomheter} antall={x.antall} /></div></li>)}</ul> : <Tomt>Ingen nye forslag.</Tomt>}
    </Seksjon>
  );
}

/** Politiske saker og nyheter om virksomheter med status kunde, nyeste først. */
type Nytt = { art: 'sak' | 'nyhet'; dato: string; tittel: string; id?: string; url?: string; kilde?: string; kunder: Kort[] };
function KundeNytt() {
  const { d } = useIntern();
  const s = useHent<{ liste: Nytt[] }>('/api/intern/forslag?del=kunder');
  if (!d.virksomheter.some((v) => v.status === 'kunde')) return null;
  return (
    <Seksjon tittel="Oppdateringer om kundene" hoyre={<span className="dempet">Siste 30 dager</span>}>
      {s === undefined ? venter : s === null ? feilet : s.liste.length ? <Flere alle={s.liste} vis={(l) => <ul className="wi-liste">{l.map((x) => <li key={x.id || x.url}>
        {x.art === 'sak' ? <a href={sakSti(d.sektorer, x.id!)}><b>{x.tittel}</b></a> : <a href={x.url} target="_blank" rel="noreferrer"><b>{x.tittel}</b></a>}
        <span className="wi-merker liten-tekst"><span className="dempet">{[x.art === 'sak' ? 'Politisk sak' : x.kilde, datoKort(x.dato)].filter(Boolean).join(' · ')}</span><Virksomheter l={x.kunder} /></span></li>)}</ul>} /> : <Tomt>Ingen nye saker eller nyheter om kundene.</Tomt>}
    </Seksjon>
  );
}
