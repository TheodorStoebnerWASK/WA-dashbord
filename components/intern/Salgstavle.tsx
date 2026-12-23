'use client';
// Virksomhetene i salg, én kolonne per salgsfase. Kortet flyttes ved å dra det eller velge fase, og fasen lagres i fagområdet.
import { useState } from 'react';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import { plussDager } from '@/lib/intern/kapasitet';
import type { PitchFase } from '@/lib/types';
import type { Virksomhet } from '@/lib/intern/typer';
import { VLogo } from './Kunder';
import { datoKort, Person, PIPELINE, SektorMerke, til, Tomt, useIntern } from './felles';

type Del = Virksomhet['deler'][number];
const MAKS = 20;
export function Salgstavle({ rader }: { rader: { v: Virksomhet; x: Del }[] }) {
  const { d, lagre, lagrer } = useIntern();
  const [drar, setDrar] = useState(''), [over, setOver] = useState<PitchFase | ''>(''), [alle, setAlle] = useState<string[]>([]);
  const id = (r: { v: Virksomhet; x: Del }) => `${r.v.id}|${r.x.sektor}|${r.x.nokkel}`;
  const flytt = (r: { v: Virksomhet; x: Del } | undefined, fase: PitchFase) => { if (r && !lagrer && !r.x.utvalg.includes(fase)) lagre({ type: 'kunde', id: r.v.id, sektorer: [r.x.sektor], nokkel: r.x.nokkel, felt: { fase } }); };
  if (!rader.some(({ x }) => PIPELINE.some((f) => x.utvalg.includes(f)))) return <Tomt>Ingen virksomheter er i en salgsfase.</Tomt>;
  return (
    <div className="wi-tavle">{PIPELINE.map((fase) => {
      const l = rader.filter(({ x }) => x.utvalg.includes(fase)).sort((a, b) => (a.x.oppgave?.prio ?? 9) - (b.x.oppgave?.prio ?? 9) || a.v.navn.localeCompare(b.v.navn, 'nb')), vis = alle.includes(fase) ? l : l.slice(0, MAKS);
      return (
        <section key={fase} className={over === fase ? 'over' : undefined} aria-label={FASE_NAVN[fase]}
          onDragOver={(e) => { e.preventDefault(); if (over !== fase) setOver(fase); }} onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(''); }}
          onDrop={(e) => { e.preventDefault(); setOver(''); flytt(rader.find((r) => id(r) === drar), fase); setDrar(''); }}>
          <h2 style={{ borderColor: FASE_FARGE[fase] }}>{FASE_NAVN[fase]} <span>{l.length}</span></h2>
          {vis.map((r) => <article key={id(r)} draggable onDragStart={(e) => { e.dataTransfer.effectAllowed = 'move'; setDrar(id(r)); }} onDragEnd={() => { setDrar(''); setOver(''); }}>
            <span className="wi-navn"><VLogo v={r.v} str={24} /><a href={til('kunder', 'profil', r.v.id)} draggable={false}><b>{r.v.navn}</b></a></span>
            {r.x.oppgave && <p className="liten-tekst">{r.x.oppgave.tekst}</p>}
            <span className="wi-merker"><SektorMerke s={r.x.sektor} />{r.x.ansvarlig && <Person t={r.x.ansvarlig} />}</span>
            {r.v.tilbudsfrist && r.v.tilbudsfrist >= plussDager(d.idag, 0) && <span className="dempet liten-tekst">Tilbudsfrist {datoKort(r.v.tilbudsfrist)}</span>}
            <select aria-label={`Salgsfase for ${r.v.navn}`} value={fase} disabled={lagrer} onChange={(e) => flytt(r, e.target.value as PitchFase)}>{([...PIPELINE, 'vunnet', 'vent', 'ikke-na'] as PitchFase[]).map((f) => <option key={f} value={f}>{FASE_NAVN[f]}</option>)}</select>
          </article>)}
          {l.length > vis.length && <button className="lenkeknapp" onClick={() => setAlle([...alle, fase])}>Vis alle {l.length}</button>}
        </section>);
    })}</div>
  );
}
