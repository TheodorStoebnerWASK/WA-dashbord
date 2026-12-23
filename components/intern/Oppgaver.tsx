'use client';
// Oppgavene til en rådgiver (rådgiverprofilen) og frister med dato.
import { useState, type ReactNode } from 'react';
import { Seksjon } from '../felles';
import { IkonFlis } from '../Ikon';
import { type Radgiver, type Salgsmulighet, type Virksomhet } from '@/lib/intern/typer';
import { OPPGAVE_FARGE, OPPGAVE_NAVN } from '../visninger/ks/felles';
import { NesteStegPanel, VLogo } from './Kunder';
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
