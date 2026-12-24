'use client';
import { useMemo, useState } from 'react';
import { Segment } from '../../felles';
import { Metode } from '../../Metode';
import { Logo } from '../Logo';
import { produktfaser, SJU_FASER, type Funn, type Produkt } from '@/lib/helse/faser';
import { OMRADE_REKKEFOLGE } from '@/lib/studier';
import type { AccessData, MarkedData } from '@/lib/types';
import { gaTilSelskap } from './felles';

const dato = (f: Funn) => (f.dato ? new Date(f.dato).toLocaleDateString('nb-NO', f.fase === 2 ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' }) : '');

/** Ett legemiddel med de sju fasene på linje. Fylt = funnet i kildene, ring = planlagt dato, tom = ikke funnet. */
export function Produktrad({ p, visSelskap }: { p: Produkt; visSelskap?: boolean }) {
  const [apen, setApen] = useState(false);
  const [alle, setAlle] = useState(false);
  const forst = p.funn.find((f) => f.apen && f.fase === p.apenFase) || p.funn[0];
  const vis = alle ? p.funn : p.funn.slice(0, 10);
  return (
    <li className={`fase-rad${apen ? ' apen' : ''}`}>
      <button className="fase-hode" aria-expanded={apen} onClick={() => setApen(!apen)}>
        {visSelskap && <Logo s={p.selskap} str={30} />}
        <span className="fase-navn"><strong>{p.virkestoff}{p.merkenavn ? ` (${p.merkenavn})` : ''}</strong><span className="dempet liten-tekst">{[visSelskap && p.selskap.navn, p.omrade !== 'Annet' && p.omrade, p.norge && 'Norske studiesentre'].filter(Boolean).join(' · ')}</span></span>
        <span className="fase-spor">{SJU_FASER.map((x) => {
          const l = p.funn.filter((f) => f.fase === x.nr);
          const st = !l.length ? 'tom' : l.some((f) => f.apen && !f.planlagt) ? 'apen' : l.every((f) => f.planlagt) ? 'planlagt' : 'funnet';
          return <span key={x.nr} className={`fase-punkt ${st}`} title={`${x.nr}. ${x.navn}: ${{ tom: 'ikke funnet', apen: 'pågår', planlagt: 'bare planlagt dato', funnet: 'funnet i kildene' }[st]}`}><i>{x.nr}</i></span>;
        })}</span>
        <span className="fase-status liten-tekst">{forst.tekst}{forst.dato && forst.fase !== 2 ? `, ${dato(forst)}` : ''}</span>
      </button>
      {apen && <>
        <ul className="fase-funn">{vis.map((f, i) => (
          <li key={i}><span className="stikkord">{f.fase}. {SJU_FASER[f.fase - 1].kort}</span>
            <span>{f.url ? <a href={f.url} target="_blank" rel="noreferrer">{f.tekst}</a> : f.tekst}{f.dato && f.fase !== 2 ? `, ${dato(f)}` : ''}{f.indikasjon && <span className="dempet liten-tekst fase-ind">{f.indikasjon}</span>}</span></li>
        ))}</ul>
        {p.funn.length > 10 && <button className="lenkeknapp" onClick={() => setAlle(!alle)}>{alle ? 'Vis færre' : `Vis alle ${p.funn.length} funn`}</button>}
        {visSelskap && <button className="lenkeknapp" onClick={() => gaTilSelskap(p.selskap.nokkel)}>Åpne {p.selskap.navn}</button>}
      </>}
    </li>
  );
}

export function Fasetegn() {
  return <p className="fase-tegn liten-tekst"><span className="fase-punkt apen"><i /></span> Pågår <span className="fase-punkt funnet"><i /></span> Funnet i kildene <span className="fase-punkt planlagt"><i /></span> Bare planlagt dato <span className="fase-punkt tom"><i /></span> Ikke funnet</p>;
}
export function Fasemetode() {
  return (
    <Metode tittel="Slik leses fasene">
      <ol>{SJU_FASER.map((f) => <li key={f.nr}>{f.navn}</li>)}</ol>
      <p>Fasene kan overlappe og gjelde ulike indikasjoner for samme virkestoff. Indikasjonen står ved hvert funn. En godkjenning for én indikasjon sier ikke noe om de andre.</p>
      <p>Planlagt ferdigstillelse i ClinicalTrials.gov er ikke en bekreftet resultatdato. Resultater regnes bare som kjent når de er registrert.</p>
      <p>EMAs søknadsliste oppgir virkestoff, men ikke søker. Søknader er koblet til selskaper som har egne fase 3-studier med virkestoffet. «Ikke funnet» betyr at kildene ikke viser en sak, ikke at den ikke finnes.</p>
      <p>EMA-vedtakene dekker de siste to årene. Eldre markedsføringstillatelser vises derfor som «Ikke funnet».</p>
      <p>Bestillinger i Nye metoder uten nye hendelser på tre år regnes ikke som pågående.</p>
    </Metode>
  );
}

export function Fasevisning({ marked, acc }: { marked: MarkedData; acc: AccessData }) {
  const [fase, setFase] = useState('6');
  const [omrade, setOmrade] = useState('');
  const [norge, setNorge] = useState(false);
  const [sok, setSok] = useState('');
  const [antall, setAntall] = useState(40);
  const alle = useMemo(() => produktfaser(marked, acc), [marked, acc]);
  const grunn = alle.filter((p) => (!omrade || p.omrade === omrade) && (!norge || p.norge) && (!sok || `${p.virkestoff} ${p.merkenavn || ''} ${p.selskap.navn} ${p.funn.map((f) => f.indikasjon || '').join(' ')}`.toLowerCase().includes(sok.toLowerCase())));
  const i = (id: string, p: Produkt) => (id === 'alle' ? p.apenFase > 0 : id === '1' ? p.apenFase === 1 || p.apenFase === 2 : p.apenFase === Number(id));
  const liste = grunn.filter((p) => i(fase, p));
  const valg = [['6', 'Vurderes i Norge'], ['5', 'Godkjent i EU, ingen norsk sak'], ['4', 'CHMP-anbefaling'], ['3', 'Søknad hos EMA'], ['1', 'Fase 3'], ['alle', 'Alle']] as const;
  return (
    <>
      <div className="lokale-filtre">
        <Segment etikett="Fase" verdi={fase} sett={(x) => { setFase(x); setAntall(40); }} valg={valg.map(([id, navn]) => ({ id: id as string, navn: `${navn} (${grunn.filter((p) => i(id, p)).length})` }))} />
        <input className="sokefelt" type="search" placeholder="Søk legemiddel, sykdom eller selskap" aria-label="Søk legemiddel, sykdom eller selskap" value={sok} onChange={(e) => setSok(e.target.value)} />
        <label className="velger"><span className="eyebrow">Terapiområde</span><select value={omrade} onChange={(e) => setOmrade(e.target.value)}><option value="">Alle</option>{OMRADE_REKKEFOLGE.map((o) => <option key={o}>{o}</option>)}</select></label>
        <label className="bryter"><input type="checkbox" checked={norge} onChange={(e) => setNorge(e.target.checked)} /> Norske studiesentre</label>
      </div>
      <Fasetegn />
      <ul className="fase-liste">{liste.slice(0, antall).map((p) => <Produktrad key={p.id} p={p} visSelskap />)}</ul>
      {!liste.length && <p className="tomt">Ingen legemidler passer med valgene.</p>}
      {antall < liste.length && <button className="knapp knapp-lys vis-flere" onClick={() => setAntall(antall + 100)}>Vis flere ({liste.length - antall} igjen)</button>}
      <Fasemetode />
      <p className="dempet liten-tekst">Kilder: ClinicalTrials.gov, EMA{acc.emaSoknader ? ` (søknadsliste ${acc.emaSoknader.maned.replace('-', ' ')})` : ''}, protokoller fra Nye metoder og DMP. Virkestoffer uten entydig navn i kilden er utelatt.</p>
    </>
  );
}
