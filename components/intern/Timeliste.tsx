'use client';
// Henter inn hvem som har jobbet for hvilken kunde fra en timeliste. Filen leses i nettleseren, og brukeren ser alt før det lagres.
import { useMemo, useRef, useState } from 'react';
import { finnAnsatt, KOLONNER, lesCsv, lesExcel, samleTimer, type Linje, type Tabell, type Valg } from '@/lib/intern/timeliste';
import { sektorInfo, type InternSektor } from '@/lib/intern/typer';
import { sammeNavn } from '@/lib/navn';
import { Felt, finnR, Handling, Panel, useIntern } from './felles';

export function HentTimeliste() {
  const { settFeil } = useIntern();
  const fil = useRef<HTMLInputElement>(null);
  const [tab, setTab] = useState<Tabell | null>(null);
  const les = async (f?: File) => {
    if (!f) return;
    try {
      let x: Tabell | null;
      if (/\.csv$/i.test(f.name)) x = lesCsv(new Uint8Array(await f.arrayBuffer()));
      else { const { default: JSZip } = await import('jszip'); x = await lesExcel(await JSZip.loadAsync(f).catch(() => { throw new Error('Kunne ikke lese filen. Velg en Excel-fil (.xlsx) eller CSV-fil.'); })); }
      if (!x) throw new Error('Fant ikke kolonner for ansatt og kunde eller prosjekt i filen.');
      setTab(x);
    } catch (e) { settFeil((e as Error).message); }
    finally { if (fil.current) fil.current.value = ''; }
  };
  return (
    <>
      <input ref={fil} type="file" accept=".xlsx,.csv" hidden aria-label="Timeliste som Excel- eller CSV-fil" onChange={(e) => les(e.target.files?.[0])} />
      <button className="knapp knapp--sekundar" onClick={() => fil.current?.click()}>Hent inn timeliste</button>
      {tab && <Timepanel tab={tab} lukk={() => setTab(null)} />}
    </>
  );
}

function Timepanel({ tab, lukk }: { tab: Tabell; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const [valg, setValg] = useState<Valg>(tab.valg), [minst, setMinst] = useState('1');
  const [felles, setFelles] = useState<InternSektor | ''>(d.sektorer.length === 1 ? d.sektorer[0] : ''), [egne, setEgne] = useState<Record<string, InternSektor | ''>>({}), [ute, setUte] = useState<string[]>([]);
  const linjer = useMemo(() => samleTimer(tab, valg), [tab, valg]);
  const register = useMemo(() => { const m = new Map<string, (typeof d.virksomheter)[number]>(); for (const v of d.virksomheter) m.set(sammeNavn(v.navn), v); return m; }, [d]);
  const ukjente = [...new Set(linjer.filter((l) => !finnAnsatt(d.radgivere, l.ansatt)).map((l) => l.ansatt))];
  const kunder = useMemo(() => {
    const m = new Map<string, { n: string; navn: string; v?: (typeof d.virksomheter)[number]; rader: (Linje & { r: string })[] }>();
    for (const l of linjer) {
      const r = finnAnsatt(d.radgivere, l.ansatt), n = sammeNavn(l.kunde);
      if (!r || !n || n === 'wergeland apenes' || (l.timer != null && l.timer < (Number(minst.replace(',', '.')) || 0))) continue;
      const g = m.get(n) || { n, navn: register.get(n)?.navn || l.kunde, v: register.get(n), rader: [] };
      g.rader.push({ ...l, r: r.id }); m.set(n, g);
    }
    return [...m.values()].sort((a, b) => a.navn.localeCompare(b.navn, 'nb'));
  }, [linjer, d, register, minst]);
  const sektor = (k: (typeof kunder)[number]) => egne[k.n] ?? (k.v ? k.v.deler[0].sektor : felles);
  const med = kunder.filter((k) => !ute.includes(k.n)), mangler = med.filter((k) => !sektor(k)).length, nye = kunder.filter((k) => !k.v).length;
  const antall = med.reduce((a, k) => a + k.rader.length, 0);
  const velger = (verdi: string, sett: (s: InternSektor | '') => void, navn: string) => <select aria-label={navn} value={verdi} onChange={(e) => sett(e.target.value as InternSektor | '')}><option value="">Velg fagområde</option>{d.sektorer.map((s) => <option key={s} value={s}>{sektorInfo(s)!.navn}</option>)}</select>;
  return (
    <Panel tittel="Hent inn timeliste" lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => {
        e.preventDefault();
        const rader = med.flatMap((k) => k.rader.map((l) => ({ r: l.r, kunde: k.v?.id, kundeNavn: k.navn, sektor: sektor(k), hva: l.prosjekt || 'Oppdrag', fra: l.fra, til: l.til })));
        if ((await lagre({ type: 'timeliste', rader })).ok) lukk();
      }}>
        <div className="wi-skjema">
          {KOLONNER.map((k) => <Felt key={k.id} etikett={`Kolonne for ${k.navn.toLowerCase()}`}><select value={valg[k.id] ?? ''} onChange={(e) => setValg({ ...valg, [k.id]: e.target.value === '' ? undefined : Number(e.target.value) })}><option value="">Finnes ikke</option>{tab.kolonner.map((n, i) => n && <option key={i} value={i}>{n}</option>)}</select></Felt>)}
          {valg.timer != null && <Felt etikett="Ta med fra antall timer"><input inputMode="decimal" value={minst} onChange={(e) => setMinst(e.target.value)} /></Felt>}
          {nye > 0 && <Felt etikett="Fagområde for kunder utenfor registeret" bred>{velger(felles, setFelles, 'Fagområde for kunder utenfor registeret')}</Felt>}
        </div>
        {ukjente.length > 0 && <p className="liten-tekst">Står ikke i rådgiverlisten og hentes ikke inn: {ukjente.join('; ')}</p>}
        {kunder.length ? <ul className="wi-liste wi-timekunder">{kunder.map((k) => <li key={k.n}>
          <label className="bryter"><input type="checkbox" checked={!ute.includes(k.n)} onChange={(e) => setUte(e.target.checked ? ute.filter((x) => x !== k.n) : [...ute, k.n])} /> <b>{k.navn}</b></label>
          {!ute.includes(k.n) && (!k.v || k.v.deler.length > 1) ? velger(sektor(k), (s) => setEgne({ ...egne, [k.n]: s }), `Fagområde for ${k.navn}`) : <span className="dempet liten-tekst">{k.v && sektorInfo(k.v.deler[0].sektor)!.navn}</span>}
          <span className="dempet liten-tekst wi-linje">{[...new Set(k.rader.map((l) => l.r))].map((r) => `${finnR(d.radgivere, r)!.navn}: ${[...new Set(k.rader.filter((l) => l.r === r).map((l) => l.prosjekt || 'Oppdrag'))].join(', ')}`).join(' · ')}</span>
        </li>)}</ul> : <p className="dempet">Ingen linjer å hente inn med dette utvalget.</p>}
        <p className="dempet liten-tekst">Rådgiver, kunde, prosjekt og årstall lagres. Timene brukes bare til utvalget og lagres ikke. Linjer uten kunde er ikke med.</p>
        {mangler > 0 && <p className="liten-tekst wi-mangler">{mangler === 1 ? 'Én kunde mangler' : `${mangler} kunder mangler`} fagområde.</p>}
        {antall > 0 && !mangler && <Handling />}
      </form>
    </Panel>
  );
}
