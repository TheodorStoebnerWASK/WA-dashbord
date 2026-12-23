'use client';
// Oppgavene til en rådgiver (rådgiverprofilen), frister med dato, og oppdateringer om kundene (Kunder).
import { useEffect, useState, type ReactNode } from 'react';
import { Seksjon } from '../felles';
import { IkonFlis } from '../Ikon';
import { type Radgiver, type Salgsmulighet, type Virksomhet } from '@/lib/intern/typer';
import { OPPGAVE_FARGE, OPPGAVE_NAVN } from '../visninger/ks/felles';
import { NesteStegPanel, VLogo } from './Kunder';
import { sakSti } from './Salg';
import { dagerTil, datoKort, finnR, frister, type Frist, FRIST_STIL, muligheterFor, oppgaveFor, omDager, Person, til, Tomt, useIntern, useMeg } from './felles';

const MAKS = 5;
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

/** Det rådgiveren selv skal gjøre: forfalt, kommende, og egne virksomheter som trenger oppfølging uten at det er satt dato. */
export function MineOppgaver({ r }: { r: Radgiver }) {
  const { d } = useIntern();
  const meg = finnR(d.radgivere, useMeg()), fr = frister(d);
  const [neste, setNeste] = useState<Oppfolging | null>(null);
  const erMin = (t?: string) => finnR(d.radgivere, t)?.id === r.id;
  const egne = fr.filter((f) => erMin(f.hvem)), forfalt = egne.filter((f) => f.dato < d.idag), kommende = egne.filter((f) => f.dato >= d.idag);
  const uten = d.virksomheter.filter((v) => v.ansvarlige.some(erMin) && !egne.some((f) => f.v?.id === v.id))
    .map((v) => ({ v, o: oppgaveFor(v, d.idag) })).filter((x) => x.o).sort((a, b) => a.o!.prio - b.o!.prio);
  const apne = d.virksomheter.flatMap((v) => muligheterFor(d, v)).filter((m) => m.status === 'apen' && erMin(m.ansvarlig)).length;
  return (
    <Seksjon tittel={meg?.id === r.id ? 'Mine oppgaver' : 'Oppgaver'} hoyre={<span className="seksjon-handlinger">{apne > 0 && <a href={til('kunder', 'salg', '~muligheter')}>{apne} {apne === 1 ? 'åpen salgsmulighet' : 'åpne salgsmuligheter'}</a>}</span>}>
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

/** Politiske saker og nyheter om virksomheter med status kunde, nyeste først. */
type Nytt = { art: 'sak' | 'nyhet'; dato: string; tittel: string; id?: string; url?: string; kilde?: string; kunder: Kort[] };
export function KundeNytt() {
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
