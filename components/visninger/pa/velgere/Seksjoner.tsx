'use client';
// Fanen Velgerne, tematisk inndelt. Alt innhold fra de gamle underfanene (2025, 2023, over tid) er med, plassert der det hører hjemme.
import { BOK_MERKNAD } from '@/lib/boklisens';
import { useMemo, useState } from 'react';
import { Metode } from '../../../Metode';
import { Seksjon, Segment, Stat } from '../../../felles';
import { Graf } from '../../../Graf';
import type { GrafSpec } from '@/lib/graf';
import { PaVelgere, VELGER_NOKKEL, VELGER_FAKTA, sakSpecs, atferdSpecs } from '../Velgere';
import {
  useVelgerTabeller, useVelgerSsb, type Tabeller, type VelgerSsb, type ValgSum, type RapportTabell,
  ssbParti, partiNavn, partiFargeV, PARTI_REKKE, OMRADER, iOmrade, kildeTekst, KILDEKORT, SSB_LISENS,
} from './data';
import { KubeGraf, RapportGraf, TabellVelger, FilterLinje, useVFilter, finn, medTema, partiokonomi, Fordypning, Datatyper, VFilterTilbyder } from './Visning';

export type VelgerFane = 'sammendrag' | 'vandring' | 'profil' | 'saker' | 'holdning' | 'historikk' | 'kilder';

export function Velgerne({ fane }: { fane: VelgerFane }) {
  const { t, feil } = useVelgerTabeller();
  const { s } = useVelgerSsb();
  return (
    <VFilterTilbyder fra={fane === 'historikk' ? historikkFra('st') : undefined}>
      <div className={`velgere velgere-${fane}`}>
      {feil && <p className="dempet">Klarte ikke å laste tabellene fra valgforskningen.</p>}
      {fane === 'sammendrag' && <Sammendrag t={t} s={s} />}
      {fane === 'vandring' && <Vandringer t={t} s={s} />}
      {fane === 'profil' && <Profiler t={t} s={s} />}
      {fane === 'saker' && <Saker t={t} s={s} />}
      {fane === 'holdning' && <Holdninger t={t} s={s} />}
      {fane === 'historikk' && <Historikk t={t} s={s} />}
      {fane === 'kilder' ? <KilderBoks t={t} s={s} /> : <p className="dempet liten-tekst">Kilden står under hver graf. Datatyper, fullstendige referanser og bruksvilkår: <a href="#opinion/vkilder">Kilder og metode</a>.</p>}
      </div>
    </VFilterTilbyder>
  );
}
type P = { t: Tabeller | null; s?: VelgerSsb };
// Historikk viser de seks siste valgene først: stortingsvalgene 2005-2025 eller lokalvalgene 2003-2023
const historikkFra = (type: 'st' | 'ko' | 'fy') => (type === 'st' ? '2005' : '2001');
type Kilde2 = 'forskning' | 'ssb';
const KILDEVALG: { id: Kilde2; navn: string }[] = [{ id: 'forskning', navn: 'Valgforskningen' }, { id: 'ssb', navn: 'SSB' }];

// ---------- Valgresultater ----------
const BLOKK_RG = ['A', 'SV', 'Sp', 'R', 'MDG'];
const BLOKK_B = ['H', 'FrP', 'V', 'KrF'];
/** Andel av godkjente stemmer per parti, gruppert til dashbordets partier (resten = Andre). */
function andeler(st: Record<string, number> | undefined) {
  if (!st) return null;
  const sum = Object.values(st).reduce((a, b) => a + b, 0);
  if (!sum) return null;
  const ut: Record<string, number> = {};
  for (const [k, v] of Object.entries(st)) { const p = ssbParti(k) || 'Andre'; ut[p] = (ut[p] || 0) + v; }
  return Object.fromEntries(Object.entries(ut).map(([k, v]) => [k, Math.round((v / sum) * 1000) / 10]));
}
function fyLandAndeler(s?: VelgerSsb) {
  const k = s?.valg.fyLand;
  if (!k) return null;
  const par = k.dims.find((d) => d.kode === 'PolitParti');
  const tid = k.dims.find((d) => d.kode === 'Tid');
  const inn = k.dims.find((d) => d.kode === 'ContentsCode');
  if (!par || !tid || !inn) return null;
  // Tabell 14377 har stemmer med og uten Oslo; bruk tallene med Oslo (bystyrevalget regnes med for hele landet)
  const pros = inn.verdier.find(([kode]) => /prosent/i.test(kode))?.[0];
  const stemmeKode = inn.verdier.find(([kode]) => kode === 'StemmerInklOslo')?.[0] || inn.verdier[0][0];
  const ut: Record<string, Record<string, number>> = {};
  const idx = (pi: number, ii: number, ti: number) => {
    const valg: Record<string, number> = { PolitParti: pi, ContentsCode: ii, Tid: ti };
    return k.dims.reduce((s, d) => s * d.verdier.length + valg[d.kode], 0);
  };
  tid.verdier.forEach(([a], ti) => {
    const stemmer: Record<string, number> = {};
    par.verdier.forEach(([pk], pi) => {
      const ii = inn.verdier.findIndex(([kode]) => kode === (pros || stemmeKode));
      const v = k.v[idx(pi, ii, ti)];
      if (v != null && !/^(00|0|Total|I alt)$/i.test(pk)) stemmer[pk] = v;
    });
    if (Object.keys(stemmer).length) ut[a] = pros ? Object.fromEntries(Object.entries(stemmer).reduce((m, [pk, v]) => { const p = ssbParti(pk) || 'Andre'; m.set(p, Math.round(((m.get(p) || 0) + v) * 10) / 10); return m; }, new Map<string, number>())) : andeler(stemmer)!;
  });
  return ut;
}
function resultatSerie(s: VelgerSsb | undefined, type: 'st' | 'ko' | 'fy') {
  if (!s) return {} as Record<string, Record<string, number>>;
  if (type === 'fy') { const f = fyLandAndeler(s); if (f && Object.keys(f).length) return f; }
  const v: ValgSum | undefined = s.valg[type];
  return Object.fromEntries(Object.entries(v?.aar || {}).map(([a, x]) => [a, andeler(x.land) || {}]).filter(([, x]) => Object.keys(x).length));
}
// Sakene i spørsmålet om sakseierskap (tabell 5.5) og kategoriene i spørsmålet om viktigste sak (tabell 5.1)
const SAK_KOBLING: Record<string, string> = {
  Skatt: 'Skatter og avgifter', Helse: 'Helse', Forsvar: 'Utenriks- og forsvarspolitikk', Miljø: 'Miljø og klima', Innvandring: 'Innvandring',
  Skole: 'Skole og utdanning', Fordeling: 'Sosial utjevning og fattigdom', Familie: 'Barne- og familiepolitikk', Eldre: 'Eldreomsorg og pensjon',
  Distrikt: 'Distriktspolitikk', Samferdsel: 'Samferdsel',
};
const VALGNAVN = { st: 'Stortingsvalg', ko: 'Kommunestyrevalg', fy: 'Fylkestingsvalg' };

// ---------- Sammendrag ----------
/** Lenke fra en graf på forsiden til underfanen med hele analysen. */
function Videre({ til, tekst }: { til: string; tekst: string }) {
  return <a className="velger-videre" href={`#opinion/${til}`}>{tekst} →</a>;
}
function Sammendrag({ t }: P) {
  const n = VELGER_NOKKEL;
  const saker = sakSpecs();
  const atferd = atferdSpecs();
  const fmtP = (v: number | null | undefined) => (v == null ? '–' : `${String(v).replace('.', ',')} %`);
  // Sakseierskap: et eget spørsmål (hvilket parti har best politikk), holdt atskilt fra viktigheten
  const t55 = finn(t, 'km25-t5.5');
  const viktig = D_SAKER(saker);
  const eierskap = t55 ? t55.kolonner.map((sak, ki) => {
    const eiere = t55.rader.map((p, pi) => [p, t55.data[pi][ki]] as const).filter(([p, v]) => typeof v === 'number' && PARTI_REKKE.includes(p)).sort((x, y) => (y[1] as number) - (x[1] as number));
    const kat = SAK_KOBLING[sak];
    return { sak, kat, viktig: kat ? viktig[kat] ?? null : null, eiere: eiere.slice(0, 2) as (readonly [string, number])[] };
  }).filter((x) => x.eiere.length).sort((x, y) => (y.viktig ?? -1) - (x.viktig ?? -1)).slice(0, 6) : [];
  return (
    <div className="velger-forside">
      <div className="stats kompakt velger-nokkel">
        <Stat tall={fmtP(n.byttet)} etikett="byttet parti" hint="2021-2025, av dem som stemte ved begge valg. Valgundersøkelse" />
        <Stat tall={fmtP(n.inklHjemme)} etikett="endret stemmegivning" hint="2021-2025, medregnet inn og ut av hjemmesitting. Valgundersøkelse" />
        <Stat tall={fmtP(n.blokk)} etikett="krysset blokkgrensen" hint={`2021-2025, av dem som stemte ved begge valg (${n.innadBlokk} % byttet innad). Valgundersøkelse`} />
        <Stat tall={fmtP(n.forValgkamp)} etikett="bestemt før valgkampen" hint="Stortingsvalget 2025. Valgundersøkelse" />
      </div>

      <Seksjon tittel="Viktigste saker og sakseierskap" hoyre={<Videre til="vsaker" tekst="Utvikling siden 2005" />}>
        <div className="rutenett-2 velger-par">
          <Graf spec={saker.viktig} hoyde={340} />
          <Graf spec={saker.endring} hoyde={340} />
        </div>
        {eierskap.length > 0 && <div className="velger-eierskap">
          <h3 className="underoverskrift">Hvilket parti har best politikk på saken?</h3>
          <div className="tabell-rull">
            <table data-bok="" className="pa-tabell velger-eier-tabell"><caption className="bok-merknad">{BOK_MERKNAD}</caption>
              <thead><tr><th>Sak</th><th className="tall">Viktig {saker.aar}</th><th>Best politikk</th><th>Nest flest</th></tr></thead>
              <tbody>{eierskap.map((x) => (
                <tr key={x.sak}>
                  <td>{x.kat || x.sak}</td>
                  <td className="tall">{x.viktig != null ? `${x.viktig} %` : '–'}</td>
                  {x.eiere.map(([p, v], i) => <td key={i}><i className="prikk" style={{ background: partiFargeV(p) }} />{partiNavn(p)} <span className="dempet">{v} %</span></td>)}
                  {x.eiere.length < 2 && <td />}
                </tr>))}
              </tbody>
            </table>
          </div>
          <p className="dempet liten-tekst">To ulike spørsmål i valgundersøkelsen {saker.aar}: hvilke saker som var viktigst for egen stemmegivning (tabell 5.1), og hvilket parti velgerne mener har best politikk på saken (tabell 5.5, prosent av alle, «ingen/vet ikke» holdt utenfor). Kategoriene i de to spørsmålene er ikke helt like.</p>
        </div>}
      </Seksjon>

      <Seksjon tittel="Velgervandringer" hoyre={<Videre til="vvandring" tekst="Alle vandringer" />}>
        <div className="rutenett-2 velger-par">
          <Graf spec={atferd.bytte} hoyde={300} />
          <Graf spec={atferd.lojal} hoyde={300} />
        </div>
      </Seksjon>

      <Seksjon tittel="Hovedfunn">
        <ul className="funn-liste">{VELGER_FAKTA.slice(0, 4).map((f) => <li key={f.tekst}>{f.tekst} <span className="dempet liten-tekst">({f.kilde}, s. {f.side})</span></li>)}</ul>
      </Seksjon>
      <details className="metodeboks">
        <summary>Flere funn fra valgforskningen ({Math.max(0, VELGER_FAKTA.length - 4)})</summary>
        <ul className="funn-liste">{VELGER_FAKTA.slice(4).map((f) => <li key={f.tekst}>{f.tekst} <span className="dempet liten-tekst">({f.kilde}, s. {f.side})</span></li>)}</ul>
      </details>
    </div>
  );
}
/** Viktighet per kategori ved siste valgundersøkelse (fra grafen, så tallene er de samme). */
function D_SAKER(x: ReturnType<typeof sakSpecs>) {
  return Object.fromEntries(x.viktig.kategorier.map((k, i) => [k, x.viktig.serier[0].data[i]])) as Record<string, number | null>;
}

// ---------- Velgervandringer ----------
function Vandringer({ t, s }: P) {
  const [periode, setPeriode] = useState<'stortinget' | 'lokal'>('stortinget');
  const [kilde, setKilde] = useState<Kilde2>('forskning');
  return (
    <>
      <Segment etikett="Valg" verdi={periode} sett={setPeriode} valg={[{ id: 'stortinget', navn: 'Stortingsvalg' }, { id: 'lokal', navn: 'Lokalvalg 2019-2023' }]} />
      {periode === 'stortinget' ? <>
        <PaVelgere deler={['strommer']} />
        <div className="lokale-filtre"><Segment etikett="Kilde for fra og til" verdi={kilde} sett={setKilde} valg={KILDEVALG} /></div>
        {kilde === 'forskning' ? <PaVelgere deler={['partiForParti']} /> : (
          <Seksjon tittel="Parti for parti">
            <div className="rutenett-2">
              <KubeGraf id="vv-gikk" kube={s?.kuber['gikk-til']} x="PolitPartiNeste" tittel="Hvor gikk partiets velgere?" undertittel="Prosent av partiets velgere, stemmegivning ved neste valg" skjulKoder={['T00']} />
              <KubeGraf id="vv-kom" kube={s?.kuber['kom-fra']} x="PolitPartiForrige" tittel="Hvor kom partiets velgere fra?" undertittel="Prosent av partiets velgere, stemmegivning ved forrige valg" skjulKoder={['F00']} />
            </div>
          </Seksjon>
        )}
        <PaVelgere deler={['netto25', 'nettoHist', 'bytte']} />
        <details className="metodeboks">
          <summary>Mer fra valgforskningen: mobilisering, beslutningstidspunkt og taktisk stemmegivning</summary>
          <div className="rutenett-2">
            <RapportGraf t={finn(t, 'km25-f16.4')} />
            <RapportGraf t={finn(t, 'km25-f6.4')} />
          </div>
          <div className="rutenett-2">
            <RapportGraf t={finn(t, 'km25-f6.2')} />
            <RapportGraf t={finn(t, 'km25-f6.1')} />
          </div>
          <TabellVelger etikett="Flere tabeller om velgervandringer" tabeller={medTema(t, 'vandring', 'lojalitet', 'beslutningstidspunkt', 'taktisk').filter((x) => !['km25-f16.4', 'km25-f6.4', 'km25-f6.2', 'km25-f6.1'].includes(x.id))} />
        </details>
      </> : <PaVelgere deler={['lokal23']} />}
    </>
  );
}

// ---------- Velgerprofiler ----------
const PROFILER = [
  { id: 'parti-kjonn', navn: 'Kjønn', dim: 'Kjonn' },
  { id: 'parti-alder', navn: 'Alder', dim: 'Alder' },
  { id: 'parti-kjonn-alder', navn: 'Kjønn og alder', dim: 'Alder' },
  { id: 'parti-utdanning', navn: 'Utdanning', dim: 'UtdanNivaa' },
  { id: 'parti-inntekt', navn: 'Inntekt', dim: 'BruttoInnte' },
  { id: 'parti-arbeid', navn: 'Arbeidsstatus', dim: 'ArbStyrkStatus' },
  { id: 'parti-yrke-sektor', navn: 'Offentlig og privat sektor', dim: 'Sektor710' },
  { id: 'parti-yrke-sektor:Yrke', navn: 'Yrke', dim: 'Yrke' },
  { id: 'parti-yrke-sektor:NACE2007', navn: 'Næring', dim: 'NACE2007' },
  { id: 'parti-innvandring', navn: 'Innvandringsbakgrunn', dim: 'InnvandrLandbakgr' },
];
function Profiler({ t, s }: P) {
  const [p, setP] = useState(PROFILER[1].id);
  const [modus, setModus] = useState<'gruppe' | 'tid' | 'sammenlign'>('gruppe');
  const prof = PROFILER.find((x) => x.id === p)!;
  const kube = s?.kuber[prof.id.split(':')[0]];
  // Dimensjoner i samme tabell som ikke er valgt, låses til totalen
  const faste: Record<string, string> = {};
  if (prof.id.startsWith('parti-yrke-sektor')) for (const d of ['Sektor710', 'NACE2007', 'Yrke']) if (d !== prof.dim) faste[d] = d === 'Sektor710' ? 'ALLE' : d === 'NACE2007' ? '00-99' : (kube?.dims.find((x) => x.kode === 'Yrke')?.verdier.find(([, n]) => /alle|i alt/i.test(n))?.[0] || '');
  const merknad = 'Valgundersøkelsen (ISF og SSB). Andelen i gruppen som stemte på partiet. Undergruppene er små, og SSB oppgir ikke gruppestørrelsen i tabellen. Forskjeller på noen få prosentpoeng er usikre.';
  return (
    <>
      <FilterLinje vis={['partier']} />
      <Seksjon tittel="Partivalg etter bakgrunn: oppslutning i hver gruppe" hoyre={
        <label className="velger-etikett">Bakgrunn
          <select className="sesjonvelger" value={p} onChange={(e) => setP(e.target.value)}>{PROFILER.map((x) => <option key={x.id} value={x.id}>{x.navn}</option>)}</select>
        </label>
      }>
        <Segment etikett="Visning" verdi={modus} sett={setModus} valg={[{ id: 'gruppe', navn: 'Hva gruppen stemmer' }, { id: 'tid', navn: 'Partiet over tid' }, { id: 'sammenlign', navn: 'Sammenlign valg' }]} />
        {modus === 'gruppe' && <KubeGraf key={`g${p}`} id={`pr-g-${p}`} kube={kube} x="PolitParti" tittel={`Partivalg etter ${prof.navn.toLowerCase()}`} undertittel="Prosent" faste={faste} merknad={merknad} />}
        {modus === 'tid' && <KubeGraf key={`t${p}`} id={`pr-t-${p}`} kube={kube} x="Tid" serie={prof.dim} startvalg={{ PolitParti: '03' }} faste={faste} tittel={`Oppslutning etter ${prof.navn.toLowerCase()}`} undertittel="Prosent" merknad={merknad} />}
        {modus === 'sammenlign' && <KubeGraf key={`s${p}`} id={`pr-s-${p}`} kube={kube} x={prof.dim} serie="Tid" startvalg={{ PolitParti: '03' }} faste={faste} startSerier={['2021', '2025']} tittel={`Oppslutning etter ${prof.navn.toLowerCase()}, valg mot valg`} undertittel="Prosent" merknad={merknad} />}
      </Seksjon>
      <Seksjon tittel="Partienes velgergrunnlag: sammensetningen av partiets velgere">
        <p className="dempet liten-tekst">Prosentene er andeler av partiets velgere, ikke oppslutning i gruppen. SSB har tall for lokalvalg, valgforskningen for stortingsvalget 2025.</p>
        <div className="rutenett-2">
          <KubeGraf id="pr-lokprofil" kube={s?.kuber['lokal-partiprofil']} x="PolitParti" tittel="Partiprofiler ved lokalvalg" undertittel="Prosent av partiets velgere" startvalg={{ Alder: '25-44' }} merknad="Lokalvalgundersøkelsen (SSB). Kolonnene for hvert parti summerer til 100 innenfor hver bakgrunnsvariabel." />
          <TabellVelger etikett="Velgerprofiler i valgforskningen" tabeller={medTema(t, 'profil')} />
        </div>
      </Seksjon>
      <details className="metodeboks">
        <summary>Kjønnsgap, unge velgere og utdanning over tid</summary>
        <div className="rutenett-2">
          <KubeGraf id="pr-kjonn" kube={s?.kuber['parti-kjonn']} x="Tid" serie="Kjonn" startvalg={{ PolitParti: '02' }} skjulKoder={['0']} tittel="Kjønnsforskjeller i partivalg 1969-2025" undertittel="Prosent av menn og kvinner som stemte på partiet" merknad={merknad} />
          <KubeGraf id="pr-unge" kube={s?.kuber['parti-kjonn-alder']} x="Tid" serie="PolitParti" faste={{ Kjonn: '0' }} startvalg={{ Alder: '18-34' }} startSerier={['01', '03', '02', '06', '55']} tittel="Partivalg i aldersgrupper 1997-2025" undertittel="Prosent" merknad={merknad} />
        </div>
        <div className="rutenett-2">
          <KubeGraf id="pr-utd" kube={s?.kuber['parti-utdanning']} x="Tid" serie="UtdanNivaa" faste={{ Kjonn: '0' }} startvalg={{ PolitParti: '03' }} tittel="Partivalg etter utdanning 1997-2025" undertittel="Prosent" merknad={merknad} />
          <TabellVelger etikett="Kjønnsgap i valgforskningen" tabeller={medTema(t, 'kjonnsgap')} />
        </div>
      </details>
    </>
  );
}

// ---------- Saker og sakseierskap ----------
const pTekst = (v: number) => `${v > 0 ? '+' : ''}${Math.round(v * 10) / 10}`.replace('.', ',');
function Saker({ t, s }: P) {
  const [kilde, setKilde] = useState<Kilde2>('forskning');
  const { f } = useVFilter();
  const o = OMRADER.find((x) => x.id === f.omrade);
  const nokkel = t?.saksnokkel || {};
  const t51 = finn(t, 'km25-t5.1');
  const t55 = finn(t, 'km25-t5.5');
  const t55e = finn(t, 'km25-t5.5-endring');
  const radIOmr = (tab?: RapportTabell) => (tab ? tab.rader.filter((r) => iOmrade(r, f.omrade, nokkel)) : []);
  const kolIOmr = (tab?: RapportTabell) => (tab ? tab.kolonner.filter((k) => iOmrade(k, f.omrade, nokkel)) : []);
  // Sammenstilling: hvor viktig er saken, og hvilket parti eier den?
  const sammenstilling = useMemo(() => {
    if (!t51 || !t55) return [];
    const i25 = t51.kolonner.indexOf('2025');
    const i21 = t51.kolonner.indexOf('2021');
    return t55.kolonner.map((sak, ki) => {
      const rad = t51.rader.find((r) => r === SAK_KOBLING[sak]) || t51.rader.find((r) => r.toLowerCase().startsWith(sak.toLowerCase()));
      const ri = rad ? t51.rader.indexOf(rad) : -1;
      const eiere = t55.rader.map((p, pi) => [p, t55.data[pi][ki]] as const).filter(([p, v]) => typeof v === 'number' && PARTI_REKKE.includes(p)).sort((a, b) => (b[1] as number) - (a[1] as number));
      const [eier, andel] = eiere[0] || ['', null];
      const ei = t55e ? t55e.rader.indexOf(eier) : -1;
      const endring = ei >= 0 ? t55e!.data[ei][t55e!.kolonner.indexOf(sak)] : null;
      return { sak, rad, viktig25: ri >= 0 ? t51.data[ri][i25] : null, viktig21: ri >= 0 ? t51.data[ri][i21] : null, eier, andel, nr2: eiere[1], endring };
    }).filter((x) => iOmrade(x.sak, f.omrade, nokkel));
  }, [t51, t55, t55e, f.omrade, nokkel]);
  const holdninger = finn(t, 'km25-t3.V2');
  const holdSpec: GrafSpec | null = useMemo(() => {
    if (!holdninger || !f.omrade) return null;
    const rader = holdninger.rader.filter((r) => iOmrade(r, f.omrade, nokkel));
    if (!rader.length) return null;
    const k25 = holdninger.kolonner.indexOf('Opinionsbalanse 2025');
    const k21 = holdninger.kolonner.indexOf('Opinionsbalanse 2021');
    const tall = (v: unknown) => (typeof v === 'number' ? v : null);
    return {
      id: `hold-${f.omrade}`, tittel: `Holdninger: ${o?.navn}`, undertittel: 'Opinionsbalanse: andel enig minus andel uenig, prosentpoeng', kilde: kildeTekst(holdninger), datatype: 'valgundersokelse', enhet: 'pp', form: 'liggende',
      kategorier: rader,
      serier: [{ navn: '2025', farge: '#0A0A0A', data: rader.map((r) => tall(holdninger.data[holdninger.rader.indexOf(r)][k25])) }, { navn: '2021', farge: '#3D99C7', data: rader.map((r) => tall(holdninger.data[holdninger.rader.indexOf(r)][k21])) }],
      merknad: 'Over null: flere er enige enn uenige i påstanden.',
    };
  }, [holdninger, f.omrade, o, nokkel]);
  const relevante = (t?.tabeller || []).filter((x) => f.omrade && x.politikkomrader.includes(f.omrade) && !['km25-t5.1', 'km25-t5.4', 'km25-t5.5', 'km25-t5.5-endring', 'km25-t3.V2'].includes(x.id) && x.kilde !== 'VKS2017');
  const ssbSaker = o?.ssb?.length ? o.ssb : undefined;
  return (
    <>
      <FilterLinje vis={['omrade']} />
      {sammenstilling.length > 0 && <Seksjon tittel="Viktighet og sakseierskap, 2025">
        <div className="tabell-rull">
          <table data-bok="" className="pa-tabell velger-eier-tabell"><caption className="bok-merknad">{BOK_MERKNAD}</caption>
            <thead><tr><th>Sak</th><th className="tall">Viktig sak</th><th>Best politikk</th><th>Nest størst andel</th></tr></thead>
            <tbody>{[...sammenstilling].sort((a, b) => (Number(b.viktig25) || 0) - (Number(a.viktig25) || 0)).map((x) => (
              <tr key={x.sak}>
                <td><strong>{x.sak}</strong>{x.rad && x.rad !== x.sak ? <><br /><span className="dempet liten-tekst">Viktighet gjelder {x.rad.toLowerCase()}</span></> : null}</td>
                <td className="tall">{x.viktig25 != null ? `${x.viktig25} %` : '–'}{typeof x.viktig25 === 'number' && typeof x.viktig21 === 'number' && <span className="dempet liten-tekst"> ({pTekst(x.viktig25 - x.viktig21)})</span>}</td>
                <td><i className="prikk" style={{ background: partiFargeV(x.eier) }} /> {partiNavn(x.eier)} {x.andel != null ? `${x.andel} %` : ''}{typeof x.endring === 'number' && <span className="dempet liten-tekst"> ({pTekst(x.endring)})</span>}</td>
                <td>{x.nr2 ? <><i className="prikk" style={{ background: partiFargeV(x.nr2[0]) }} /> {partiNavn(x.nr2[0])} {x.nr2[1]} %</> : '–'}</td>
              </tr>))}
            </tbody>
          </table>
        </div>
        <p className="dempet liten-tekst">Endring fra 2021 i parentes, prosentpoeng. Kilde: {KILDEKORT.KM2025}, tabell 5.1 og 5.5.</p>
        <Metode tittel="To ulike spørsmål"><p>Viktig sak er andelen som nevner saken blant de to viktigste for stemmegivningen. Best politikk er andelen som mener partiet har best politikk på saken. Kategoriene er ikke helt like. Spørsmålet om best politikk gjaldt bare forsvar, mens viktighet gjelder utenriks- og forsvarspolitikk samlet, medregnet Ukraina og Israel-Palestina. Forsvar ble ikke spurt om i 2021, så endringen mangler. «Ingen/vet ikke» er holdt utenfor rangeringen.</p></Metode>
      </Seksjon>}
      <Seksjon tittel="Velgernes viktigste saker over tid" hoyre={<Segment etikett="Kilde" verdi={kilde} sett={setKilde} valg={[{ id: 'forskning', navn: 'Valgforskningen 2005-2025' }, { id: 'ssb', navn: 'SSB 1997-2025' }]} />}>
          {kilde === 'forskning' && t51 && <RapportGraf key={`51${f.omrade}`} t={t51} startVisning="rad" startRader={f.omrade && radIOmr(t51).length ? radIOmr(t51) : undefined} />}
          {kilde === 'ssb' && <KubeGraf key={`ssb${f.omrade}`} id="sak-ssb" kube={s?.kuber['viktigste-saker']} x="Tid" serie="ViktigsteSak" startSerier={ssbSaker || ['01', '07', '04', '05', '09']} tittel="Viktigste saker 1997-2025 (SSB)" undertittel="Prosent som nevner saken" merknad="Valgundersøkelsen. Velgerne kan nevne flere saker, så summen er over 100. Kategoriene er ikke de samme som i valgforskningens tabell, og seriene kan ikke skjøtes sammen." />}
        <TabellVelger key={`sak${f.omrade}`} etikett="Viktigste sak etter parti og valg" tabeller={medTema(t, 'saker').filter((x) => !f.omrade || x.politikkomrader.includes(f.omrade))} start="km25-t5.4" startRad={(x) => (f.omrade ? radIOmr(x)[0] : undefined)} />
      </Seksjon>
      <PaVelgere deler={['saker25']} />
      <Seksjon tittel="Sakseierskap: andel som mener partiet har best politikk">
        {t55 && <Eierskapstabell t={t55} endring={t55e} saker={kolIOmr(t55)} />}
        <TabellVelger etikett="Flere tabeller om sakseierskap" tabeller={medTema(t, 'sakseierskap').filter((x) => !['km25-t5.5', 'km25-t5.5-endring'].includes(x.id))} />
      </Seksjon>
      <Seksjon tittel="Velgernes og medienes dagsorden">
        <p className="dempet">Hva mediene skrev om i valgkampen, sammenlignet med hva velgerne sa var viktig. Medieanalysen måler andel setninger om temaet, ikke hvor viktig temaet var for valget.</p>
        <div className="rutenett-2">
          <RapportGraf t={finn(t, 'km25-t4.1')} />
          <TabellVelger etikett="Flere tabeller om mediedagsorden" tabeller={medTema(t, 'mediedagsorden').filter((x) => !['km25-t4.1', 'km25-t13.1'].includes(x.id))} />
        </div>
        <RangTabell t={finn(t, 'km25-t13.1')} omrade={f.omrade} nokkel={nokkel} />
      </Seksjon>
      {holdSpec && <Seksjon tittel={`Hva mener velgerne om ${o?.navn.toLowerCase()}?`}><Graf spec={holdSpec} hoyde={Math.max(220, holdSpec.kategorier.length * 44 + 60)} /></Seksjon>}
      {relevante.length > 0 && <Seksjon tittel={`Alle tabeller om ${o?.navn.toLowerCase()}`}><TabellVelger key={f.omrade} etikett="Tabell" tabeller={relevante} /></Seksjon>}
      <Fordypning t={t} tema={['saker', 'sakseierskap', 'mediedagsorden']} />
      {radIOmr(t51).length === 0 && f.omrade && <p className="dempet">Saken er ikke en egen kategori i spørsmålet om viktigste sak.</p>}
    </>
  );
}
/** Alle saker og partier i én tabell: andelen i 2025, med endringen fra 2021 under. */
function Eierskapstabell({ t, endring, saker }: { t: RapportTabell; endring?: RapportTabell; saker: string[] }) {
  const partier = t.rader.filter((r) => PARTI_REKKE.includes(r));
  const verdi = (tab: RapportTabell | undefined, p: string, sak: string) => { const v = tab?.data[tab.rader.indexOf(p)]?.[tab.kolonner.indexOf(sak)]; return typeof v === 'number' ? v : null; };
  return (
    <>
      <div className="tabell-rull">
        <table data-bok="" className="tall-tabell matrise"><caption className="bok-merknad">{BOK_MERKNAD}</caption>
          <thead><tr><th>Sak</th>{partier.map((p) => <th key={p} className="tall"><i className="prikk" style={{ background: partiFargeV(p) }} />{partiNavn(p)}</th>)}</tr></thead>
          <tbody>{(saker.length ? saker : t.kolonner).map((sak) => {
            const maks = Math.max(...partier.map((p) => verdi(t, p, sak) ?? 0));
            const spurt21 = partier.some((p) => verdi(endring, p, sak) != null);
            return (
              <tr key={sak}><td>{sak}{!spurt21 && <span className="dempet liten-tekst"> (ikke spurt i 2021)</span>}</td>{partier.map((p) => { const v = verdi(t, p, sak); const e = verdi(endring, p, sak); return (
                <td key={p} className="tall" style={v ? { background: `rgba(61,153,199,${Math.min(0.7, v / 55)})`, fontWeight: v === maks ? 600 : undefined } : undefined}>{v ?? '–'}{e != null && <><br /><span className="liten-tekst dempet">{pTekst(e)}</span></>}</td>); })}</tr>);
          })}</tbody>
        </table>
      </div>
      <p className="dempet liten-tekst">Prosent av alle spurte i 2025. Lite tall: endring fra 2021 i prosentpoeng. Uthevet: partiet med størst sakseierskap. Kilde: {kildeTekst(t)}.</p>
    </>
  );
}
function RangTabell({ t, omrade, nokkel }: { t?: RapportTabell; omrade: string; nokkel: Record<string, string> }) {
  if (!t) return null;
  return (
    <figure className="graf">
      <figcaption className="graf-hode"><div><span className="datatype datatype-medieanalyse">Medieanalyse og valgundersøkelse</span><h3>{t.tittel}</h3><p className="dempet">Rangering, 1 = mest omtalt eller viktigst</p></div></figcaption>
      <div className="tabell-rull">
        <table data-bok="" className="tall-tabell"><caption className="bok-merknad">{BOK_MERKNAD}</caption>
          <thead><tr><th>Tema</th>{t.kolonner.map((k) => <th key={k} className="tall">{k}</th>)}</tr></thead>
          <tbody>{t.rader.map((r, i) => <tr key={r} className={omrade && iOmrade(r, omrade, nokkel) ? 'rad-uthevet' : ''}><td>{r}</td>{t.data[i].map((v, j) => <td key={j} className="tall">{v ?? '–'}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <p className="dempet liten-tekst">Kilde: {kildeTekst(t)}.</p>
    </figure>
  );
}

// ---------- Politiske holdninger ----------
/** Påstandene i valgundersøkelsen 2025 med svarfordeling og endring i opinionsbalansen fra 2021. */
function Holdningssporsmal({ t }: P) {
  const { f } = useVFilter();
  const [q, setQ] = useState('');
  const [antall, setAntall] = useState(12);
  const tab = finn(t, 'km25-t3.V2');
  if (!tab) return null;
  const tall = (r: string, k: string) => { const v = tab.data[tab.rader.indexOf(r)][tab.kolonner.indexOf(k)]; return typeof v === 'number' ? v : null; };
  const ord = q.toLowerCase().split(/\s+/).filter(Boolean);
  const rader = tab.rader.filter((r) => iOmrade(r, f.omrade, t?.saksnokkel || {}) && ord.every((o) => r.toLowerCase().includes(o)));
  const sum = (a: number | null, b: number | null) => (a == null && b == null ? null : (a || 0) + (b || 0));
  const p = (v: number | null) => (v == null ? '–' : `${v} %`);
  return (
    <Seksjon tittel="Holdningsspørsmål i valgundersøkelsen 2025">
      <div className="lokale-filtre">
        <FilterLinje vis={['omrade']} />
        <input className="sokefelt" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Søk i påstandene" aria-label="Søk i påstandene" />
      </div>
      <p className="dempet liten-tekst">{rader.length} av {tab.rader.length} påstander</p>
      {rader.length > 0 && <div className="tabell-rull">
        <table data-bok="" className="pa-tabell"><caption className="bok-merknad">{BOK_MERKNAD}</caption>
          <thead><tr><th>Påstand</th><th className="tall">Enig</th><th className="tall">Både og</th><th className="tall">Uenig</th><th className="tall">Balanse 2025</th><th className="tall">Balanse 2021</th></tr></thead>
          <tbody>{rader.slice(0, antall).map((r) => { const b = tall(r, 'Opinionsbalanse 2025'); const b21 = tall(r, 'Opinionsbalanse 2021'); return (
            <tr key={r}><td style={{ whiteSpace: 'normal', minWidth: 220 }}>{r}</td><td className="tall">{p(sum(tall(r, 'Helt enig'), tall(r, 'Nokså enig')))}</td><td className="tall">{p(tall(r, 'Både og'))}</td><td className="tall">{p(sum(tall(r, 'Helt uenig'), tall(r, 'Nokså uenig')))}</td>
              <td className={`tall ${b != null && b > 0 ? 'opp' : b != null && b < 0 ? 'ned' : ''}`}>{b == null ? '–' : pTekst(b)}</td><td className="tall">{b21 == null ? <span className="dempet liten-tekst">ikke spurt</span> : pTekst(b21)}</td></tr>); })}</tbody>
        </table>
      </div>}
      {antall < rader.length && <button className="knapp knapp-lys vis-flere" onClick={() => setAntall(99)}>Vis alle {rader.length}</button>}
      <p className="dempet liten-tekst">Balanse: andel enig minus andel uenig, i prosentpoeng. Kilde: {kildeTekst(tab)}.</p>
      <Metode><p>Prosent av alle som svarte, medregnet «vet ikke». {tab.N ? `Antall svar: ${tab.N}. ` : ''}Spørsmål med elleve svaralternativer er slått sammen til fem i kilden. Abortspørsmålet hadde fire alternativer og mangler midtkategori.</p></Metode>
    </Seksjon>
  );
}
function Holdninger({ t, s }: P) {
  const { f } = useVFilter();
  const hold = medTema(t, 'holdninger').filter((x) => x.id !== 'km25-t3.V2' && (!f.omrade || x.politikkomrader.includes(f.omrade)));
  return (
    <>
      <Holdningssporsmal t={t} s={s} />
      <Seksjon tittel="Holdninger over tid og etter gruppe"><TabellVelger key={f.omrade} etikett="Spørsmål" tabeller={hold} /></Seksjon>
      <Seksjon tittel="Tillit til politikere og institusjoner">
        <KubeGraf id="ht-tillit" kube={s?.kuber.tillit} x="Tid" serie="InstitusjonOff" startSerier={['04', '02', '03', '06', '01']} faste={{}} startvalg={{ ContentsCode: 'HoyTillit', Alder: '999', Kjonn: '0', Stemt: '0' }} skjulKoder={['AntallPers']} tittel="Tillit til politiske institusjoner 2005-2025" undertittel="Prosent" merknad="Valgundersøkelsen (SSB). Velg høy eller lav tillit, og grupper i filtrene." />
        <div className="rutenett-2">
          <TabellVelger etikett="Tillit i valgforskningen" tabeller={medTema(t, 'tillit')} />
          <TabellVelger etikett="Demokrati og tilfredshet" tabeller={medTema(t, 'demokrati')} />
        </div>
      </Seksjon>
      <Seksjon tittel="Ideologi og regjeringspreferanser">
        <div className="rutenett-2">
          <TabellVelger etikett="Venstre og høyre" tabeller={medTema(t, 'ideologi', 'polarisering')} />
          <TabellVelger etikett="Regjering" tabeller={medTema(t, 'regjering')} />
        </div>
      </Seksjon>
      <Seksjon tittel="Politisk interesse og mediebruk">
        <div className="rutenett-2">
          <TabellVelger etikett="Politisk interesse" tabeller={medTema(t, 'interesse')} />
          <TabellVelger etikett="Mediebruk" tabeller={medTema(t, 'medier')} />
        </div>
        <TabellVelger etikett="Andre spørsmål" tabeller={medTema(t, 'annet')} />
      </Seksjon>
      <Fordypning t={t} tema={['ideologi', 'polarisering', 'holdninger', 'regjering', 'medier', 'profil', 'lokal', 'metode']} />
    </>
  );
}

// ---------- Valghistorikk ----------
function Historikk({ t, s }: P) {
  const { f } = useVFilter();
  const [aar, setAar] = useState('');
  const [delt, setDelt] = useState<'valgtype' | 'alder' | 'utdanning' | 'innvandring'>('valgtype');
  const res = resultatSerie(s, f.valgtype);
  const alleAar = Object.keys(res).sort().filter((a) => a >= f.fra && a <= f.til);
  const partier = (f.partier.length ? f.partier : [...PARTI_REKKE, 'Andre']).filter((p) => alleAar.some((a) => res[a]?.[p]));
  const resSpec: GrafSpec = {
    id: `vh-res-${f.valgtype}-${f.fra}${f.til}${partier.join('')}`, tittel: `${VALGNAVN[f.valgtype]}: oppslutning ${alleAar[0] || ''}-${alleAar[alleAar.length - 1] || ''}`, undertittel: 'Prosent av godkjente stemmer, hele landet',
    kilde: `SSB, statistikkbanken, tabell ${f.valgtype === 'st' ? '08092' : f.valgtype === 'ko' ? '01180' : '14377 og 01181'}`, datatype: 'valgresultat', enhet: '%', form: 'linje', desimaler: 1,
    kategorier: alleAar, serier: partier.map((p) => ({ navn: partiNavn(p), farge: partiFargeV(p), data: alleAar.map((a) => res[a]?.[p] ?? null) })),
    merknad: 'Rødt inkluderer Rød Valgallianse. Felleslister og små partier er med i «Andre».' + (f.valgtype === 'ko' ? ' Andelene er summert fra kommunene.' : ''),
  };
  // Mandater og blokker
  const mand = s?.valg.stMandater || {};
  const mAar = Object.keys(mand).sort().filter((a) => a >= f.fra && a <= f.til);
  const mPartier = (rad: Record<string, number>) => Object.entries(rad).reduce((m, [k, v]) => { const p = ssbParti(k) || 'Andre'; m[p] = (m[p] || 0) + v; return m; }, {} as Record<string, number>);
  const mandSpec: GrafSpec = {
    id: `vh-mand-${f.fra}${f.til}`, tittel: 'Mandater på Stortinget', undertittel: 'Antall representanter per parti', kilde: 'SSB, statistikkbanken, tabell 08219', datatype: 'valgresultat', enhet: 'mandater', form: 'stolpe', stablet: true,
    kategorier: mAar, serier: [...PARTI_REKKE, 'Andre'].map((p) => ({ navn: partiNavn(p), farge: partiFargeV(p), data: mAar.map((a) => mPartier(mand[a])[p] ?? null) })).filter((x) => x.data.some((v) => v)),
  };
  const [alleBlokk, setAlleBlokk] = useState(false);
  const blokkRader = mAar.filter((a) => alleBlokk || a >= '2005').map((a) => {
    const m = mPartier(mand[a]);
    const sum = Object.values(m).reduce((x, y) => x + y, 0);
    const rg = BLOKK_RG.reduce((x, p) => x + (m[p] || 0), 0);
    const b = BLOKK_B.reduce((x, p) => x + (m[p] || 0), 0);
    return { a, sum, rg, b, flertall: Math.floor(sum / 2) + 1 };
  });
  const blokkSpec: GrafSpec = {
    id: `vh-blokk-${f.fra}${f.til}${alleBlokk}`, tittel: 'Mandater etter dagens blokker', undertittel: 'Rødgrønne: A, SV, Sp, R, MDG. Borgerlige: H, FrP, V, KrF', kilde: 'SSB, statistikkbanken, tabell 08219', datatype: 'egen', enhet: 'mandater', form: 'linje',
    kategorier: blokkRader.map((x) => x.a), serier: [{ navn: 'Rødgrønne', farge: '#E5402A', data: blokkRader.map((x) => x.rg) }, { navn: 'Borgerlige', farge: '#0B2F6B', data: blokkRader.map((x) => x.b) }, { navn: 'Flertall', farge: '#7D7A74', data: blokkRader.map((x) => x.flertall) }],
    merknad: 'Wergeland Apenes sin summering av SSBs mandattall. Blokkene er dagens og passer på valgene fra 2005. Senterpartiet var del av borgerlige regjeringer før 2005, så summene før 2005 viser ikke datidens regjeringsalternativer. Antall mandater var 150 til 1973, 155 til 1985, 157 i 1985, 165 til 2005 og 169 fra 2005.',
  };
  // Geografi
  const v: ValgSum | undefined = f.valgtype === 'st' ? s?.valg.st : f.valgtype === 'ko' ? s?.valg.ko : s?.valg.fy;
  const geoAar = Object.keys(v?.aar || {}).sort();
  const valgtAar = aar && geoAar.includes(aar) ? aar : geoAar[geoAar.length - 1];
  const fylker = Object.entries(v?.aar[valgtAar]?.fylker || {}).map(([fk, st]) => ({ fk, navn: s?.fylkesnavn?.[fk] || fk, a: andeler(st) || {} })).sort((x, y) => x.navn.localeCompare(y.navn, 'nb'));
  const geoPartier = (f.partier.length ? f.partier : PARTI_REKKE).filter((p) => fylker.some((x) => x.a[p]));
  // Valgtyper side om side for ett parti
  const [sammenParti, setSammenParti] = useState('A');
  const st = resultatSerie(s, 'st'); const ko = resultatSerie(s, 'ko'); const fy = resultatSerie(s, 'fy');
  const typeAar = [...new Set([...Object.keys(st), ...Object.keys(ko), ...Object.keys(fy)])].sort().filter((a) => a >= Math.max(1975, +f.fra).toString() && a <= f.til);
  const typeSpec: GrafSpec = {
    id: `vh-typer-${sammenParti}-${f.fra}${f.til}`, tittel: `${partiNavn(sammenParti)}: storting, fylke og kommune`, undertittel: 'Prosent av godkjente stemmer, hele landet', kilde: 'SSB, statistikkbanken, tabell 08092, 01180, 14377', datatype: 'valgresultat', enhet: '%', form: 'linje', desimaler: 1,
    kategorier: typeAar, serier: [
      { navn: 'Stortingsvalg', farge: '#0A0A0A', data: typeAar.map((a) => st[a]?.[sammenParti] ?? null) },
      { navn: 'Fylkestingsvalg', farge: '#3D99C7', data: typeAar.map((a) => fy[a]?.[sammenParti] ?? null) },
      { navn: 'Kommunestyrevalg', farge: '#E5402A', data: typeAar.map((a) => ko[a]?.[sammenParti] ?? null) },
    ],
    merknad: 'Stortingsvalg og lokalvalg holdes annethvert år, så linjene har punkter i ulike år.',
    kobleHull: true,
  };
  const ingenData = !s || !Object.keys(res).length;
  return (
    <>
      <FilterLinje vis={['valgtype', 'periode', 'partier']} standardFra={historikkFra} />
      {ingenData && <p className="dempet">Valgresultatene fra SSB lastes inn ved neste dataoppdatering.</p>}
      <Seksjon tittel="Resultater over tid"><Graf spec={resSpec} hoyde={380} /></Seksjon>
      {f.valgtype === 'st' && mAar.length > 0 && <Seksjon tittel="Mandater og blokker">
        <div className="rutenett-2"><Graf spec={mandSpec} hoyde={360} /><div>{blokkRader.length > 0 && <Graf spec={blokkSpec} hoyde={360} />}{mAar.some((a) => a < '2005') && <button className="lenkeknapp" onClick={() => setAlleBlokk(!alleBlokk)}>{alleBlokk ? 'Vis blokkene bare fra 2005' : 'Vis dagens blokker også før 2005'}</button>}</div></div>
      </Seksjon>}
      <Seksjon tittel="Valgdeltakelse" hoyre={<Segment etikett="Etter" verdi={delt} sett={setDelt} valg={[{ id: 'valgtype', navn: 'Valgtype' }, { id: 'alder', navn: 'Alder' }, { id: 'utdanning', navn: 'Utdanning' }, { id: 'innvandring', navn: 'Innvandringsbakgrunn' }]} />}>
        {delt === 'valgtype' && <KubeGraf id="vh-delt" kube={s?.kuber['deltakelse-valgtype']} x="Tid" serie="Valgtype" startSerier={['2', '1']} startvalg={{ Kjonn: '0' }} tittel="Valgdeltakelse etter valgtype" undertittel="Prosent av de stemmeberettigede" />}
        {delt === 'alder' && <KubeGraf id="vh-delt-alder" kube={s?.kuber['deltakelse-kjonn-alder']} x="Tid" serie="Alder" startSerier={['18-19', '20-24', '25-44', '45-66', '67-79']} startvalg={{ Kjonn: '0' }} tittel="Valgdeltakelse ved stortingsvalg etter alder" undertittel="Prosent" merknad="Valgdeltakelsesundersøkelsen: manntall koblet til registre for et utvalg velgere." />}
        {delt === 'utdanning' && <KubeGraf id="vh-delt-utd" kube={s?.kuber['deltakelse-utdanning']} x="UtdNivaa" serie="Tid" startvalg={{ Kjonn: '0', Alder: '999' }} tittel="Valgdeltakelse etter utdanning" undertittel="Prosent, stortingsvalg" />}
        {delt === 'innvandring' && <KubeGraf id="vh-delt-innv" kube={s?.kuber['deltakelse-arbeid-innvandring']} x="InnvandrKat" serie="Tid" tittel="Valgdeltakelse etter innvandringsbakgrunn" undertittel="Prosent" />}
        <TabellVelger etikett="Valgdeltakelse i valgforskningen" tabeller={medTema(t, 'deltakelse')} />
      </Seksjon>
      <Seksjon tittel="Geografi" hoyre={geoAar.length > 0 ? <label className="velger-etikett">Valgår<select className="sesjonvelger" value={valgtAar} onChange={(e) => setAar(e.target.value)}>{geoAar.slice().reverse().map((a) => <option key={a}>{a}</option>)}</select></label> : undefined}>
        {fylker.length > 0 && <>
          <div className="tabell-rull">
            <table className="tall-tabell">
              <thead><tr><th>Fylke ({VALGNAVN[f.valgtype].toLowerCase()} {valgtAar})</th>{geoPartier.map((p) => <th key={p} className="tall"><i className="prikk" style={{ background: partiFargeV(p) }} />{partiNavn(p)}</th>)}</tr></thead>
              <tbody>{fylker.map((x) => <tr key={x.fk}><td>{x.navn}</td>{geoPartier.map((p) => { const val = x.a[p]; const maks = Math.max(...fylker.map((y) => y.a[p] || 0)); return <td key={p} className="tall" style={val && maks ? { background: `rgba(61,153,199,${Math.min(0.75, (val / maks) * 0.6)})` } : undefined}>{val != null ? val.toLocaleString('nb-NO') : '–'}</td>; })}</tr>)}</tbody>
            </table>
          </div>
          <p className="dempet liten-tekst">Prosent av godkjente stemmer, summert fra kommunene etter fylkesinndelingen på valgtidspunktet. Kilde: SSB, statistikkbanken. {f.valgtype === 'fy' ? 'Oslo har ikke fylkesting og er ikke med.' : ''}</p>
        </>}
        <KubeGraf id="vh-endr" kube={s?.kuber['endring-valgdistrikt']} x="Region" tittel="Endring i oppslutning per valgdistrikt" undertittel="Prosentpoeng fra forrige stortingsvalg" enhet="pp" startvalg={{ PartiValgliste: '01' }} />
      </Seksjon>
      <Seksjon tittel="Storting, fylke og kommune" hoyre={<label className="velger-etikett">Parti<select className="sesjonvelger" value={sammenParti} onChange={(e) => setSammenParti(e.target.value)}>{PARTI_REKKE.map((p) => <option key={p} value={p}>{partiNavn(p)}</option>)}</select></label>}>
        <Graf spec={typeSpec} />
        <div className="rutenett-2">
          <KubeGraf id="vh-interesse" kube={s?.kuber['lokal-interesse']} x="ContentsCode" serie="Tid" startvalg={{ Kjonn: '0', Alder: '999', UtdanNivaa: 'TOT', Stemt: '0' }} tittel="Interesse for kommune-, fylkes- og rikspolitikk" undertittel="Prosent som er interessert" />
          <TabellVelger etikett="Lokalpolitikk i valgforskningen" tabeller={[...medTema(t, 'lokal'), ...medTema(t, 'interesse').filter((x) => x.kilde === 'LV2023')]} />
        </div>
        <div className="rutenett-2">
          <KubeGraf id="vh-ikke" kube={s?.kuber['lokal-ikke-stemt']} x="ContentsCode" startvalg={{ Kjonn: '0', Alder: '999', UtdanNivaa: 'TOT' }} tittel="Årsaker til at velgere ikke stemte, lokalvalg" undertittel="Prosent av dem som ikke stemte" />
          <KubeGraf id="vh-grunnlag" kube={s?.kuber['lokal-grunnlag-kommune']} x="ContentsCode" startvalg={{ Kjonn: '0', Alder: '999', UtdanNivaa: 'TOT' }} tittel="Grunnlag for partivalget ved kommunestyrevalget" undertittel="Prosent" />
        </div>
        <TabellVelger etikett="Valgresultater i valgforskningen" tabeller={medTema(t, 'valgresultat')} />
      </Seksjon>
      <Seksjon tittel="Partiøkonomi og partifinansiering"><TabellVelger etikett="Tabell" tabeller={partiokonomi(t)} start="km25-t18.1" /></Seksjon>
    </>
  );
}

// ---------- Kilder og bruksvilkår ----------
function KilderBoks({ t, s }: P) {
  return (
    <Seksjon tittel="Kilder og metode">
      <Datatyper />
      <h3 className="underoverskrift">Kilder</h3>
      <ul className="funn-liste liten-tekst">
        {Object.entries(t?.kilder || {}).map(([id, k]) => <li key={id}><strong>{KILDEKORT[id] || k.navn}</strong>. {k.ref} <span className="dempet">Lisens: {k.lisens}.</span></li>)}
        <li><strong>Statistisk sentralbyrå</strong>, statistikkbanken ({Object.keys(s?.kuber || {}).length || 'flere'} tabeller om valg). <span className="dempet">{SSB_LISENS}.{s?.hentet ? ` Hentet ${new Date(s.hentet).toLocaleDateString('nb-NO')}.` : ''}</span></li>
        <li><strong>Valgforskningsprogrammet</strong>, faktaark om nettovandringer 1989-2021.</li>
      </ul>
      <p className="dempet liten-tekst">Bøkene fra valgforskningen (Konflikt og mobilisering, Lokalvalgene 2023) er lisensiert CC BY-NC-ND 4.0: verket kan deles med kildeangivelse, men ikke kommersielt og ikke i bearbeidet form. Kopiering og eksport krever at du bekrefter vilkårene. Tallene skal ikke brukes i kundeleveranser uten tillatelse fra forlaget eller forfatterne. SSB-tallene (CC BY 4.0) kan brukes fritt med kildeangivelse.</p>
      <p className="dempet liten-tekst">Tall som bare finnes i figurer uten oppgitte verdier i rapportene er ikke tatt med.</p>
      <p className="dempet liten-tekst">Valgundersøkelsene er tverrsnitt gjennomført etter hvert valg; de viser velgernes svar ved det valget, ikke løpende holdninger. Siste stortingsvalgundersøkelse er fra 2025, siste lokalvalgundersøkelse fra 2023. Tidsserier vises bare der spørsmål og kategorier er de samme over tid; der de er endret, står det i merknaden til grafen.</p>
      <h3 className="underoverskrift">Målinger om enkeltsaker</h3>
      <p className="dempet liten-tekst">Enkelttall fra åpne pressemeldinger, rapporter og nyhetssaker, med lenke til kilden. Oversikten er manuelt samlet og ikke uttømmende: <a href="#opinion/vsakmaling">se målingene</a>.</p>
      <h3 className="underoverskrift">Meningsmålinger</h3>
      <p className="dempet liten-tekst">Poll of polls samler nasjonale målinger fra 2008 og lokale målinger fra september 2019. Kilden oppgir publiseringsdato, institutt og oppdragsgiver, men ikke feltperiode eller antall spurte. Endringer fra forrige måling vises bare når instituttet og oppdragsgiveren er de samme.</p>
    </Seksjon>
  );
}
