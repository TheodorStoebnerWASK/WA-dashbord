'use client';
// Casebanken: hva byrået har gjort, for hvem og med hvilket resultat. Hentes fra PowerPoint, leses i nettleseren og lagres privat.
import { useMemo, useRef, useState } from 'react';
import { Seksjon } from '../felles';
import { alleCaser, casetekst, lesCasebank, relevanteCaser, tilUtklipp, type Case, type NyCase } from '@/lib/intern/casebank';
import { tjenesterFraFag } from '@/lib/intern/cvbank';
import { hoererTil, sektorInfo, type InternSektor, type Virksomhet } from '@/lib/intern/typer';
import { sammeNavn } from '@/lib/navn';
import { datoKort, Felt, Handling, hvem, Panel, SektorMerke, til, Tomt, useIntern } from './felles';

/** Alle casene som kan brukes, også de som er skrevet på en tjeneste */
export function useCaser() {
  const { d } = useIntern();
  return useMemo(() => alleCaser(d.caser, d.tjenester, (id) => d.virksomheter.find((v) => hoererTil(v, id))?.navn), [d]);
}

const TOM: NyCase = { tittel: '', tiltak: [], nokler: [], resultater: [] };
export function Casebank({ id }: { id: string }) {
  const { d } = useIntern();
  const [q, setQ] = useState(''), [tj, setTj] = useState(''), [sektor, setSektor] = useState(''), [ny, setNy] = useState(false), [arkiv, setArkiv] = useState(false);
  const iBruk = useCaser(), arkiverte = d.caser.filter((x) => x.arkivert), viser = arkiv && arkiverte.length ? arkiverte : iBruk;
  const c = d.caser.find((x) => x.id === id);
  if (c) return <Visning c={c} />;
  const s = q.trim().toLowerCase(), l = viser.filter((x) => (!s || casetekst(x).toLowerCase().includes(s)) && (!tj || x.tjenester?.includes(tj)) && (!sektor || x.sektor === sektor)).sort((a, b) => a.tittel.localeCompare(b.tittel, 'nb'));
  return (
    <>
      <div className="wi-hode"><h1>Casebank</h1><button className="knapp" onClick={() => setNy(true)}>Ny case</button></div>
      {iBruk.length + arkiverte.length > 0 && <div className="wi-filtre"><input className="sokefelt" type="search" placeholder="Søk i casene" aria-label="Søk i casene" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="wi-filter"><span>Tjeneste</span><select value={tj} onChange={(e) => setTj(e.target.value)}><option value="">Alle</option>{d.tjenester.map((t) => <option key={t.id} value={t.id}>{t.navn}</option>)}</select></label>
        <label className="wi-filter"><span>Fagområde</span><select value={sektor} onChange={(e) => setSektor(e.target.value)}><option value="">Alle</option>{d.sektorer.map((x) => <option key={x} value={x}>{sektorInfo(x)!.navn}</option>)}</select></label>
        {arkiverte.length > 0 && <label className="bryter"><input type="checkbox" checked={arkiv} onChange={(e) => setArkiv(e.target.checked)} /> Vis arkiverte ({arkiverte.length})</label>}</div>}
      {l.length ? <div className="wi-kortnett wi-casenett">{l.map((x) => <Casekort key={x.id} c={x} />)}</div> : <Tomt>{viser.length ? 'Ingen caser passer med filtrene.' : <>Casebanken er ikke hentet inn. Filen hentes inn under <a href={til('administrasjon')}>Administrasjon</a>.</>}</Tomt>}
      {ny && <CasePanel c={TOM} lukk={() => setNy(false)} />}
    </>
  );
}
export function Casekort({ c, grunner }: { c: Case; grunner?: string[] }) {
  return (
    <a className="wi-case" href={c.fraTjeneste ? til('tjenester', c.fraTjeneste.id) : til('casebank', c.id)}>
      <span className="wi-merker">{c.sektor && <SektorMerke s={c.sektor} />}{c.kundeNavn && <span className="dempet liten-tekst">{c.kundeNavn}</span>}</span>
      <b>{c.tittel}</b>
      {c.resultater[0] && <span className="wi-casetall"><strong>{c.resultater[0].tall}</strong> {c.resultater[0].tekst}</span>}
      {!c.resultater.length && c.mangler && <span className="wi-bekreft">Resultatene er ikke fylt ut</span>}
      {c.fraTjeneste && <span className="dempet liten-tekst">Skrevet på tjenesten {c.fraTjeneste.navn}</span>}
      {c.arkivert && <span className="wi-bekreft">Arkivert</span>}
      {grunner && <span className="dempet liten-tekst">{grunner.join(' · ')}</span>}
    </a>
  );
}
/** Caser som ligner. Brukes i Finn team, på tjenester og på kundeprofilen. */
export function Relevante({ kunde, tjenester, sektor, maks = 3, bareKunde }: { kunde?: Virksomhet; tjenester: string[]; sektor?: string; maks?: number; bareKunde?: boolean }) {
  const { d } = useIntern(), caser = useCaser();
  const l = relevanteCaser(caser, { kunde, tjenester, sektor, bransjeFor: (id) => d.virksomheter.find((v) => hoererTil(v, id))?.bransje, navnFor: (t) => d.tjenester.find((x) => x.id === t)?.navn || t }).filter((x) => !bareKunde || x.grunner.some((g) => /^Samme (?:kunde|bransje)/.test(g)));
  if (!l.length) return null;
  return <Seksjon tittel="Relevante caser" stil={{ ikon: 'stjerne', farge: '#1F7A52' }} hoyre={<a href={til('casebank')}>Casebank</a>}><div className="wi-kortnett wi-casenett">{l.slice(0, maks).map((x) => <Casekort key={x.c.id} c={x.c} grunner={x.grunner} />)}</div></Seksjon>;
}

function Visning({ c }: { c: Case }) {
  const { d, lagre, lagrer } = useIntern();
  const [rediger, setRediger] = useState(false), [kopiert, setKopiert] = useState(false);
  const v = c.kunde ? d.virksomheter.find((x) => hoererTil(x, c.kunde)) : undefined, tj = d.tjenester.filter((t) => c.tjenester?.includes(t.id));
  return (
    <>
      <p className="wi-tilbake"><a href={til('casebank')}>Casebank</a></p>
      <div className="wi-hode"><div><h1>{c.tittel}</h1><p className="wi-merker">{c.sektor && <SektorMerke s={c.sektor} />}{v ? <a href={til('kunder', 'profil', v.id)}>{v.navn}</a> : c.kundeNavn}{tj.map((t) => <a key={t.id} className="wi-brikke" href={til('tjenester', t.id)}>{t.navn}</a>)}</p></div>
        <span className="seksjon-handlinger"><button className="knapp knapp--sekundar" onClick={() => setRediger(true)}>Rediger</button><button className="knapp" onClick={async () => { try { await navigator.clipboard.writeText(tilUtklipp(c)); setKopiert(true); } catch { setKopiert(false); } }}>{kopiert ? 'Kopiert' : 'Kopier teksten'}</button></span></div>
      {c.arkivert && <p className="merknad">Casen er arkivert og foreslås ikke i tilbud. <button className="lenkeknapp" disabled={lagrer} onClick={() => lagre({ type: 'arkiverCase', id: c.id, arkivert: false })}>Hent tilbake</button></p>}
      {c.ingress && <p className="wi-ingress">{c.ingress}</p>}
      {c.resultater.length > 0 && <ul className="wi-resultater">{c.resultater.map((r, i) => <li key={i}><b>{r.tall}</b><span>{r.tekst}</span></li>)}</ul>}
      {c.mangler && <p className="wi-bekreft">{c.resultater.length ? 'Noen av resultatene er ikke fylt ut.' : 'Resultatene er ikke fylt ut.'} Legg dem inn før casen brukes i tilbud.</p>}
      <div className="rutenett-2">
        {c.utfordring && <Seksjon tittel="Utfordringen"><p>{c.utfordring}</p></Seksjon>}
        {c.nokler.length > 0 && <Seksjon tittel="Nøkkelen til suksess"><ul className="wi-liste">{c.nokler.map((x) => <li key={x}>{x}</li>)}</ul></Seksjon>}
      </div>
      {c.tiltak.length > 0 && <Seksjon tittel="Slik gjorde vi det"><ol className="wi-tiltak">{c.tiltak.map((t, i) => <li key={i}><b>{t.navn}</b><span>{t.tekst}</span></li>)}</ol></Seksjon>}
      {!!c.historikk?.length && <details className="wi-flere wi-flere--luft"><summary>Historikk</summary><ul className="wi-liste">{[...c.historikk].reverse().map((h, i) => <li key={i}><b>{datoKort(h.dato)}</b> {h.hva}<span className="dempet liten-tekst">{hvem(h.av, h.innlogget)}</span></li>)}</ul></details>}
      {rediger && <CasePanel c={c} lukk={() => setRediger(false)} />}
    </>
  );
}

const linjer = (t: string) => t.split('\n').map((x) => x.trim()).filter(Boolean);
const delt = (t: string) => linjer(t).map((x) => { const i = x.indexOf(':'); return i < 0 ? [x, ''] : [x.slice(0, i).trim(), x.slice(i + 1).trim()]; });
function CasePanel({ c, lukk }: { c: NyCase & { id?: string; arkivert?: true }; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const [f, setF] = useState({ tittel: c.tittel, kundeNavn: c.kundeNavn || '', sektor: (c.sektor || '') as InternSektor | '', ingress: c.ingress || '', utfordring: c.utfordring || '', tiltak: c.tiltak.map((t) => `${t.navn}: ${t.tekst}`).join('\n'), nokler: c.nokler.join('\n'), resultater: c.resultater.map((r) => `${r.tall}: ${r.tekst}`).join('\n') });
  const [tj, setTj] = useState(c.tjenester || []), [ferdig, setFerdig] = useState(false);
  const s = (n: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [n]: e.target.value });
  return (
    <Panel tittel={c.id ? 'Rediger case' : 'Ny case'} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => {
        e.preventDefault();
        const v = d.virksomheter.find((x) => sammeNavn(x.navn) === sammeNavn(f.kundeNavn));
        const ny = { ...f, id: c.id, kunde: v?.id || (f.kundeNavn === c.kundeNavn ? c.kunde : undefined), nokler: linjer(f.nokler), tiltak: delt(f.tiltak).map(([navn, tekst]) => ({ navn, tekst })), resultater: delt(f.resultater).map(([tall, tekst]) => ({ tall, tekst })), mangler: c.mangler && !ferdig, tjenester: tj };
        if ((await lagre({ type: 'caser', caser: [ny] })).ok) lukk();
      }}>
        <div className="wi-skjema">
          <Felt etikett="Tittel" bred><input required maxLength={200} value={f.tittel} onChange={s('tittel')} /></Felt>
          <Felt etikett="Kunde"><input list="wi-casekunder" value={f.kundeNavn} onChange={s('kundeNavn')} /></Felt><datalist id="wi-casekunder">{d.virksomheter.map((v) => <option key={v.id} value={v.navn} />)}</datalist>
          <Felt etikett="Fagområde"><select value={f.sektor} onChange={s('sektor')}><option value="">Alle</option>{d.sektorer.map((x) => <option key={x} value={x}>{sektorInfo(x)!.navn}</option>)}</select></Felt>
          <Felt etikett="Kort om casen" bred><textarea rows={3} value={f.ingress} onChange={s('ingress')} /></Felt>
          <Felt etikett="Utfordringen" bred><textarea rows={3} value={f.utfordring} onChange={s('utfordring')} /></Felt>
          <Felt etikett="Tiltak, ett per linje: navn: tekst" bred><textarea rows={4} value={f.tiltak} onChange={s('tiltak')} /></Felt>
          <Felt etikett="Nøkkelen til suksess, ett punkt per linje" bred><textarea rows={4} value={f.nokler} onChange={s('nokler')} /></Felt>
          <Felt etikett="Resultater, ett per linje: tall: tekst" bred><textarea rows={4} value={f.resultater} onChange={s('resultater')} /></Felt>
        </div>
        <Tjenestevalg valgt={tj} sett={setTj} />
        {c.mangler && <label className="bryter"><input type="checkbox" checked={ferdig} onChange={(e) => setFerdig(e.target.checked)} /> Resultatene er fylt ut</label>}
        <Handling>{c.id && !c.arkivert && <button type="button" className="lenkeknapp" onClick={async () => { if ((await lagre({ type: 'arkiverCase', id: c.id })).ok) lukk(); }}>Arkiver casen</button>}</Handling>
      </form>
    </Panel>
  );
}
function Tjenestevalg({ valgt, sett }: { valgt: string[]; sett: (l: string[]) => void }) {
  const { d } = useIntern();
  return <fieldset className="wi-valg"><legend>Tjenester</legend>{d.tjenester.map((t) => <label key={t.id} className="bryter"><input type="checkbox" checked={valgt.includes(t.id)} onChange={(e) => sett(e.target.checked ? [...valgt, t.id] : valgt.filter((x) => x !== t.id))} /> {t.navn}</label>)}</fieldset>;
}

export function HentCaser() {
  const { d, lagre, settFeil } = useIntern();
  const fil = useRef<HTMLInputElement>(null);
  const [l, setL] = useState<(NyCase & { med: boolean; finnes: boolean })[] | null>(null);
  const les = async (f?: File) => {
    if (!f) return;
    try {
      const { default: JSZip } = await import('jszip');
      const alle = await lesCasebank(await JSZip.loadAsync(f).catch(() => { throw new Error('Kunne ikke lese filen. Velg casebanken som PowerPoint-fil (.pptx).'); }));
      if (!alle.length) throw new Error('Fant ingen caser i filen. Lysbildene må ha «Utfordringen» og «Resultatet».');
      setL(alle.map((c) => {
        const t = casetekst(c).toLowerCase(), v = d.virksomheter.filter((x) => { const n = sammeNavn(x.navn); return n.length > 3 && new RegExp(`(?<![\\p{L}\\d])${n.replace(/ /g, '[^\\p{L}\\d]+')}(?![\\p{L}\\d])`, 'u').test(t); }).sort((a, b) => b.navn.length - a.navn.length)[0];
        const finnes = d.caser.some((x) => x.tittel.toLowerCase() === c.tittel.toLowerCase());
        return { ...c, sektor: c.sektor && d.sektorer.includes(c.sektor) ? c.sektor : undefined, kundeNavn: v?.navn, tjenester: tjenesterFraFag(c.tiltak.flatMap((x) => [x.navn, x.tekst])).filter((x) => d.tjenester.some((y) => y.id === x)), med: !finnes, finnes };
      }));
    } catch (e) { settFeil((e as Error).message); }
    finally { if (fil.current) fil.current.value = ''; }
  };
  const endre = (i: number, x: Partial<NonNullable<typeof l>[number]>) => setL(l!.map((y, j) => (j === i ? { ...y, ...x } : y)));
  const med = (l || []).filter((x) => x.med);
  return (
    <>
      <input ref={fil} type="file" accept=".pptx" hidden aria-label="Casebank som PowerPoint-fil" onChange={(e) => les(e.target.files?.[0])} />
      <button className="knapp knapp--sekundar" onClick={() => fil.current?.click()}>Hent inn casebank</button>
      {l && <Panel tittel="Hent inn casebank" lukk={() => setL(null)}>
        <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'caser', caser: med.map(({ med: _m, finnes: _f, ...c }) => ({ ...c, kunde: d.virksomheter.find((v) => sammeNavn(v.navn) === sammeNavn(c.kundeNavn))?.id })) })).ok) setL(null); }}>
          <datalist id="wi-casekunder">{d.virksomheter.map((v) => <option key={v.id} value={v.navn} />)}</datalist>
          <ul className="wi-liste">{l.map((c, i) => <li key={c.tittel}>
            <label className="bryter"><input type="checkbox" checked={c.med} onChange={(e) => endre(i, { med: e.target.checked })} /> <b>{c.tittel}</b></label>
            {c.finnes && <span className="dempet liten-tekst wi-linje">Finnes fra før. Huk av for å erstatte den, også rettelser som er gjort her.</span>}
            {c.mangler && <span className="wi-bekreft">{c.resultater.length ? 'Noen resultater er ikke fylt ut og hentes ikke inn' : 'Resultatene er ikke fylt ut og hentes ikke inn'}</span>}
            {c.med && <><div className="wi-skjema"><Felt etikett="Kunde"><input list="wi-casekunder" value={c.kundeNavn || ''} onChange={(e) => endre(i, { kundeNavn: e.target.value })} /></Felt>
              <Felt etikett="Fagområde"><select value={c.sektor || ''} onChange={(e) => endre(i, { sektor: (e.target.value || undefined) as InternSektor | undefined })}><option value="">Alle</option>{d.sektorer.map((x) => <option key={x} value={x}>{sektorInfo(x)!.navn}</option>)}</select></Felt></div>
              <Tjenestevalg valgt={c.tjenester || []} sett={(t) => endre(i, { tjenester: t })} /></>}
          </li>)}</ul>
          <p className="dempet liten-tekst">Tjenestene er forslag ut fra tiltakene. Caser uten fagområde kan åpnes av alle innloggede.</p>
          {med.length > 0 && <Handling />}
        </form>
      </Panel>}
    </>
  );
}
