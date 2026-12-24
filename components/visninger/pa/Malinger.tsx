'use client';
// Meningsmålinger fra Poll of polls: datatypene, enkeltmålinger som spredningsgraf og tabellen over målinger.
// Visningene ligger i malinger/.
import { useEffect, useMemo, useRef, useState } from 'react';
import * as echarts from 'echarts/core';
import { ScatterChart, LineChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, LegendComponent, DataZoomComponent } from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import { sammeSerie } from '@/lib/oppdragsgiver';
import { Seksjon, Chips } from '../../felles';
import { Graf } from '../../Graf';
import type { PopKommentar } from './PopKommentarer';
import type { GrafSpec } from '@/lib/graf';
import { FONT, WA } from '@/lib/graf';
import { farge, partiKortNavn } from '@/lib/paParti';
echarts.use([ScatterChart, LineChart, GridComponent, TooltipComponent, LegendComponent, DataZoomComponent, CanvasRenderer]);

export interface Maling { d: string; b: string; o?: string; p: Record<string, number | null>; m: Record<string, number | null> }
interface Lokal { navn: string; partier: string[]; malinger: Maling[] }
interface UkeSnitt { uke: string; p: Record<string, number | null>; m: Record<string, number | null> }
export interface MalingData {
  oppdatert: string; kilde: string; partier: string[]; malinger: Maling[];
  snitt: { mnd: string; p: Record<string, number | null>; m: Record<string, number | null> }[]; valg: Record<string, Record<string, number>>;
  kommentarer?: PopKommentar[];
  lokalt?: { oppdatert: string; kommuner: Record<string, Lokal>; fylker: Record<string, Lokal>; land: Record<string, { partier: string[]; malinger: Maling[] }>; snitt: Record<string, UkeSnitt[]> };
}

const dato = (d: string) => `${Number(d.slice(8, 10))}.${Number(d.slice(5, 7))}.${d.slice(0, 4)}`;
const fmt = (v?: number | null) => (v == null ? '–' : v.toLocaleString('nb-NO', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
/** 0 betyr at partiet ikke var målt. */
const maalt = (v?: number | null) => (v == null || v === 0 ? null : v);

/** Spredningsgraf: hver prikk er én måling, linjen er et glidende snitt av de ti siste. Velg institutt og partier. */
export function Enkeltmalinger({ malinger, partier, tittel, periode }: { malinger: Maling[]; partier: string[]; tittel: string; periode?: React.ReactNode }) {
  const byraer = useMemo(() => [...new Map(malinger.map((m) => [m.b, malinger.filter((x) => x.b === m.b).length])).entries()].sort((a, b) => b[1] - a[1]), [malinger]);
  const [byra, setByra] = useState('');
  const [valgte, setValgte] = useState<string[]>(partier.slice(0, 4).length ? partier.filter((p) => ['Ap', 'Høyre', 'Frp', 'SV'].includes(p)).slice(0, 4) : partier.slice(0, 4));
  const utvalg = useMemo(() => malinger.filter((m) => !byra || m.b === byra), [malinger, byra]);
  const ref = useRef<HTMLDivElement>(null);
  const inst = useRef<echarts.ECharts | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    inst.current = echarts.init(ref.current);
    const ro = new ResizeObserver(() => inst.current?.resize());
    ro.observe(ref.current);
    return () => { ro.disconnect(); inst.current?.dispose(); inst.current = null; };
  }, []);
  useEffect(() => {
    const aktive = (valgte.length ? valgte : partier).filter((p) => partier.includes(p));
    const glidende = (p: string) => utvalg.map((m, i) => {
      const vindu = utvalg.slice(Math.max(0, i - 9), i + 1).map((x) => maalt(x.p[p])).filter((x): x is number => x != null);
      return [m.d, vindu.length ? Math.round((vindu.reduce((a, b) => a + b, 0) / vindu.length) * 10) / 10 : null];
    });
    inst.current?.setOption({
      textStyle: { fontFamily: FONT },
      grid: { left: 40, right: 16, top: 40, bottom: 60 },
      legend: { top: 0, textStyle: { fontFamily: FONT, color: WA.ink2 }, data: aktive.map(partiKortNavn) },
      tooltip: { trigger: 'item', formatter: (x: { seriesName: string; data: [string, number, string] }) => `<strong>${x.seriesName}</strong> ${fmt(x.data[1])} %<br/>${dato(x.data[0])}${x.data[2] ? `<br/>${x.data[2]}` : ''}` },
      xAxis: { type: 'time', axisLabel: { color: WA.muted, fontFamily: FONT }, axisLine: { lineStyle: { color: WA.line } } },
      yAxis: { type: 'value', axisLabel: { color: WA.muted, fontFamily: FONT, formatter: '{value} %' }, splitLine: { lineStyle: { color: WA.line, type: [3, 3] } } },
      dataZoom: [{ type: 'inside' }, { type: 'slider', height: 18, bottom: 8 }],
      series: aktive.flatMap((p) => [
        { name: partiKortNavn(p), type: 'scatter', symbolSize: 5, itemStyle: { color: farge(p), opacity: 0.55 }, data: utvalg.filter((m) => maalt(m.p[p]) != null).map((m) => [m.d, m.p[p], `${m.b}${m.o ? ' / ' + m.o : ''}`]) },
        { name: partiKortNavn(p), type: 'line', showSymbol: false, smooth: true, lineStyle: { color: farge(p), width: 2 }, itemStyle: { color: farge(p) }, data: glidende(p), tooltip: { show: false } },
      ]),
    }, true);
  }, [utvalg, valgte, partier]);
  return (
    <Seksjon tittel={`Enkeltmålinger: ${tittel}`}>
      {periode}
      <div className="lokale-filtre">
        <select className="sesjonvelger" value={byra} onChange={(e) => setByra(e.target.value)} aria-label="Institutt">
          <option value="">Alle institutter ({malinger.length})</option>
          {byraer.map(([b, n]) => <option key={b} value={b}>{b} ({n})</option>)}
        </select>
        <Chips valg={partier.map((p) => ({ id: p, navn: partiKortNavn(p) }))} valgt={valgte} sett={setValgte} farge={farge} />
      </div>
      <div ref={ref} style={{ width: '100%', height: 400 }} role="img" aria-label="Enkeltmålinger over tid" />
      <p className="dempet liten-tekst">Hver prikk er én måling ({utvalg.length} i utvalget). Linjen er snittet av de ti siste målingene. Dra i feltet under grafen eller scroll for å zoome.</p>
    </Seksjon>
  );
}

export function MalingTabell({ malinger, partier, tittel = 'Alle målinger' }: { malinger: Maling[]; partier: string[]; tittel?: string }) {
  const [antall, setAntall] = useState(25);
  const [valgt, setValgt] = useState<Maling | null>(null);
  const sortert = useMemo(() => [...malinger].reverse(), [malinger]);
  const forrige = valgt ? sortert.find((m) => sammeSerie(m, valgt) && m.d < valgt.d) : undefined;
  const p = partier.filter((x) => x !== 'Andre');
  const enkelt: GrafSpec | null = valgt ? {
    id: `maling-${valgt.b}-${valgt.d}`, tittel: `${valgt.b}${valgt.o ? ' / ' + valgt.o : ''}, ${dato(valgt.d)}`, undertittel: forrige ? `Prosent. Mot forrige måling fra samme institutt og oppdragsgiver (${dato(forrige.d)})` : 'Prosent', kilde: 'Poll of polls', datatype: 'maling', form: 'stolpe', enhet: '%', desimaler: 1,
    kategorier: p.map(partiKortNavn),
    serier: [
      ...(forrige ? [{ navn: `Forrige (${dato(forrige.d)})`, data: p.map((x) => maalt(forrige.p[x])), farge: '#C9C5BB' }] : []),
      { navn: dato(valgt.d), data: p.map((x) => maalt(valgt.p[x])), fargerPerPunkt: p.map(farge) },
    ],
  } : null;
  return (
    <Seksjon tittel={tittel} hoyre={<span className="dempet liten-tekst">Klikk på en måling for å lage graf av den</span>}>
      {enkelt && <div className="maling-valgt"><button className="lukk-knapp" onClick={() => setValgt(null)} aria-label="Lukk">×</button><Graf spec={enkelt} /></div>}
      <div className="tabell-rull">
        <table className="pa-tabell">
          <thead><tr><th>Måling</th><th>Dato</th>{partier.map((x) => <th key={x} style={{ color: `color-mix(in srgb, ${farge(x)} 60%, #1d1d1b)` }}>{partiKortNavn(x)}</th>)}</tr></thead>
          <tbody>
            {sortert.slice(0, antall).map((m, i) => (
              <tr key={i} className={`klikkbar${valgt === m ? ' valgt' : ''}`} onClick={() => { setValgt(m); }}>
                <td>{m.b}{m.o ? <span className="dempet"> / {m.o}</span> : null}</td><td>{dato(m.d)}</td>{partier.map((x) => <td key={x}>{fmt(maalt(m.p[x]))}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {antall < sortert.length && <button className="knapp knapp-lys vis-flere" onClick={() => setAntall(antall + 100)}>Vis flere ({sortert.length - antall} igjen)</button>}{antall > 25 && <button className="knapp knapp-lys vis-flere" onClick={() => setAntall(25)}>Vis færre</button>}
    </Seksjon>
  );
}

