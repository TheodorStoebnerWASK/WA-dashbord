'use client';
import { sykdomsliste } from '@/lib/sykdomsnavn';
import { useMemo, useState } from 'react';
import { Metode } from '../Metode';
import { Logo } from './Logo';
import { Markedsoversikt } from './marked/Oversikt';
import { Register } from './marked/Register';
import { Fasevisning } from './marked/Faser';
import { vurderRegnskap } from '@/lib/helse/marked';
import { Seksjon, Stat, Segment, Chips } from '../felles';
import { Graf } from '../Graf';
import { useLat } from './Innspill';
import { useNyheter } from './Nyheter';
import { SammenlignSelskaper } from './SammenlignSelskaper';
import { datoKort } from '@/lib/analyse';
import type { AccessData, EmaHendelse, MarkedData } from '@/lib/types';
import type { GrafSpec } from '@/lib/graf';
import { legemiddelNokkel, veienTilNorge } from '@/lib/studier';

export { Logo };
const regex = (s?: string) => { try { return s ? new RegExp(s, 'i') : null; } catch { return null; } };
const EMA_NAVN: Record<EmaHendelse['type'], string> = { opinion: 'Anbefalt av CHMP', godkjent: 'Markedsføringstillatelse', avslag: 'Avslag', trukket: 'Søknad trukket' };

/** Felles beregninger: EMA-hendelser og nyheter knyttet til hvert selskap. */
function useKoblinger(marked: MarkedData | null, acc: AccessData | null) {
  const { liste: nyheter } = useNyheter();
  return useMemo(() => {
    const ema = new Map<string, EmaHendelse[]>();
    const nyh = new Map<string, typeof nyheter>();
    const finnSelskap = (tekst: string) => (marked?.selskaper || []).find((s) => regex(s.match)?.test(tekst));
    for (const s of marked?.selskaper || []) {
      const rx = regex(s.match);
      if (!rx) continue;
      ema.set(s.nokkel, (acc?.ema || []).filter((e) => rx.test(e.innehaver || '')));
      nyh.set(s.nokkel, nyheter.filter((n) => rx.test(`${n.t} ${n.i || ''}`)));
    }
    return { ema, nyh, finnSelskap };
  }, [marked, acc, nyheter]);
}

function KommerTilNorge({ marked, acc, k }: { marked: MarkedData; acc: AccessData; k: ReturnType<typeof useKoblinger> }) {
  const [typer, setTyper] = useState<string[]>(['opinion', 'godkjent']);
  const [flagg, setFlagg] = useState<string[]>([]);
  const [kunUten, setKunUten] = useState(true);
  const [sok, setSok] = useState('');
  const [antall, setAntall] = useState(50);
  const fra = new Date(Date.now() - 548 * 86400000).toISOString().slice(0, 10);
  const liste = useMemo(() => (acc.ema || []).filter((e) =>
    e.dato >= fra && typer.includes(e.type) && !e.generisk && !e.biotilsvarende && (!kunUten || !e.nm?.length) &&
    flagg.every((f) => (e as unknown as Record<string, unknown>)[f]) &&
    (!sok || `${e.navn} ${e.virkestoff} ${e.omrade.join(' ')} ${sykdomsliste(e.omrade).join(' ')} ${e.innehaver} ${e.indikasjon}`.toLowerCase().includes(sok.toLowerCase()))), [acc, typer, flagg, kunUten, sok, fra]);
  const medNorsk = liste.filter((e) => k.finnSelskap(e.innehaver || '')).length;

  return (
    <>
      <Metode tittel="Om listen">
        <p>Legemidler med positiv anbefaling fra CHMP eller markedsføringstillatelse i EU de siste 18 månedene.</p>
        <p>Godkjenning eller anbefaling i EU betyr ikke at legemiddelet er lansert eller tilgjengelig i Norge. Det krever også at selskapet markedsfører det her, og for de fleste nye legemidler en beslutning i Nye metoder eller om blå resept.</p>
      </Metode>
      <div className="lokale-filtre">
        <Chips valg={[{ id: 'opinion', navn: 'Anbefalt av CHMP' }, { id: 'godkjent', navn: 'Godkjent i EU' }]} valgt={typer} sett={(v) => setTyper(v.length ? v : typer)} />
        <Chips valg={[{ id: 'orphan', navn: 'Sjeldne (orphan)' }, { id: 'prime', navn: 'PRIME' }, { id: 'atmp', navn: 'Avansert terapi' }, { id: 'betinget', navn: 'Betinget' }]} valgt={flagg} sett={setFlagg} />
        <label className="bryter"><input type="checkbox" checked={kunUten} onChange={(e) => setKunUten(e.target.checked)} /> Bare de som ikke er i Nye metoder</label>
        <input className="sokefelt" type="search" placeholder="Søk legemiddel, sykdom, selskap …" aria-label="Søk legemiddel, sykdom, selskap" value={sok} onChange={(e) => setSok(e.target.value)} />
      </div>
      <div className="stats kompakt">
        <Stat tall={liste.length} etikett="legemidler" />
        <Stat tall={new Set(liste.map((e) => e.innehaver)).size} etikett="selskaper" />
        <Stat tall={medNorsk} etikett="fra selskaper i registeret" />
        <Stat tall={liste.filter((e) => e.orphan).length} etikett="sjeldne sykdommer" />
      </div>
      <table className="tabell bred">
        <thead><tr><th>Dato</th><th>Legemiddel</th><th>Område</th><th>Selskap (EU)</th><th>I registeret</th></tr></thead>
        <tbody>
          {liste.slice(0, antall).map((e, i) => {
            const s = k.finnSelskap(e.innehaver || '');
            return (
              <tr key={i}>
                <td><time>{datoKort(e.dato)}</time><br /><span className="dempet liten-tekst">{EMA_NAVN[e.type]}</span></td>
                <td><a href={e.url} target="_blank" rel="noreferrer"><b>{e.navn}</b></a><br /><span className="dempet liten-tekst">{e.virkestoff}</span>
                  <div className="element-merker">{e.orphan && <span className="stikkord">Orphan</span>}{e.prime && <span className="stikkord">PRIME</span>}{e.atmp && <span className="stikkord">ATMP</span>}{e.betinget && <span className="stikkord">Betinget</span>}{e.nm?.map((id) => <span key={id} className="stikkord">Nye metoder {id}</span>)}</div>
                </td>
                <td className="liten-tekst">{sykdomsliste(e.omrade).join(', ')}</td>
                <td className="liten-tekst">{e.innehaver}</td>
                <td>{s ? <span className="selskap-mini"><Logo s={s} str={22} /> {s.navn}{s.ansatte ? <span className="dempet liten-tekst"> · {s.ansatte} registrerte ansatte</span> : null}</span> : e.innehaver ? <a className="liten-tekst" href={`https://virksomhet.brreg.no/nb/sok?q=${encodeURIComponent(e.innehaver.split(/[ ,]/)[0])}`} target="_blank" rel="noreferrer">Søk i Brønnøysund</a> : <span className="dempet liten-tekst">–</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {antall < liste.length && <button className="knapp knapp-lys vis-flere" onClick={() => setAntall(antall + 100)}>Vis flere ({liste.length - antall} igjen)</button>}{antall > 50 && <button className="knapp knapp-lys vis-flere" onClick={() => setAntall(50)}>Vis færre</button>}
      <p className="dempet liten-tekst">
        Kilde: EMAs åpne legemiddeldata og protokoller fra Nye metoder. Legemidler som skal på blå resept vurderes av DMP og dukker ikke opp i Nye metoder, så «ikke i Nye metoder» betyr ikke nødvendigvis at ingen prosess er startet.
        Generika og biotilsvarende legemidler er utelatt. Koblingen til registeret bygger på navnet til innehaveren hos EMA.
      </p>
    </>
  );
}

function Pipeline({ marked, acc }: { marked: MarkedData; acc: AccessData | null }) {
  const [valgt, setValgt] = useState<string[]>([]);
  const [kunNorge, setKunNorge] = useState(false);
  const [rekkefolge, setRekkefolge] = useState<'nar' | 'norge'>('nar');
  const [skjulKjente, setSkjulKjente] = useState(false);
  const [sok, setSok] = useState('');
  const [antall, setAntall] = useState(60);
  const pharma = marked.selskaper.filter((s) => s.studier?.length).sort((a, b) => b.studier!.length - a.studier!.length);
  // Koble hvert studielegemiddel mot EU-registeret (virkestoff eller merkenavn) og mot metodene i Nye metoder
  const alle = useMemo(() => {
    const eu = new Map<string, { navn: string; url?: string }>();
    for (const r of acc?.emaRegister || []) {
      if (!/authorised/i.test(r.s || '')) continue;
      for (const k of [r.v, r.n]) for (const o of (k || '').toLowerCase().split(/[\s,/]+/)) if (o.length >= 5 && !eu.has(o)) eu.set(o, { navn: r.n, url: r.u });
    }
    const metoder = Object.entries(acc?.metoder || {}).map(([id, m]) => ({ id, t: m.tittel.toLowerCase() }));
    return pharma.flatMap((s) => s.studier!.map((x) => {
      const nokkel = legemiddelNokkel(x.legemiddel);
      const veien = veienTilNorge(x);
      return {
        ...x, selskap: s, nokkel, veien,
        eu: nokkel ? eu.get(nokkel) : undefined,
        metode: nokkel ? metoder.find((m) => m.t.includes(nokkel))?.id : undefined,
      };
    }));
  }, [pharma, acc]);
  // «Nærmest markedet»: resultater de siste to årene og de neste årene først, gamle resultater sist
  const grense = new Date(Date.now() - 365 * 86400000).toISOString().slice(0, 7);
  const naerhet = (x: (typeof alle)[number]) => (!x.ferdig ? '9999' : x.ferdig.slice(0, 7) < grense ? `5${x.ferdig}` : x.ferdig);
  const liste = alle.filter((x) => (!valgt.length || valgt.includes(x.selskap.nokkel)) && (!kunNorge || x.norge) && (!skjulKjente || (!x.eu && !x.metode)) &&
    (!sok || `${x.t} ${x.tilstand.join(' ')} ${sykdomsliste(x.tilstand).join(' ')} ${x.legemiddel.join(' ')}`.toLowerCase().includes(sok.toLowerCase())))
    .sort((a, b) => rekkefolge === 'norge'
      ? Number(!!b.norge) - Number(!!a.norge) || String(a.ferdig).localeCompare(String(b.ferdig))
      : naerhet(a).localeCompare(naerhet(b)));
  const spec: GrafSpec = useMemo(() => {
    const topp = pharma.slice(0, 20);
    return {
      id: 'pipeline-selskap', tittel: 'Pågående fase 3-studier per selskap', undertittel: 'Studier med og uten norske studiesentre', form: 'liggende', stablet: true, enhet: 'studier',
      kilde: 'Kilde: ClinicalTrials.gov (selskapet som hovedsponsor). Bearbeidet av Wergeland Apenes.',
      kategorier: topp.map((s) => s.navn),
      serier: [
        { navn: 'Med norske sentre', farge: '#E5402A', data: topp.map((s) => s.studier!.filter((x) => x.norge).length) },
        { navn: 'Uten norske sentre', farge: '#2F86B8', data: topp.map((s) => s.studier!.filter((x) => !x.norge).length) },
      ],
    };
  }, [pharma]);
  return (
    <>
      <div className="lokale-filtre">
        <Segment etikett="Rekkefølge" verdi={rekkefolge} sett={setRekkefolge} valg={[{ id: 'nar', navn: 'Nærmest markedet' }, { id: 'norge', navn: 'Norske sentre først' }]} />
        <label className="bryter"><input type="checkbox" checked={kunNorge} onChange={(e) => setKunNorge(e.target.checked)} /> Bare med norske sentre</label>
        <label className="bryter"><input type="checkbox" checked={skjulKjente} onChange={(e) => setSkjulKjente(e.target.checked)} /> Bare helt nye legemidler</label>
        <input className="sokefelt" type="search" placeholder="Søk sykdom eller legemiddel, for eksempel «myelom», «Alzheimer»" aria-label="Søk sykdom eller legemiddel" value={sok} onChange={(e) => setSok(e.target.value)} />
      </div>
      <Chips valg={pharma.map((s) => ({ id: s.nokkel, navn: s.navn.replace(/\s*\(.*\)/, '') }))} valgt={valgt} sett={setValgt} />
      <div className="rutenett-sidepanel">
        <Seksjon tittel={`Studier (${liste.length})`}>
          <table className="tabell bred">
            <thead><tr><th>Legemiddel</th><th>Sykdom</th><th>Selskap</th><th className="kol-vei">Veien til Norge</th><th className="kol-kjent">Kjent fra før</th></tr></thead>
            <tbody>{liste.slice(0, antall).map((x) => (
              <tr key={`${x.selskap.nokkel}-${x.id}`}>
                <td>{x.norge && <b className="norge" title="Norske sykehus er studiesentre">NO </b>}<a href={`https://clinicaltrials.gov/study/${x.id}`} target="_blank" rel="noreferrer">{x.legemiddel[0] || x.id}</a><br /><span className="dempet liten-tekst">{x.t}</span></td>
                <td className="liten-tekst">{sykdomsliste(x.tilstand).join(', ')}</td>
                <td className="liten-tekst">{x.selskap.navn}</td>
                <td className="liten-tekst kol-vei">{x.veien.tekst}{x.veien.anslag && <span className="anslag">{x.veien.anslag}</span>}</td>
                <td className="liten-tekst">
                  {x.eu && <>{x.eu.url ? <a href={x.eu.url} target="_blank" rel="noreferrer">Godkjent i EU</a> : 'Godkjent i EU'} som {x.eu.navn}<br /></>}
                  {x.metode && <span>I Nye metoder ({x.metode})</span>}
                  {!x.eu && !x.metode && <span className="dempet">Nytt legemiddel</span>}
                </td>
              </tr>
            ))}</tbody>
          </table>
          {antall < liste.length && <button className="knapp knapp-lys vis-flere" onClick={() => setAntall(antall + 100)}>Vis flere ({liste.length - antall} igjen)</button>}{antall > 50 && <button className="knapp knapp-lys vis-flere" onClick={() => setAntall(50)}>Vis færre</button>}
        </Seksjon>
        <aside><Graf spec={spec} hoyde={520} /></aside>
      </div>
    </>
  );
}

export type MarkedVisning = 'markedsoversikt' | 'selskaper' | 'sammenlign' | 'faser' | 'kommer' | 'pipeline';
export function Marked({ visning }: { visning: MarkedVisning }) {
  const { data: marked, feil } = useLat<MarkedData>('/api/marked');
  const { data: acc } = useLat<AccessData>('/api/access');
  const k = useKoblinger(marked, acc);
  const v = useMemo(() => new Map((marked?.selskaper || []).map((s) => [s.nokkel, vurderRegnskap(s)])), [marked]);
  if (feil) return <p className="tomt">Kunne ikke laste markedsdata.</p>;
  if (!marked) return <p className="laster"><span className="spinner" /> Laster selskaper …</p>;
  if (!marked.selskaper?.length) return <p className="tomt">Selskapsdata hentes ved neste automatiske oppdatering.</p>;
  if (visning === 'kommer') return acc ? <KommerTilNorge marked={marked} acc={acc} k={k} /> : <p className="laster"><span className="spinner" /> Laster EMA-data …</p>;
  if (visning === 'pipeline') return <Pipeline marked={marked} acc={acc} />;
  if (visning === 'sammenlign') return <SammenlignSelskaper marked={marked} acc={acc} />;
  if (visning === 'faser') return acc ? <Fasevisning marked={marked} acc={acc} /> : <p className="laster"><span className="spinner" /> Laster regulatoriske data …</p>;
  if (visning === 'selskaper') return <Register marked={marked} acc={acc} v={v} />;
  return <Markedsoversikt marked={marked} v={v} />;
}
