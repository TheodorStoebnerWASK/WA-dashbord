'use client';
// Analyser av meningsmålingene fra Poll of polls (stortingsvalg): blokker og regjeringspartier, sperregrensen,
// instituttenes avvik, valgkamper med felles tidsakse og siste målinger mot valgresultatet. Egne beregninger på
// Poll of polls sine tall.
import { useMemo, useState } from 'react';
import { Seksjon, Segment } from '../../felles';
import { Graf } from '../../Graf';
import type { GrafSpec } from '@/lib/graf';
import { farge, partiKortNavn, partiId } from '@/lib/paParti';
import H from '@/config/pa/hendelser.json';
import type { MalingData, Maling } from './Malinger';

const MND = ['jan', 'feb', 'mar', 'apr', 'mai', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'des'];
export const mndNavn = (m: string) => `${MND[Number(m.slice(5, 7)) - 1]} ${m.slice(2, 4)}`;
const fmt = (v?: number | null, d = 1) => (v == null ? '–' : v.toLocaleString('nb-NO', { minimumFractionDigits: d, maximumFractionDigits: d }));
const pp = (v?: number | null) => (v == null ? '–' : `${v > 0 ? '+' : ''}${fmt(v)}`);
// + 0 gjør -0 om til 0, så avvik som avrundes til null vises uten minustegn
const rund = (v: number) => Math.round(v * 10) / 10 + 0;
const ROD = ['R', 'SV', 'A', 'Sp', 'MDG'];
const BLA = ['KrF', 'V', 'H', 'FrP'];
const POP = 'Poll of polls (pollofpolls.no)';
const KILDE_EGEN = `${POP}. Egne beregninger, Wergeland Apenes`;
type Regjering = { fra: string; til: string | null; navn: string; partier: string[] };
const REGJERINGER = H.regjeringer as Regjering[];
const VALGDAGER = H.valgdager as Record<string, string>;

/** Valgresultatet for et parti (Poll of polls-kode) fra valgresultat.no-kodene. */
export const resultatFor = (valg: Record<string, number> | undefined, parti: string) => {
  if (!valg) return undefined;
  if (parti === 'Andre') return valg.Andre;
  const id = partiId(parti);
  const kode = Object.keys(valg).find((k) => partiId(k) === id);
  return kode ? valg[kode] : undefined;
};
/** Et månedssnitt der partiet ikke var målt (0 i de første årene, f.eks. MDG) regnes som manglende. */
const verdi = (s: { p: Record<string, number | null> }, p: string) => { const v = s.p[p]; return v == null || v === 0 ? null : v; };

// ---------- Blokker og regjeringspartier ----------
const REGFARGER = ['#7D7A74', '#0B2F6B', '#2F86B8', '#7FB8D8', '#1F5E86', '#E5402A', '#8A0B1F'];
const regjeringI = (mnd: string) => REGJERINGER.find((r) => `${mnd}-15` >= r.fra && (!r.til || `${mnd}-15` < r.til));
export function BlokkerOgRegjering({ d, partier }: { d: MalingData; partier: string[] }) {
  const aar = [...new Set(d.snitt.map((s) => s.mnd.slice(0, 4)))];
  const [fra, setFra] = useState(aar[Math.max(0, aar.length - 5)]);
  const [maal, setMaal] = useState<'p' | 'm'>('p');
  const snitt = d.snitt.filter((s) => s.mnd.slice(0, 4) >= fra);
  const kat = snitt.map((s) => mndNavn(s.mnd));
  const sum = (s: typeof snitt[number], ids: string[], felt: 'p' | 'm') => rund(partier.filter((p) => ids.includes(partiId(p) || '')).reduce((a, p) => a + (s[felt][p] || 0), 0));
  const blokk: GrafSpec = {
    id: `pa-maling-blokk-${maal}-${fra}`, tittel: maal === 'p' ? 'Blokkenes samlede oppslutning' : 'Mandater per blokk',
    undertittel: maal === 'p' ? 'Prosent. Rødgrønne: Rødt, SV, Ap, Sp og MDG. Borgerlige: KrF, V, H og FrP.' : 'Mandater beregnet av Poll of polls. 85 av 169 gir flertall.',
    kilde: maal === 'p' ? KILDE_EGEN : `${POP} (mandatberegning)`, datatype: maal === 'p' ? 'egen' : 'maling', form: 'linje', enhet: maal === 'p' ? '%' : 'mandater', skraEtiketter: kat.length > 14,
    kategorier: kat,
    serier: [
      { navn: 'Rødgrønne', farge: '#E5402A', data: snitt.map((s) => sum(s, ROD, maal)) },
      { navn: 'Borgerlige', farge: '#2F86B8', data: snitt.map((s) => sum(s, BLA, maal)) },
    ],
    referanselinjer: maal === 'm' ? [{ verdi: 85, tekst: 'Flertall (85)' }] : undefined,
    merknad: 'Inndelingen i blokker er en forenkling: Sp og KrF har samarbeidet med begge sider, og MDG og Rødt har ikke vært del av en regjeringsavtale.',
  };
  const reg: GrafSpec = {
    id: `pa-maling-regjering-${fra}`, tittel: 'Regjeringspartienes samlede oppslutning',
    undertittel: 'Prosent. Summen av partiene i regjering, én linje per sammensetning. Linjen brytes når et parti går inn i eller ut av regjering.',
    kilde: KILDE_EGEN, datatype: 'egen', form: 'linje', enhet: '%', skraEtiketter: kat.length > 14,
    kategorier: kat,
    serier: REGJERINGER.map((r, i) => ({ navn: r.navn, farge: REGFARGER[i % REGFARGER.length], data: snitt.map((s) => (regjeringI(s.mnd) === r ? sum(s, r.partier, 'p') : null)) })).filter((x) => x.data.some((v) => v != null)),
    utenEndeEtikett: true,
    omrader: REGJERINGER.map((r, i) => {
      const i0 = snitt.findIndex((s) => `${s.mnd}-15` >= r.fra); const i1 = r.til ? snitt.findIndex((s) => `${s.mnd}-15` >= r.til!) : snitt.length - 1;
      return { fra: kat[Math.max(0, i0)], til: kat[i1 < 0 ? snitt.length - 1 : i1], tekst: r.navn, farge: i % 2 ? 'rgba(10,10,10,0.035)' : 'rgba(61,153,199,0.07)' };
    }).filter((o, i) => o.fra && o.til && o.fra !== o.til && snitt.some((s) => (REGJERINGER[i].til || '9999') > `${s.mnd}-15`)),
    merknad: 'Regjeringssammensetningen følger tiltredelsesdatoene. En måned regnes til regjeringen som satt den 15. i måneden. Nivået før og etter et brudd kan ikke sammenlignes, fordi summen omfatter ulike partier.',
  };
  return (
    <Seksjon tittel="Blokker og regjeringspartier over tid" hoyre={<label className="velger-etikett">Fra <select className="sesjonvelger" value={fra} onChange={(e) => setFra(e.target.value)}>{aar.map((a) => <option key={a}>{a}</option>)}</select></label>}>
      <div className="graf-periode"><Segment etikett="Vis" verdi={maal} sett={setMaal} valg={[{ id: 'p', navn: 'Oppslutning' }, { id: 'm', navn: 'Mandater' }]} /></div>
      <Graf spec={blokk} hoyde={320} />
      <Graf spec={reg} hoyde={320} />
      <div className="tabell-rull">
        <table className="pa-tabell">
          <thead><tr><th>Regjering</th><th>Periode</th><th>Partiene ved start</th><th>Partiene ved slutt</th><th>Endring</th></tr></thead>
          <tbody>
            {REGJERINGER.map((r) => {
              const s0 = d.snitt.find((s) => `${s.mnd}-15` >= r.fra); const s1 = [...d.snitt].reverse().find((s) => !r.til || `${s.mnd}-15` < r.til);
              if (!s0 || !s1) return null;
              const a = sum(s0, r.partier, 'p'); const b = sum(s1, r.partier, 'p');
              return <tr key={r.navn + r.fra}><td>{r.navn}</td><td>{mndNavn(s0.mnd)} - {r.til ? mndNavn(s1.mnd) : 'nå'}</td><td className="tall">{fmt(a)}</td><td className="tall">{fmt(b)}</td><td className={`tall ${b - a > 0 ? 'opp' : 'ned'}`}>{pp(rund(b - a))}</td></tr>;
            })}
          </tbody>
        </table>
      </div>
      <p className="dempet liten-tekst">Prosent av stemmene i månedssnittet. Endringen gjelder de samme partiene ved start og slutt. Månedssnitt finnes fra januar 2008, så Stoltenberg II-regjeringen måles fra da.</p>
    </Seksjon>
  );
}

// ---------- Sperregrensen ----------
export function Sperregrensen({ d, partier }: { d: MalingData; partier: string[] }) {
  const [antall, setAntall] = useState<'24' | '60' | 'alle'>('24');
  const siste = d.snitt[d.snitt.length - 1];
  const smaa = partier.filter((p) => (siste.p[p] || 0) < 8 && (siste.p[p] || 0) > 0);
  const snitt = antall === 'alle' ? d.snitt : d.snitt.slice(-Number(antall));
  const kat = snitt.map((s) => mndNavn(s.mnd));
  const spec: GrafSpec = {
    id: `pa-maling-sperre-${antall}`, tittel: 'Partiene rundt sperregrensen',
    undertittel: 'Prosent. Partier under 8 prosent i siste månedssnitt. Partier med minst 4 prosent kan få utjevningsmandater.',
    kilde: POP, datatype: 'maling', form: 'linje', enhet: '%', skraEtiketter: kat.length > 14,
    kategorier: kat, serier: smaa.map((p) => ({ navn: partiKortNavn(p), farge: farge(p), data: snitt.map((s) => verdi(s, p)) })),
    referanselinjer: [{ verdi: 4, tekst: 'Sperregrensen 4 %' }],
  };
  const under = smaa.map((p) => ({ p, n: d.snitt.slice(-12).filter((s) => (verdi(s, p) ?? 99) < 4).length }));
  return (
    <Seksjon tittel="Sperregrensen" hoyre={<Segment etikett="Periode" verdi={antall} sett={setAntall} valg={[{ id: '24', navn: '2 år' }, { id: '60', navn: '5 år' }, { id: 'alle', navn: 'Siden 2008' }]} />}>
      <Graf spec={spec} hoyde={340} />
      <p className="dempet liten-tekst">Siste 12 måneder under sperregrensen: {under.map((u) => `${partiKortNavn(u.p)} ${u.n} av 12`).join(', ')}. Et parti under 4 prosent kan likevel vinne distriktsmandater der det står sterkt.</p>
    </Seksjon>
  );
}

// ---------- Mandatmetode ----------
export function MandatMetode() {
  return (
    <details className="metodeboks">
      <summary>Slik beregnes mandatene</summary>
      <p>Stortinget har 169 representanter. 150 er distriktsmandater som fordeles i de 19 valgdistriktene etter partienes stemmer i hvert distrikt, med Sainte-Laguës modifiserte metode (første deletall 1,4). De siste 19 er utjevningsmandater, ett per distrikt, som går til partier med minst 4 prosent av stemmene nasjonalt (sperregrensen), slik at mandatfordelingen blir mer proporsjonal.</p>
      <p>Mandattallene i dashbordet er beregnet av Poll of polls, ikke av Wergeland Apenes. En nasjonal måling sier ikke hvordan stemmene fordeler seg på valgdistriktene, så beregningen bygger på antakelser om den geografiske fordelingen (se <a href="https://www.pollofpolls.no/" target="_blank" rel="noreferrer">pollofpolls.no</a> for deres metode). Små endringer i oppslutning kan flytte enkeltmandater, særlig for partier nær sperregrensen.</p>
    </details>
  );
}

// ---------- Instituttene ----------
/** Instituttenes gjennomsnittlige avvik fra månedssnittet. Vises sammen med instituttenes målinger av samme parti. */
export function Byraer({ d, partier, parti, fra }: { d: MalingData; partier: string[]; parti: string; fra: string }) {
  const snittMnd = useMemo(() => new Map(d.snitt.map((s) => [s.mnd, s])), [d]);
  const tabell = useMemo(() => {
    const m = new Map<string, { n: number; sum: Record<string, number>; ant: Record<string, number> }>();
    for (const x of d.malinger) {
      if (x.d < `${fra}-01`) continue;
      const s = snittMnd.get(x.d.slice(0, 7)); if (!s) continue;
      const r = m.get(x.b) || { n: 0, sum: {}, ant: {} };
      r.n++;
      for (const p of partier) { const a = x.p[p]; const b = verdi(s, p); if (a == null || b == null) continue; r.sum[p] = (r.sum[p] || 0) + (a - b); r.ant[p] = (r.ant[p] || 0) + 1; }
      m.set(x.b, r);
    }
    return [...m.entries()].filter(([, r]) => r.n >= 5).sort((a, b) => b[1].n - a[1].n).map(([b, r]) => ({ b, n: r.n, avvik: Object.fromEntries(partier.map((p) => [p, r.ant[p] ? rund(r.sum[p] / r.ant[p]) : null])) }));
  }, [d, fra, partier, snittMnd]);
  const spec: GrafSpec = {
    id: `pa-maling-byra-${parti}-${fra}`, tittel: `${partiKortNavn(parti)}: instituttenes avvik fra månedssnittet`,
    undertittel: `Gjennomsnittlig avvik i prosentpoeng, målinger fra ${mndNavn(fra)}. Over null: instituttet måler partiet høyere enn snittet`,
    kilde: KILDE_EGEN, datatype: 'egen', form: 'liggende', enhet: 'pp', desimaler: 1,
    kategorier: tabell.map((r) => `${r.b} (${r.n})`), serier: [{ navn: 'Avvik', data: tabell.map((r) => r.avvik[parti]), farge: farge(parti) }],
    merknad: 'Avviket er målingen minus snittet av alle målinger samme måned. Instituttet selv inngår i snittet. Bare institutter med minst fem målinger. Avviket er ikke nødvendigvis en feil: utvalg, metode og vekting varierer.',
  };
  return (
    <>
      <Graf spec={spec} />
      <div className="tabell-rull">
        <table className="pa-tabell">
          <thead><tr><th>Institutt</th><th>Målinger</th>{partier.map((p) => <th key={p} style={{ color: `color-mix(in srgb, ${farge(p)} 60%, #1d1d1b)` }}>{partiKortNavn(p)}</th>)}</tr></thead>
          <tbody>{tabell.map((r) => <tr key={r.b}><td>{r.b}</td><td className="tall">{r.n}</td>{partier.map((p) => { const v = r.avvik[p]; return <td key={p} className={`tall ${v == null ? '' : v >= 0.5 ? 'opp' : v <= -0.5 ? 'ned' : ''}`}>{pp(v)}</td>; })}</tr>)}</tbody>
        </table>
      </div>
    </>
  );
}

// ---------- Valgkampene sammenlignet ----------
const dagerMellom = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const VALGFARGER: Record<string, string> = { 2009: '#C9C5BB', 2013: '#A8A39A', 2017: '#7D7A74', 2021: '#3D99C7', 2025: '#0A0A0A' };
export function Valgkamper({ d, partier }: { d: MalingData; partier: string[] }) {
  const [parti, setParti] = useState(partier[0]);
  const [vindu, setVindu] = useState<'365' | '180' | '90'>('365');
  const uker = Number(vindu) / 7;
  const steg = vindu === '90' ? 1 : 2; // uker per punkt
  const punkter = Array.from({ length: Math.ceil(uker / steg) }, (_, i) => Math.ceil(uker / steg) * steg - i * steg).filter((u) => u > 0);
  const kat = [...punkter.map((u) => `${u} uker før`), 'Valget'];
  const serier = Object.entries(VALGDAGER).map(([aar, dag]) => {
    const data = punkter.map((u) => {
      const ms = d.malinger.filter((m) => { const dg = dagerMellom(m.d, dag); return dg >= (u - steg) * 7 && dg < u * 7 && m.p[parti] != null && m.p[parti]! > 0; });
      return ms.length ? rund(ms.reduce((a, m) => a + m.p[parti]!, 0) / ms.length) : null;
    });
    return { navn: aar, farge: VALGFARGER[aar], data: [...data, resultatFor(d.valg?.[aar], parti) ?? null] };
  }).filter((s) => s.data.some((v) => v != null));
  const spec: GrafSpec = {
    id: `pa-maling-valgkamper-${parti}-${vindu}`, tittel: `${partiKortNavn(parti)} i valgkampene 2009-2025`,
    undertittel: `Prosent. Snitt av målingene per ${steg === 1 ? 'uke' : 'to uker'}, med antall uker før valgdagen som felles tidsakse. Siste punkt er valgresultatet`,
    kilde: `${KILDE_EGEN}. Valgresultat: Valgdirektoratet`, datatype: 'egen', form: 'linje', enhet: '%', kategorier: kat, serier,
    merknad: 'Hvert punkt er det enkle gjennomsnittet av målingene publisert i perioden (ikke vektet for institutt eller utvalg). Få målinger tidlig i perioden gir mer tilfeldige utslag.',
  };
  return (
    <Seksjon tittel="Valgkampene sammenlignet" hoyre={<Segment etikett="Periode" verdi={vindu} sett={setVindu} valg={[{ id: '365', navn: 'Siste år' }, { id: '180', navn: 'Siste halvår' }, { id: '90', navn: 'Siste tre måneder' }]} />}>
      <div className="lokale-filtre"><Segment etikett="Parti" verdi={parti} sett={setParti} valg={partier.map((p) => ({ id: p, navn: partiKortNavn(p) }))} /></div>
      <Graf spec={spec} hoyde={380} />
    </Seksjon>
  );
}

// ---------- Siste målinger mot valgresultatet ----------
export function MalingMotResultat({ d, partier }: { d: MalingData; partier: string[] }) {
  const valgAar = Object.keys(VALGDAGER).filter((a) => d.valg?.[a]);
  const [aar, setAar] = useState(valgAar[valgAar.length - 1]);
  const [dager, setDager] = useState<'7' | '14' | '30'>('14');
  const beregn = (a: string) => {
    const dag = VALGDAGER[a];
    const ms = d.malinger.filter((m) => { const dg = dagerMellom(m.d, dag); return dg > 0 && dg <= Number(dager); });
    const snitt = Object.fromEntries(partier.map((p) => { const v = ms.map((m) => verdi(m, p)).filter((x): x is number => x != null); return [p, v.length ? rund(v.reduce((x, y) => x + y, 0) / v.length) : null]; }));
    const avvik = Object.fromEntries(partier.map((p) => { const r = resultatFor(d.valg?.[a], p); const s = snitt[p]; return [p, r != null && s != null ? rund(s - r) : null]; }));
    const abs = Object.values(avvik).filter((v): v is number => v != null);
    // Siste måling fra hvert byrå før valget
    const perByra = new Map<string, Maling>();
    for (const m of ms) perByra.set(m.b, m);
    const byraer = [...perByra.values()].map((m) => {
      const av = partier.map((p) => { const r = resultatFor(d.valg?.[a], p); return r != null && verdi(m, p) != null ? Math.abs(m.p[p]! - r) : null; }).filter((x): x is number => x != null);
      return { b: m.b, d: m.d, mae: av.length ? Math.round((av.reduce((x, y) => x + y, 0) / av.length) * 100) / 100 : null };
    }).sort((x, y) => (x.mae ?? 9) - (y.mae ?? 9));
    return { n: ms.length, snitt, avvik, mae: abs.length ? Math.round((abs.reduce((x, y) => x + Math.abs(y), 0) / abs.length) * 100) / 100 : null, byraer };
  };
  const v = beregn(aar);
  const alle = valgAar.map((a) => ({ a, ...beregn(a) }));
  const spec: GrafSpec = {
    id: `pa-maling-mot-resultat-${aar}-${dager}`, tittel: `Målingene mot resultatet ved valget ${aar}`,
    undertittel: `Prosent. Snitt av ${v.n} målinger de siste ${dager} dagene før valget og valgresultatet`,
    kilde: `${KILDE_EGEN}. Valgresultat: Valgdirektoratet`, datatype: 'egen', form: 'stolpe', enhet: '%', desimaler: 1,
    kategorier: partier.map(partiKortNavn),
    serier: [
      { navn: `Snitt siste ${dager} dager`, farge: '#C9C5BB', data: partier.map((p) => v.snitt[p]) },
      { navn: 'Valgresultat', data: partier.map((p) => resultatFor(d.valg?.[aar], p) ?? null), fargerPerPunkt: partier.map(farge) },
    ],
    merknad: 'Målingene er ikke prognoser, og velgere kan bestemme seg de siste dagene. Avvik sier derfor både noe om målingene og om sene bevegelser.',
  };
  return (
    <Seksjon tittel="Siste målinger mot valgresultatet" hoyre={<Segment etikett="Valg" verdi={aar} sett={setAar} valg={valgAar.map((a) => ({ id: a, navn: a }))} />}>
      <div className="graf-periode"><Segment etikett="Målinger" verdi={dager} sett={setDager} valg={[{ id: '7', navn: 'Siste 7 dager' }, { id: '14', navn: 'Siste 14 dager' }, { id: '30', navn: 'Siste 30 dager' }]} /></div>
      <Graf spec={spec} />
      <h3 className="underoverskrift">Avvik per parti ved hvert valg</h3>
      <div className="tabell-rull">
        <table className="pa-tabell">
          <thead><tr><th>Valg</th><th>Målinger</th>{partier.map((p) => <th key={p} style={{ color: `color-mix(in srgb, ${farge(p)} 60%, #1d1d1b)` }}>{partiKortNavn(p)}</th>)}<th>Snittavvik</th></tr></thead>
          <tbody>{alle.map((r) => <tr key={r.a} className={r.a === aar ? 'valgt' : ''}><td>{r.a}</td><td className="tall">{r.n}</td>{partier.map((p) => { const x = r.avvik[p]; return <td key={p} className={`tall ${x == null ? '' : x >= 1 ? 'opp' : x <= -1 ? 'ned' : ''}`}>{pp(x)}</td>; })}<td className="tall"><strong>{fmt(r.mae, 2)}</strong></td></tr>)}</tbody>
        </table>
      </div>
      <p className="dempet liten-tekst">Prosentpoeng: snittet av målingene minus valgresultatet. Positivt tall: partiet ble målt høyere enn det fikk. Snittavvik er gjennomsnittlig absolutt avvik over partiene.</p>
      {v.byraer.length > 0 && <>
        <h3 className="underoverskrift">Instituttenes siste måling før valget {aar}</h3>
        <div className="tabell-rull"><table className="pa-tabell"><thead><tr><th>Institutt</th><th>Dato</th><th>Snittavvik (pp)</th></tr></thead>
          <tbody>{v.byraer.map((b) => <tr key={b.b}><td>{b.b}</td><td>{Number(b.d.slice(8, 10))}.{Number(b.d.slice(5, 7))}.{b.d.slice(0, 4)}</td><td className="tall">{fmt(b.mae, 2)}</td></tr>)}</tbody></table></div>
      </>}
    </Seksjon>
  );
}
