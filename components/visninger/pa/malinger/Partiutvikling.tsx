'use client';
// Nasjonale målinger: partienes oppslutning med felles filtre og avstand mellom to partier, sperregrensen, endringer,
// partiprofil, avvik per institutt, nasjonal mot lokal oppslutning, og metode med spredning mellom målingene.
// Høyeste og laveste målinger ligger under Historikk.
import { useMemo, useState } from 'react';
import { Seksjon, Segment, Stat } from '../../../felles';
import { Graf } from '../../../Graf';
import type { GrafSpec } from '@/lib/graf';
import { Enkeltmalinger } from '../Malinger';
import { Byraer, Sperregrensen } from '../MalingAnalyse';
import { PopKommentarer } from '../PopKommentarer';
import { NasjonalMotLokal } from './Lokale';
import {
  useMalinger, Laster, lagTidsserie, kontekst, usePeriode, PeriodeFilter, MetodeFilter, PartiVelger, ByraFilter, KontekstFilter,
  vinduSnitt, resultatFor, maalt, utvalg, kortNavn, farge, fmt, pp, rund, dato, mndNavn, leggTilDager, idag, snittAv,
  POP, KILDE_EGEN, VALGDIR, SISTE_VALG, REGJERINGER, VALGDAGER, partiId, type Metode, type MalingData, type Maling,
} from './felles';

export function Partiutvikling() {
  const { d, feil } = useMalinger();
  const partier = useMemo(() => (d?.partier || []).filter((p) => p !== 'Andre'), [d]);
  if (!d?.snitt?.length) return <Laster d={d} feil={feil} />;
  return (
    <>
      <PartiGraf d={d} partier={partier} />
      <Sperregrensen d={d} partier={partier} />
      <Endringer d={d} partier={partier} />
      <Partiprofil d={d} partier={partier} />
      <ByraPerParti d={d} partier={partier} />
      <NasjonalMotLokal d={d} />
      <PopKommentarer kommentarer={d.kommentarer} antall={3} tittel="Siste kommentarer fra Poll of polls" kompakt />
      <Malingsmetode d={d} partier={partier} />
    </>
  );
}

// ---------- Hovedgrafen ----------
function PartiGraf({ d, partier }: { d: MalingData; partier: string[] }) {
  const per = usePeriode('valg');
  const [metode, setMetode] = useState<Metode>('mnd');
  const [valgte, setValgte] = useState<string[]>(partier);
  const [byra, setByra] = useState('');
  const [oppdrag, setOppdrag] = useState('');
  const [typer, setTyper] = useState<string[]>(['valg', 'regjering']);
  const [visReg, setVisReg] = useState(false);
  const [vis, setVis] = useState<'partier' | 'avstand'>('partier');
  const [a, setA] = useState(partier.find((p) => partiId(p) === 'A') || partier[0]);
  const [b, setB] = useState(partier.find((p) => partiId(p) === 'FrP') || partier[1]);
  const aktive = useMemo(() => (vis === 'avstand' ? [a, b] : partier.filter((p) => !valgte.length || valgte.includes(p))), [vis, a, b, partier, valgte]);
  const t = useMemo(() => lagTidsserie(d, aktive, { fra: per.fra, til: per.til, byra, oppdrag, metode: metode === 'enkelt' ? 'mnd' : metode }), [d, aktive, per.fra, per.til, byra, oppdrag, metode]);
  const k = useMemo(() => kontekst(t, typer, visReg), [t, typer, visReg]);
  const svake = t.kat.filter((_, i) => t.svake[i]);
  const utvalgTekst = [byra && `målinger fra ${byra}`, oppdrag && `for ${oppdrag}`].filter(Boolean).join(' ');
  const spec: GrafSpec = {
    id: `pa-m-parti-${per.periode}-${metode}-${byra}-${oppdrag}-${aktive.join('')}-${typer.join('')}${visReg ? 'r' : ''}`,
    tittel: vis === 'avstand' ? `${kortNavn(a)} og ${kortNavn(b)}, ${per.navn}` : `Partioppslutning ${per.navn}`, undertittel: `${t.enhetTekst}${utvalgTekst ? `, ${utvalgTekst}` : ', alle nasjonale stortingsmålinger'}. ${dato(per.fra)} til ${dato(per.til)}`,
    kilde: t.kilde, datatype: t.datatype, form: 'linje', enhet: '%', desimaler: 1, skraEtiketter: t.kat.length > 14, kobleHull: true,
    kategorier: t.kat, serier: aktive.map((p) => ({ navn: kortNavn(p), farge: farge(p), data: t.verdier[p] })),
    markeringer: k.markeringer, omrader: k.omrader,
    merknad: `${t.metode}${k.markeringer.length ? ' Hendelsene viser bare når noe skjedde, ikke at det forklarer endringene.' : ''}`,
  };
  const avstand: GrafSpec | null = vis === 'avstand' && t.verdier[a] && t.verdier[b] ? {
    id: `pa-m-diff-${a}-${b}-${per.periode}-${metode}-${byra}-${oppdrag}`, tittel: `Avstanden mellom ${kortNavn(a)} og ${kortNavn(b)}`,
    undertittel: `Prosentpoeng: ${kortNavn(a)} minus ${kortNavn(b)}, ${per.navn}`, kilde: KILDE_EGEN, datatype: 'egen', form: 'linje', enhet: 'pp', desimaler: 1,
    skraEtiketter: t.kat.length > 14, kobleHull: true, kategorier: t.kat,
    serier: [{ navn: `${kortNavn(a)} minus ${kortNavn(b)}`, farge: farge(a), data: t.verdier[a].map((v, i) => (v != null && t.verdier[b][i] != null ? rund(v - t.verdier[b][i]!) : null)) }],
    referanselinjer: [{ verdi: 0, tekst: 'Like store' }], merknad: `Over null: ${kortNavn(a)} måles høyere.`,
  } : null;
  const partiValg = partier.map((x) => <option key={x} value={x}>{kortNavn(x)}</option>);
  const antallSpec: GrafSpec = {
    id: `pa-m-antall-${per.periode}-${metode}-${byra}-${oppdrag}`, tittel: 'Antall målinger bak hvert punkt', undertittel: metode === 'mnd' ? 'Nasjonale målinger publisert i måneden' : 'Målinger publisert de siste 30 dagene',
    kilde: POP, datatype: 'maling', form: 'stolpe', enhet: 'antall', skraEtiketter: t.kat.length > 14, kategorier: t.kat,
    serier: [{ navn: 'Målinger', data: t.antall, fargerPerPunkt: t.svake.map((s) => (s ? '#E5402A' : '#C9C5BB')) }], skjulLegende: true,
    merknad: 'Røde stolper: færre enn fire målinger, eller en måned som ikke er ferdig. Tallene er mer usikre der.',
  };
  return (
    <Seksjon tittel="Partioppslutning over tid" hoyre={metode === 'enkelt' ? undefined : <Segment etikett="Vis" verdi={vis} sett={setVis} valg={[{ id: 'partier', navn: 'Alle partier' }, { id: 'avstand', navn: 'Avstand mellom to partier' }]} />}>
      <div className="lokale-filtre">
        <PeriodeFilter verdi={per.periode} sett={per.setPeriode} egen={per.egen} settEgen={per.setEgen} />
        <MetodeFilter verdi={metode} sett={setMetode} />
        <ByraFilter ms={d.malinger.filter((m) => m.d >= per.fra && m.d <= per.til)} byra={byra} settByra={setByra} oppdrag={oppdrag} settOppdrag={setOppdrag} />
      </div>
      {metode !== 'enkelt' && vis === 'partier' && <div className="lokale-filtre"><PartiVelger partier={partier} valgt={valgte} sett={setValgte} /></div>}
      {metode !== 'enkelt' && vis === 'avstand' && <div className="lokale-filtre">
        <label className="velger-etikett">Parti <select className="sesjonvelger" value={a} onChange={(e) => setA(e.target.value)}>{partiValg}</select></label>
        <label className="velger-etikett">mot <select className="sesjonvelger" value={b} onChange={(e) => setB(e.target.value)}>{partiValg}</select></label>
      </div>}
      {metode !== 'enkelt' && <KontekstFilter typer={typer} settTyper={setTyper} visReg={visReg} settVisReg={setVisReg} />}
      {metode === 'enkelt'
        ? <Enkeltmalinger malinger={utvalg(d.malinger, { fra: per.fra, til: per.til, oppdrag })} partier={partier} tittel={`stortingsvalg, ${per.navn}`} />
        : <>
          <Graf spec={spec} hoyde={vis === 'avstand' ? 320 : 440} />
          {avstand && <Graf spec={avstand} hoyde={300} />}
          {svake.length > 0 && <p className="dempet liten-tekst">Usikre punkter ({svake.length} av {t.kat.length}): {svake.slice(0, 12).join(', ')}{svake.length > 12 ? ' med flere' : ''}. Se antall målinger under.</p>}
          <details className="metodeboks"><summary>Antall målinger per punkt</summary><Graf spec={antallSpec} hoyde={200} /></details>
        </>}
    </Seksjon>
  );
}

// ---------- Endringer ----------
type Horisont = '30' | '90' | '180' | '365' | 'valg';
function Endringer({ d, partier }: { d: MalingData; partier: string[] }) {
  const [h, setH] = useState<Horisont>('90');
  const t = idag();
  const valgAar = SISTE_VALG[0];
  const rader = useMemo(() => partier.map((p) => {
    const naa = vinduSnitt(d.malinger, t, p);
    const for_ = (n: number) => { const f = vinduSnitt(d.malinger, leggTilDager(t, -n), p); return { e: naa.v != null && f.v != null ? rund(naa.v - f.v) : null, n: f.n }; };
    const res = resultatFor(d.valg?.[valgAar], p);
    return { p, naa, e30: for_(30), e90: for_(90), e180: for_(180), e365: for_(365), valg: naa.v != null && res != null ? rund(naa.v - res) : null, res };
  }), [d, partier, t, valgAar]);
  const felt = (r: typeof rader[number]) => (h === 'valg' ? r.valg : r[`e${h}` as 'e30'].e);
  const navn: Record<Horisont, string> = { '30': 'siste 30 dager', '90': 'siste 90 dager', '180': 'siste seks måneder', '365': 'siste år', valg: `siden valget ${valgAar}` };
  const sortert = [...rader].sort((a, b) => (felt(b) ?? -99) - (felt(a) ?? -99));
  const spec: GrafSpec = {
    id: `pa-m-endring-${h}`, tittel: `Endring ${navn[h]}`,
    undertittel: h === 'valg' ? `Snittet av målingene de siste 30 dagene minus valgresultatet ${dato(SISTE_VALG[1])}. Prosentpoeng` : `Snittet av målingene de siste 30 dagene minus snittet i 30-dagersperioden for ${h} dager siden. Prosentpoeng`,
    kilde: h === 'valg' ? `${KILDE_EGEN}. ${VALGDIR}` : KILDE_EGEN, datatype: 'egen', form: 'liggende', enhet: 'pp', desimaler: 1,
    kategorier: sortert.map((r) => kortNavn(r.p)), serier: [{ navn: 'Endring', data: sortert.map(felt), fargerPerPunkt: sortert.map((r) => farge(r.p)) }],
    merknad: `Snittet nå bygger på ${rader[0]?.naa.n ?? 0} målinger. Endringer på 1-2 prosentpoeng er innenfor det målingene vanligvis varierer, særlig for små partier. Endringen er ikke en statistisk test.`,
  };
  return (
    <Seksjon tittel="Endringer i oppslutning" hoyre={<Segment etikett="Endring" verdi={h} sett={setH} valg={[{ id: '30', navn: '30 dager' }, { id: '90', navn: '90 dager' }, { id: '180', navn: '6 mnd' }, { id: '365', navn: '1 år' }, { id: 'valg', navn: 'Siden valget' }]} />}>
      <Graf spec={spec} />
      <div className="tabell-rull">
        <table className="pa-tabell partioversikt">
          <thead><tr><th>Parti</th><th>Siste 30 dager</th><th>30 d</th><th>90 d</th><th>6 mnd</th><th>1 år</th><th>Valget {valgAar}</th><th>Mot valget</th></tr></thead>
          <tbody>{rader.map((r) => (
            <tr key={r.p}>
              <td><i className="prikk" style={{ background: farge(r.p) }} /> {kortNavn(r.p)}</td>
              <td className="tall"><strong>{fmt(r.naa.v)}</strong></td>
              {[r.e30, r.e90, r.e180, r.e365].map((e, i) => <td key={i} className={`tall ${e.e == null ? '' : e.e > 0 ? 'opp' : e.e < 0 ? 'ned' : ''}`} title={`${e.n} målinger i sammenligningsperioden`}>{pp(e.e)}</td>)}
              <td className="tall">{fmt(r.res)}</td>
              <td className={`tall ${r.valg == null ? '' : r.valg > 0 ? 'opp' : 'ned'}`}>{pp(r.valg)}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      <p className="dempet liten-tekst">Prosent og prosentpoeng. Snittene er enkle gjennomsnitt av alle nasjonale målinger publisert i 30-dagersperioden (hold musen over et tall for antall målinger). Høyeste og laveste målinger siden 2008 ligger under <a href="#opinion/mhistorisk">Målinger og valgkamper</a>. Kilde: {POP}, egne beregninger. {VALGDIR}.</p>
    </Seksjon>
  );
}

// ---------- Ett parti ----------
function Partiprofil({ d, partier }: { d: MalingData; partier: string[] }) {
  const [p, setP] = useState(partier[0]);
  const id = partiId(p) || '';
  const mnd = d.snitt.map((s) => ({ k: s.mnd, v: maalt(s.p[p]), m: s.m[p] }));
  const sist12 = d.malinger.filter((m) => m.d > leggTilDager(idag(), -365));
  const under4 = sist12.filter((m) => (maalt(m.p[p]) ?? 99) < 4).length;
  const naa = vinduSnitt(d.malinger, idag(), p);
  const iReg = REGJERINGER.filter((r) => r.partier.includes(id));
  const t = { kat: mnd.map((x) => mndNavn(x.k)), dager: mnd.map((x) => `${x.k}-15`) };
  const k = kontekst(t, ['valg', 'regjering', 'partileder'], true);
  const valgAar = Object.keys(d.valg || {}).sort();
  const hist: GrafSpec = {
    id: `pa-m-profil-${id}`, tittel: `${kortNavn(p)} siden 2008`, undertittel: 'Prosent. Poll of polls sitt månedssnitt, med valg, regjeringsskifter og partilederbytter og regjeringsperiodene',
    kilde: POP, datatype: 'maling', form: 'linje', enhet: '%', desimaler: 1, skraEtiketter: true, kobleHull: true,
    kategorier: t.kat, serier: [{ navn: kortNavn(p), farge: farge(p), data: mnd.map((x) => x.v) }],
    markeringer: k.markeringer, omrader: k.omrader, referanselinjer: [{ verdi: 4, tekst: 'Sperregrensen' }],
    merknad: 'Hendelsene viser bare når noe skjedde, ikke at det forklarer endringene.',
  };
  const mandat: GrafSpec = {
    id: `pa-m-profil-man-${id}`, tittel: `${kortNavn(p)}: beregnede mandater`, undertittel: 'Mandater med månedssnittet, beregnet av Poll of polls',
    kilde: `${POP} (mandatberegning)`, datatype: 'maling', form: 'linje', enhet: 'mandater', skraEtiketter: true,
    kategorier: t.kat, serier: [{ navn: 'Mandater', farge: farge(p), data: mnd.map((x) => (x.v == null ? null : x.m ?? null)) }],
  };
  const valg: GrafSpec = {
    id: `pa-m-profil-valg-${id}`, tittel: `${kortNavn(p)}: siste måned før valget og valgresultatet`, undertittel: 'Prosent. Snitt av målingene de siste 30 dagene før valgdagen',
    kilde: `${KILDE_EGEN}. ${VALGDIR}`, datatype: 'egen', form: 'stolpe', enhet: '%', desimaler: 1, kategorier: valgAar,
    serier: [
      { navn: 'Målingene', farge: '#C9C5BB', data: valgAar.map((a) => (VALGDAGER[a] ? vinduSnitt(d.malinger, leggTilDager(VALGDAGER[a], -1), p).v : null)) },
      { navn: 'Valgresultat', farge: farge(p), data: valgAar.map((a) => resultatFor(d.valg[a], p) ?? null) },
    ],
  };
  const perByra = useMemo(() => {
    const ms = d.malinger.filter((m) => m.d > leggTilDager(idag(), -180));
    const g = new Map<string, number[]>();
    for (const m of ms) { const v = maalt(m.p[p]); if (v != null) g.set(m.b, [...(g.get(m.b) || []), v]); }
    return [...g.entries()].map(([b, v]) => ({ b, n: v.length, s: rund(snittAv(v)!) })).sort((a, b) => b.n - a.n);
  }, [d, p]);
  return (
    <Seksjon tittel="Partiprofil" hoyre={<Segment etikett="Parti" verdi={p} sett={setP} valg={partier.map((x) => ({ id: x, navn: kortNavn(x) }))} />}>
      <div className="stats kompakt">
        <Stat tall={`${fmt(naa.v)} %`} etikett="snitt siste 30 dager" hint={`${naa.n} målinger`} />
        <Stat tall={`${fmt(resultatFor(d.valg?.[SISTE_VALG[0]], p))} %`} etikett={`valget ${SISTE_VALG[0]}`} />
        <Stat tall={`${under4} av ${sist12.length}`} etikett="målinger under 4 % siste år" />
        <Stat tall={iReg.length ? iReg.map((r) => `${r.fra.slice(0, 4)}-${r.til ? r.til.slice(0, 4) : ''}`).join(', ') : 'Nei'} etikett="i regjering" hint={iReg.length ? iReg.map((r) => r.navn).join('; ') : 'ikke siden 2005'} />
      </div>
      <Graf spec={hist} hoyde={380} />
      <div className="rutenett-2">
        <Graf spec={valg} />
        <Graf spec={mandat} />
      </div>
      {perByra.length > 0 && <p className="dempet liten-tekst">Snitt per institutt siste seks måneder: {perByra.map((x) => `${x.b} ${fmt(x.s)} % (${x.n})`).join(', ')}.</p>}
    </Seksjon>
  );
}

// ---------- Spredning ----------
function Spredning({ d, partier }: { d: MalingData; partier: string[] }) {
  const per = usePeriode('730');
  const [valgte, setValgte] = useState<string[]>(partier.slice(0, 3));
  const mnd = [...new Set(d.malinger.filter((m) => m.d >= per.fra && m.d <= per.til).map((m) => m.d.slice(0, 7)))].sort();
  const sd = (p: string, k: string) => {
    const v = d.malinger.filter((m) => m.d.startsWith(k)).map((m) => maalt(m.p[p])).filter((x): x is number => x != null);
    if (v.length < 4) return null;
    const s = snittAv(v)!; return rund(Math.sqrt(v.reduce((a, x) => a + (x - s) ** 2, 0) / (v.length - 1)));
  };
  const aktive = partier.filter((p) => valgte.includes(p));
  const spec: GrafSpec = {
    id: `pa-m-spredning-${per.periode}-${aktive.join('')}`, tittel: 'Spredning mellom målingene', undertittel: `Standardavvik mellom målingene i hver måned, prosentpoeng. ${per.navn[0].toUpperCase()}${per.navn.slice(1)}`,
    kilde: KILDE_EGEN, datatype: 'egen', form: 'linje', enhet: 'pp', desimaler: 1, skraEtiketter: mnd.length > 14, kobleHull: false,
    kategorier: mnd.map(mndNavn), serier: aktive.map((p) => ({ navn: kortNavn(p), farge: farge(p), data: mnd.map((k) => sd(p, k)) })),
    merknad: 'Bare måneder med minst fire målinger. Standardavviket viser hvor ulike målingene er, og er ikke det samme som feilmarginen i én måling. Det påvirkes av utvalgsfeil, forskjeller mellom instituttene og reelle endringer i løpet av måneden.',
  };
  return (
    <>
      <h3 className="underoverskrift">Spredning mellom målingene</h3>
      <div className="lokale-filtre"><PeriodeFilter verdi={per.periode} sett={per.setPeriode} egen={per.egen} settEgen={per.setEgen} /><PartiVelger partier={partier} valgt={valgte} sett={setValgte} /></div>
      <Graf spec={spec} />
    </>
  );
}

// ---------- Institutter ----------
function Malingsmetode({ d, partier }: { d: MalingData; partier: string[] }) {
  return (
    <details className="metodeboks">
      <summary>Målingsmetode</summary>
      <p>Månedssnittet er Poll of polls sitt snitt av alle nasjonale målinger i måneden. Glidende snitt og endringer er egne beregninger: enkle gjennomsnitt av målingene i et vindu på 30 dager, uten vekting for institutt eller utvalg. Poll of polls oppgir publiseringsdato, men ikke feltperiode eller antall spurte.</p>
      <p>Med om lag 1000 spurte er feilmarginen rundt 2,5 prosentpoeng for et parti på 20 prosent og 1,2 prosentpoeng for et parti på 4 prosent.</p>
      <Spredning d={d} partier={partier} />
    </details>
  );
}

function ByraPerParti({ d, partier }: { d: MalingData; partier: string[] }) {
  const per = usePeriode('730');
  const [p, setP] = useState(partier[0]);
  const ms = d.malinger.filter((m) => m.d >= per.fra && m.d <= per.til);
  const byraer = [...new Set(ms.map((m) => m.b))].filter((b) => ms.filter((m) => m.b === b).length >= 4);
  const mnd = [...new Set(ms.map((m) => m.d.slice(0, 7)))].sort();
  const snittMnd = new Map(d.snitt.map((s) => [s.mnd, s]));
  const spec: GrafSpec = {
    id: `pa-m-byralinjer-${partiId(p)}-${per.periode}`, tittel: `${kortNavn(p)} målt av hvert institutt`, undertittel: `Prosent. Snitt av instituttets målinger per måned, ${per.navn}. Grå linje: Poll of polls sitt snitt`,
    kilde: KILDE_EGEN, datatype: 'egen', form: 'linje', enhet: '%', desimaler: 1, skraEtiketter: mnd.length > 14, kobleHull: true, kategorier: mnd.map(mndNavn),
    serier: [
      ...byraer.map((b, i) => ({ navn: b, farge: ['#0A0A0A', '#3D99C7', '#E5402A', '#2E9E6E', '#C9A227', '#7D5BA6', '#685048', '#A8A39A'][i % 8], data: mnd.map((k) => { const v = ms.filter((m) => m.b === b && m.d.startsWith(k)).map((m) => maalt(m.p[p])).filter((x): x is number => x != null); const s = snittAv(v); return s == null ? null : rund(s); }) })),
      { navn: 'Snitt (alle)', farge: '#C9C5BB', data: mnd.map((k) => maalt(snittMnd.get(k)?.p[p])) },
    ],
    merknad: 'Institutter med færre enn fire målinger i perioden er utelatt. De fleste institutter måler én til to ganger i måneden, så enkeltmåneder kan være én måling.',
  };
  return (
    <Seksjon tittel="Avvik per målingsinstitutt" hoyre={<Segment etikett="Parti" verdi={p} sett={setP} valg={partier.map((x) => ({ id: x, navn: kortNavn(x) }))} />}>
      <div className="lokale-filtre"><PeriodeFilter verdi={per.periode} sett={per.setPeriode} egen={per.egen} settEgen={per.setEgen} /></div>
      <Byraer d={d} partier={partier} parti={p} fra={per.fra.slice(0, 7)} />
      <Graf spec={spec} hoyde={380} />
    </Seksjon>
  );
}

