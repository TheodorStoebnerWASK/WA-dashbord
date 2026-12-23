'use client';
// Inngang til dokumenter og mapper som finnes fra før. Dokumentene legges inn som lenke eller fil.
import { useEffect, useState } from 'react';
import { Ikon, IkonFlis } from '../Ikon';
import { RESSURS_KATEGORIER, sektorInfo, type Ressurs } from '@/lib/intern/typer';
import { erFil } from '@/lib/intern/fil';
import { Dokumentvalg } from './Dokumentvalg';
import { Felt, Handling, Panel, SektorMerke, til, useIntern } from './felles';

export function Ressurser({ valgt }: { valgt?: string }) {
  useEffect(() => { if (valgt) document.getElementById(`ressurs-${valgt}`)?.scrollIntoView({ block: 'center' }); }, [valgt]);
  const { d } = useIntern();
  const [q, setQ] = useState('');
  const [rediger, setRediger] = useState<Partial<Ressurs> | null>(null);
  const cv = d.radgivere.filter((r) => r.cv);
  const passer = (t: string) => !q || t.toLowerCase().includes(q.toLowerCase());
  return (
    <>
      <div className="wi-hode"><h1>Ressurser</h1><button className="knapp" onClick={() => setRediger({})}>Legg til dokument</button></div>
      <div className="wi-filtre"><input className="sokefelt" type="search" placeholder="Søk i ressursene" aria-label="Søk i ressursene" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      <div className="wi-kortnett bred">{RESSURS_KATEGORIER.map((k) => {
        const l = d.ressurser.filter((r) => r.kategori === k.id && passer(r.tittel)).sort((a, b) => Number(!!b.mappe) - Number(!!a.mappe) || a.tittel.localeCompare(b.tittel, 'nb'));
        const egne = k.id === 'cv' ? cv.filter((r) => passer(r.fullt)) : [];
        if (q && !l.length && !egne.length) return null;
        return (
          <section key={k.id} id={`ressurs-${k.id}`} className={`wi-tjeneste${k.id === valgt ? ' valgt' : ''}`} style={{ borderTopColor: k.farge }}>
            <h2 className="wi-navn"><IkonFlis ikon={k.ikon} farge={k.farge} str={32} />{k.navn}</h2>
            <ul className="wi-liste">
              {l.map((r) => <li key={r.id} className="wi-ressurs"><a href={r.url} target="_blank" rel="noreferrer"><Ikon navn={r.mappe ? 'koffert' : 'dokument'} str={15} /> {r.tittel}</a>{r.sektor && <SektorMerke s={r.sektor} />}<button className="lenkeknapp" aria-label={`Rediger ${r.tittel}`} onClick={() => setRediger(r)}>Rediger</button></li>)}
              {egne.map((r) => <li key={r.id} className="wi-ressurs"><a href={r.cv} target="_blank" rel="noreferrer"><Ikon navn="person" str={15} /> {r.fullt}</a></li>)}
            </ul>
            {!l.length && !egne.length && <p className="dempet liten-tekst">{k.id === 'cv' ? <>CV-er legges inn i <a href={til('kapasitet', 'radgivere')}>rådgiverprofilene</a>.</> : 'Ingen dokumenter ennå.'}</p>}
            <button className="lenkeknapp" onClick={() => setRediger({ kategori: k.id, mappe: !l.length })}>Legg til dokument</button>
          </section>);
      })}</div>
      {rediger && <RessursPanel r={rediger} lukk={() => setRediger(null)} />}
    </>
  );
}

export function RessursPanel({ r, lukk }: { r: Partial<Ressurs>; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const [f, setF] = useState({ id: r.id, type: r.type, tittel: r.tittel || '', url: r.url || '', kategori: r.kategori || '', mappe: !!r.mappe, sektor: r.sektor || '' });
  return (
    <Panel tittel={r.id ? 'Rediger dokument' : 'Nytt dokument'} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'ressurs', ressurs: f })).ok) lukk(); }}>
        <div className="wi-skjema">
          <Felt etikett="Tittel" bred><input required autoFocus value={f.tittel} onChange={(e) => setF({ ...f, tittel: e.target.value })} /></Felt>
          <Dokumentvalg etikett="Lenke eller fil" navn="Adresse til dokumentet eller mappen" krav verdi={f.url} sett={(url, t) => setF((x) => ({ ...x, url, tittel: x.tittel || t || '' }))} />
          <Felt etikett="Kategori"><select required value={f.kategori} onChange={(e) => setF({ ...f, kategori: e.target.value })}><option value="">Velg</option>{RESSURS_KATEGORIER.map((k) => <option key={k.id} value={k.id}>{k.navn}</option>)}</select></Felt>
          <Felt etikett="Fagområde"><select value={f.sektor} onChange={(e) => setF({ ...f, sektor: e.target.value })}><option value="">Alle</option>{d.sektorer.map((s) => <option key={s} value={s}>{sektorInfo(s)!.navn}</option>)}</select></Felt>
        </div>
        {!erFil(f.url) && <label className="bryter"><input type="checkbox" checked={f.mappe} onChange={(e) => setF({ ...f, mappe: e.target.checked })} /> Mappe</label>}
        <p className="dempet liten-tekst">{erFil(f.url) ? 'Filen lagres privat og kan bare åpnes av innloggede.' : 'Bare lenken lagres. Tilgangen til dokumentet styres der det ligger.'}</p>
        <Handling>{r.id && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm(erFil(r.url) ? `Fjerne «${r.tittel}»? Filen kan ikke åpnes etterpå.` : `Fjerne lenken «${r.tittel}»? Dokumentet blir ikke slettet.`) && (await lagre({ type: 'slettRessurs', id: r.id })).ok) lukk(); }}>{erFil(r.url) ? 'Fjern filen' : 'Fjern lenken'}</button>}</Handling>
      </form>
    </Panel>
  );
}
