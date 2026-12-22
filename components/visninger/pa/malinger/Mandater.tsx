'use client';
// Mandater og flertall: Stortingets sammensetning (faktisk og beregnet), flertallskalkulator med valgfritt grunnlag og alle
// matematisk mulige flertall, partiene rundt sperregrensen, og mandater, blokker og regjeringspartier over tid.
// Mandattallene er Poll of polls sine beregninger. Vi regner ikke ut mandater selv fra nasjonal oppslutning.
import { useMemo, useState } from 'react';
import { Seksjon, Segment, Stat } from '../../../felles';
import { Graf } from '../../../Graf';
import { Metode } from '../../../Metode';
import type { GrafSpec } from '@/lib/graf';
import { BlokkerOgRegjering, MandatMetode } from '../MalingAnalyse';
import { FaktiskOgBeregnet, useMandatGrunnlag } from '../oversikt/Sammendrag';
import {
  useMalinger, Laster, usePeriode, PeriodeFilter, PartiVelger, vinduSnitt, maalt, kortNavn, farge, fmt, rund, dato, mndNavn, mndLang, leggTilDager, idag,
  POP, KILDE_EGEN, FLERTALL, flertallTekst, resultatFor, SISTE_VALG, KONSTELLASJONER, TYPE_NAVN, partiId, type MalingData, type Konstellasjon,
} from './felles';

const KILDE_M = `${POP} (mandatberegning)`;

export function Mandater() {
  const { d, feil } = useMalinger();
  const partier = useMemo(() => (d?.partier || []).filter((p) => p !== 'Andre'), [d]);
  if (!d?.snitt?.length) return <Laster d={d} feil={feil} />;
  return (
    <>
      <Fordeling d={d} partier={partier} />
      <Kalkulator d={d} partier={partier} />
      <Sperregrense d={d} partier={partier} />
      <MandatUtvikling d={d} partier={partier} />
      <BlokkerOgRegjering d={d} partier={partier} />
      <MandatMetode />
    </>
  );
}

/** Grunnlaget for mandatene: Stortinget nå, et månedssnitt eller siste enkeltmåling. */
function useGrunnlag(d: MalingData, partier: string[]) {
  const { faktisk } = useMandatGrunnlag();
  const s = d.snitt[d.snitt.length - 1]; const f = d.snitt[d.snitt.length - 2]; const m = d.malinger[d.malinger.length - 1];
  const nMnd = (k: string) => d.malinger.filter((x) => x.d.startsWith(k)).length;
  // En måned som nettopp har begynt, bygger på få målinger. Da er forrige måned standard.
  const [kilde, setKilde] = useState<'faktisk' | 'snitt' | 'forrige' | 'maling'>(f && s.mnd === idag().slice(0, 7) && nMnd(s.mnd) < 4 ? 'forrige' : 'snitt');
  const nå = useMemo(() => ({
    m: Object.fromEntries(partier.map((p) => [p, faktisk[partiId(p) || ''] || 0])) as Record<string, number | null>,
    p: Object.fromEntries(partier.map((p) => [p, resultatFor(d.valg?.[SISTE_VALG[0]], p) ?? null])) as Record<string, number | null>,
  }), [faktisk, partier, d]);
  const g = kilde === 'faktisk' ? { ...nå, tekst: 'den faktiske sammensetningen av Stortinget', stemmer: `ved valget ${SISTE_VALG[0]}` }
    : kilde === 'maling' ? { m: m.m, p: m.p, tekst: `${m.b}${m.o ? ` for ${m.o}` : ''}, ${dato(m.d)}`, stemmer: 'i målingen' }
      : kilde === 'forrige' && f ? { m: f.m, p: f.p, tekst: `månedssnittet for ${mndLang(f.mnd)} (${nMnd(f.mnd)} målinger)`, stemmer: 'i målingssnittet' }
        : { m: s.m, p: s.p, tekst: `månedssnittet for ${mndLang(s.mnd)} (${nMnd(s.mnd)} målinger${s.mnd === idag().slice(0, 7) ? ', måneden er ikke ferdig' : ''})`, stemmer: 'i målingssnittet' };
  const velger = <Segment etikett="Grunnlag" verdi={kilde} sett={setKilde} valg={[{ id: 'faktisk', navn: 'Faktisk' }, ...(f ? [{ id: 'forrige' as const, navn: `Snitt ${mndNavn(f.mnd)}` }] : []), { id: 'snitt', navn: `Snitt ${mndNavn(s.mnd)}` }, { id: 'maling', navn: 'Siste måling' }]} />;
  return { ...g, kilde, velger };
}
const sumMandater = (m: Record<string, number | null>, partier: string[], ider: string[]) => partier.filter((p) => ider.includes(partiId(p) || '')).reduce((a, p) => a + (m[p] || 0), 0);

// ---------- Stortingets sammensetning ----------
function Fordeling({ d, partier }: { d: MalingData; partier: string[] }) {
  const { faktisk, beregnet } = useMandatGrunnlag();
  if (!beregnet) return null;
  const nå = (p: string) => faktisk[partiId(p) || ''] || 0;
  const mal = (p: string) => beregnet.m[partiId(p) || ''] || 0;
  const sortert = [...partier].sort((a, b) => nå(b) - nå(a));
  const stolper: GrafSpec = {
    id: 'pa-m-mandater', tittel: 'Mandater per parti', undertittel: `Faktisk fordeling på Stortinget og beregnet mandatfordeling fra månedssnittet for ${mndLang(beregnet.mnd)}`,
    kilde: `Stortinget (representantene nå) og ${KILDE_M}`, datatype: 'maling', form: 'stolpe', enhet: 'mandater',
    kategorier: sortert.map(kortNavn), serier: [
      { navn: 'Faktisk', farge: '#C9C5BB', data: sortert.map(nå) },
      { navn: `Beregnet, ${mndNavn(beregnet.mnd)}`, data: sortert.map(mal), fargerPerPunkt: sortert.map(farge) },
    ],
    merknad: 'De beregnede mandatene bygger på en antatt fordeling av stemmene på valgdistriktene. De er usikre, særlig for partier nær sperregrensen.',
  };
  const sum = (k: Konstellasjon, f: (p: string) => number) => partier.filter((p) => k.partier.includes(partiId(p) || '')).reduce((a, p) => a + f(p), 0);
  const kombi = KONSTELLASJONER.map((k) => ({ k, nå: sum(k, nå), mal: sum(k, mal) })).sort((a, b) => b.nå - a.nå);
  const celle = (n: number) => <td className="tall"><strong>{n}</strong><br /><span className={`liten-tekst ${n >= FLERTALL ? 'opp' : 'dempet'}`}>{flertallTekst(n)}</span></td>;
  return (
    <Seksjon tittel="Stortingets sammensetning">
      <FaktiskOgBeregnet />
      <Graf spec={stolper} />
      <div className="tabell-rull">
        <table className="pa-tabell">
          <thead><tr><th>Partier</th><th className="tall">Faktisk</th><th className="tall">Beregnet, {mndNavn(beregnet.mnd)}</th></tr></thead>
          <tbody>{kombi.map(({ k, nå: a, mal: b }) => <tr key={k.id}><td style={{ whiteSpace: 'normal' }}>{k.navn}<br /><span className="dempet liten-tekst">{TYPE_NAVN[k.type]}{k.periode ? `, ${k.periode}` : ''}{k.merknad ? `. ${k.merknad}` : ''}</span></td>{celle(a)}{celle(b)}</tr>)}</tbody>
        </table>
      </div>
      <p className="dempet liten-tekst">Flertall er 85 av 169 mandater. Kilde: Stortinget og {KILDE_M}.</p>
    </Seksjon>
  );
}

// ---------- Flertallskalkulator ----------
function kombinasjoner<T>(l: T[], maks: number): T[][] {
  const ut: T[][] = [];
  const rek = (start: number, valgt: T[]) => { if (valgt.length) ut.push(valgt); if (valgt.length === maks) return; for (let i = start; i < l.length; i++) rek(i + 1, [...valgt, l[i]]); };
  rek(0, []); return ut;
}
function Kalkulator({ d, partier }: { d: MalingData; partier: string[] }) {
  const g = useGrunnlag(d, partier);
  const [valgte, setValgte] = useState<string[]>(partier.filter((p) => ['A', 'Sp', 'SV'].includes(partiId(p) || '')));
  const per = usePeriode('valg');
  const ider = valgte.map((p) => partiId(p) || '');
  const sum = sumMandater(g.m, partier, ider);
  const pst = rund(valgte.reduce((a, p) => a + (g.p[p] || 0), 0));
  const totalt = partier.reduce((a, p) => a + (g.m[p] || 0), 0);
  const kjent = KONSTELLASJONER.find((k) => k.partier.length === ider.length && k.partier.every((x) => ider.includes(x)));
  const snitt = d.snitt.filter((s) => s.mnd >= per.fra.slice(0, 7) && s.mnd <= per.til.slice(0, 7));
  const hist: GrafSpec = {
    id: `pa-m-kalk-${ider.join('')}-${per.periode}`, tittel: valgte.length ? `Mandater for ${valgte.map(kortNavn).join(', ')}` : 'Velg partier',
    undertittel: `Summen av partienes beregnede mandater per måned, ${per.navn}`, kilde: KILDE_M, datatype: 'maling', form: 'linje', enhet: 'mandater', skraEtiketter: snitt.length > 14,
    kategorier: snitt.map((s) => mndNavn(s.mnd)), serier: [{ navn: 'Mandater', farge: '#0A0A0A', data: snitt.map((s) => sumMandater(s.m, partier, ider)) }],
    referanselinjer: [{ verdi: FLERTALL, tekst: 'Flertall (85)' }],
    merknad: kjent ? `${kjent.navn}: ${TYPE_NAVN[kjent.type].toLowerCase()}${kjent.periode ? ` (${kjent.periode})` : ''}.` : 'Kombinasjonen er bare et regnestykke. Den har ikke vært en regjering, en blokk eller et avtalefestet samarbeid.',
  };
  const flertall = useMemo(() => {
    const ps = partier.filter((p) => (g.m[p] || 0) > 0);
    return kombinasjoner(ps, 4).filter((k) => {
      const s = k.reduce((a, p) => a + (g.m[p] || 0), 0);
      return s >= FLERTALL && k.every((p) => s - (g.m[p] || 0) < FLERTALL);
    }).map((k) => {
      const id = k.map((p) => partiId(p) || '');
      const kj = KONSTELLASJONER.find((x) => x.partier.length === id.length && x.partier.every((y) => id.includes(y)));
      return { k, sum: k.reduce((a, p) => a + (g.m[p] || 0), 0), kj };
    }).sort((a, b) => a.k.length - b.k.length || b.sum - a.sum);
  }, [g.m, partier]);
  const forhaand = (k: Konstellasjon) => setValgte(partier.filter((p) => k.partier.includes(partiId(p) || '')));
  return (
    <Seksjon tittel="Flertallskalkulator" hoyre={g.velger}>
      <p className="dempet liten-tekst">{g.kilde === 'faktisk' ? 'Faktiske mandater på Stortinget nå' : `Beregnede mandater: ${g.tekst}`}. Summen er {totalt}, og {FLERTALL} gir flertall.</p>
      <div className="lokale-filtre"><PartiVelger partier={partier} valgt={valgte} sett={setValgte} /></div>
      <div className="lokale-filtre"><span className="velger-etikett">Kjente konstellasjoner:</span>{KONSTELLASJONER.map((k) => <button key={k.id} className="lenkeknapp" onClick={() => forhaand(k)}>{k.navn}</button>)}</div>
      <div className="stats kompakt">
        <Stat tall={sum} etikett="mandater" hint={`${fmt(pst)} % ${g.stemmer}`} />
        <Stat tall={sum >= FLERTALL ? 'Flertall' : 'Ikke flertall'} etikett={flertallTekst(sum)} />
        <Stat tall={kjent ? TYPE_NAVN[kjent.type] : 'Matematisk'} etikett={kjent ? kjent.navn : 'ikke et etablert samarbeid'} hint={kjent?.periode} />
      </div>
      <div className="lokale-filtre"><PeriodeFilter verdi={per.periode} sett={per.setPeriode} egen={per.egen} settEgen={per.setEgen} /></div>
      <Graf spec={hist} hoyde={320} />
      <details className="metodeboks">
      <summary>Alle mulige flertall med inntil fire partier ({flertall.length})</summary>
      <p className="dempet liten-tekst">Minste flertall: ingen av partiene kan tas ut uten at flertallet forsvinner. Med {g.tekst}.</p>
      <div className="tabell-rull">
        <table className="pa-tabell">
          <thead><tr><th>Partier</th><th>Mandater</th><th>Type</th><th></th></tr></thead>
          <tbody>{flertall.map((f) => (
            <tr key={f.k.join()}>
              <td>{f.k.map((p) => <span key={p} className="parti-merke"><i className="prikk" style={{ background: farge(p) }} /> {kortNavn(p)} ({g.m[p]})</span>)}</td>
              <td className="tall"><strong>{f.sum}</strong></td>
              <td>{f.kj ? <>{TYPE_NAVN[f.kj.type]}{f.kj.periode ? <span className="dempet"> ({f.kj.periode})</span> : null}</> : <span className="dempet">Bare matematisk</span>}</td>
              <td><button className="lenkeknapp" onClick={() => setValgte(f.k)}>Vis</button></td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      </details>
    </Seksjon>
  );
}

// ---------- Sperregrensen og mandatene ----------
function Sperregrense({ d, partier }: { d: MalingData; partier: string[] }) {
  const g = useGrunnlag(d, partier);
  const fra = '2017-01-01';
  const rader = useMemo(() => partier.map((p) => {
    const naa = vinduSnitt(d.malinger, idag(), p);
    if (naa.v == null || naa.v < 2 || naa.v > 6.5) return null;
    const ms = d.malinger.filter((m) => m.d >= fra);
    const mandater = (a: number, b: number) => ms.filter((m) => { const v = maalt(m.p[p]); return v != null && v >= a && v < b && m.m[p] != null; }).map((m) => m.m[p] as number).sort((x, y) => x - y);
    const under = mandater(3, 4); const over = mandater(4, 5);
    const med = (l: number[]) => (l.length ? l[Math.floor(l.length / 2)] : null);
    const siste90 = d.malinger.filter((m) => m.d > leggTilDager(idag(), -90) && maalt(m.p[p]) != null);
    return { p, naa, m: g.m[p] ?? 0, under: { med: med(under), min: under[0], maks: under[under.length - 1], n: under.length }, over: { med: med(over), min: over[0], maks: over[over.length - 1], n: over.length }, n90: siste90.length, under90: siste90.filter((m) => (m.p[p] as number) < 4).length };
  }).filter((x): x is NonNullable<typeof x> => !!x), [d, partier, g.m]);
  const spec: GrafSpec = {
    id: 'pa-m-sperre-mandater', tittel: 'Mandater like under og like over sperregrensen', undertittel: 'Typisk antall mandater (median) i Poll of polls sine beregninger når partiet ble målt til 3,0-3,9 og 4,0-4,9 prosent, målinger siden 2017',
    kilde: KILDE_EGEN, datatype: 'egen', form: 'stolpe', enhet: 'mandater', kategorier: rader.map((r) => kortNavn(r.p)),
    serier: [{ navn: '3,0-3,9 %', farge: '#C9C5BB', data: rader.map((r) => r.under.med) }, { navn: '4,0-4,9 %', data: rader.map((r) => r.over.med), fargerPerPunkt: rader.map((r) => farge(r.p)) }],
    merknad: 'Partier med minst 4 prosent av stemmene kan få utjevningsmandater. Partier under grensen får bare distriktsmandater der de står sterkt. Forskjellen er Poll of polls sin modell brukt på tidligere målinger, ikke en prognose.',
  };
  return (
    <Seksjon tittel="Partiene rundt sperregrensen" hoyre={g.velger}>
      {rader.length ? <>
        <Graf spec={spec} />
        <div className="tabell-rull">
          <table className="pa-tabell">
            <thead><tr><th>Parti</th><th>Snitt 30 dager</th><th>{g.kilde === 'faktisk' ? 'Faktiske mandater' : 'Beregnede mandater'}</th><th>Målt til 3,0-3,9 % (median, spenn)</th><th>Målt til 4,0-4,9 % (median, spenn)</th><th>Historisk forskjell i medianmandater</th><th>Under 4 % siste 90 dager</th></tr></thead>
            <tbody>{rader.map((r) => (
              <tr key={r.p}>
                <td><i className="prikk" style={{ background: farge(r.p) }} /> {kortNavn(r.p)}</td>
                <td className="tall">{fmt(r.naa.v)} <span className="dempet">({r.naa.n})</span></td>
                <td className="tall">{r.m}</td>
                <td className="tall">{r.under.med ?? '–'} <span className="dempet">{r.under.n ? `(${r.under.min}-${r.under.maks}, ${r.under.n} målinger)` : ''}</span></td>
                <td className="tall">{r.over.med ?? '–'} <span className="dempet">{r.over.n ? `(${r.over.min}-${r.over.maks}, ${r.over.n} målinger)` : ''}</span></td>
                <td className="tall"><strong>{r.under.med != null && r.over.med != null ? `ca. ${r.over.med - r.under.med}` : '–'}</strong></td>
                <td className="tall">{r.under90} av {r.n90}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
        <Metode><p>Partier med 2 til 6,5 prosent i snittet de siste 30 dagene er med. Kolonnene viser hvor mange mandater Poll of polls har beregnet for partiet i målinger siden 2017 like under og like over 4 prosent. Forskjellen er mellom medianene. Hvilke partier som får mandatene når et parti faller under grensen, avhenger av valgdistriktene og kan ikke beregnes fra nasjonale tall.</p></Metode>
      </> : <p className="dempet">Ingen partier ligger mellom 2 og 6,5 prosent nå.</p>}
    </Seksjon>
  );
}

// ---------- Mandatutvikling per parti ----------
function MandatUtvikling({ d, partier }: { d: MalingData; partier: string[] }) {
  const per = usePeriode('valg');
  const [valgte, setValgte] = useState<string[]>(partier);
  const [vis, setVis] = useState<'parti' | 'avstand'>('parti');
  const snitt = d.snitt.filter((s) => s.mnd >= per.fra.slice(0, 7) && s.mnd <= per.til.slice(0, 7));
  const aktive = partier.filter((p) => valgte.includes(p));
  const spec: GrafSpec = vis === 'parti' ? {
    id: `pa-m-mandatutv-${per.periode}-${aktive.length}`, tittel: 'Mandater per parti over tid', undertittel: `Beregnede mandater med månedssnittet, ${per.navn}`,
    kilde: KILDE_M, datatype: 'maling', form: 'linje', enhet: 'mandater', skraEtiketter: snitt.length > 14, kategorier: snitt.map((s) => mndNavn(s.mnd)),
    serier: aktive.map((p) => ({ navn: kortNavn(p), farge: farge(p), data: snitt.map((s) => (maalt(s.p[p]) == null ? null : s.m[p] ?? null)) })),
  } : {
    id: `pa-m-avstand-${per.periode}`, tittel: 'Avstand til flertall', undertittel: `Beregnede mandater over (+) eller under (-) 85, ${per.navn}`,
    kilde: KILDE_M, datatype: 'egen', form: 'linje', enhet: 'mandater', skraEtiketter: snitt.length > 14, kategorier: snitt.map((s) => mndNavn(s.mnd)),
    serier: KONSTELLASJONER.filter((k) => k.type !== 'samarbeid' || k.id === 'ap-sp-sv').slice(0, 5).map((k, i) => ({ navn: k.navn, farge: ['#E5402A', '#2F86B8', '#0A0A0A', '#7D7A74', '#2E9E6E'][i], data: snitt.map((s) => sumMandater(s.m, partier, k.partier) - FLERTALL) })),
    referanselinjer: [{ verdi: 0, tekst: 'Akkurat flertall' }], merknad: 'Null er akkurat flertall (85 mandater). Blokkene er en forenkling.',
  };
  return (
    <Seksjon tittel="Utvikling over tid" hoyre={<Segment etikett="Vis" verdi={vis} sett={setVis} valg={[{ id: 'parti', navn: 'Per parti' }, { id: 'avstand', navn: 'Avstand til flertall' }]} />}>
      <div className="lokale-filtre"><PeriodeFilter verdi={per.periode} sett={per.setPeriode} egen={per.egen} settEgen={per.setEgen} />{vis === 'parti' && <PartiVelger partier={partier} valgt={valgte} sett={setValgte} />}</div>
      <Graf spec={spec} hoyde={380} />
    </Seksjon>
  );
}


