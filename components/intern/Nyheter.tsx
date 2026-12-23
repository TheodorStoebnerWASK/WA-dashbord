'use client';
// Nyheter fra alle fagområdene i én liste. Filtrering og sideinndeling skjer på serveren.
import { useEffect, useRef, useState } from 'react';
import { Segment } from '../felles';
import { Metode } from '../Metode';
import { Logo } from '../visninger/Logo';
import { INTERN_SEKTORER, sektorInfo, type InternSektor } from '@/lib/intern/typer';
import type { FellesNyhet } from '@/lib/nyheter/felles';
import type { Selskap } from '@/lib/types';
import { datoKort, lenkeI, SektorMerke, til, Tomt, useIntern } from './felles';

interface Svar { antall: number; flere: boolean; liste: FellesNyhet[]; kilder?: string[] }

export function NyhetRad({ n }: { n: FellesNyhet }) {
  const { d } = useIntern();
  return (
    <li>
      <time dateTime={n.dato}>{datoKort(n.dato)}</time>
      <div>
        <h2><a href={n.url} target="_blank" rel="noreferrer">{n.tittel}</a></h2>
        {n.ingress && <p>{n.ingress}</p>}
        <div className="ny-meta">
          <span>{[n.kilde, ...(n.ogsa || [])].join(', ')}{n.betalt ? ' (abonnement)' : ''}</span>
          {n.virksomheter.map((v) => {
            const kjent = d.virksomheter.find((x) => v.orgnr && x.orgnr === v.orgnr);
            const s = INTERN_SEKTORER.find((x) => v.nokler[x.id])?.id;
            const inn = <><Logo s={v as unknown as Selskap} str={20} />{v.navn}</>;
            return kjent || s ? <a key={v.navn} className="wi-navn" href={kjent ? til('kunder', 'profil', kjent.id) : lenkeI(s!, v.nokler[s!]!, v.orgnr)}>{inn}</a> : <span key={v.navn} className="wi-navn">{inn}</span>;
          })}
        </div>
      </div>
      <span className="wi-merker">{n.omrader.map((s) => <SektorMerke key={s} s={s} />)}</span>
    </li>
  );
}

export function Nyheter({ omrade }: { omrade: string }) {
  const { d } = useIntern();
  const valgt = omrade !== 'annet' && d.sektorer.includes(omrade as InternSektor) ? (omrade as InternSektor) : 'alle';
  const [sok, setSok] = useState('');
  const [q, setQ] = useState('');
  const [kilde, setKilde] = useState('');
  const [bare, setBare] = useState(false);
  const [side, setSide] = useState(0);
  const [svar, setSvar] = useState<Svar | null>(null);
  const [kilder, setKilder] = useState<string[]>([]);
  const [feil, setFeil] = useState(false);
  const nr = useRef(0);
  useEffect(() => { const t = setTimeout(() => { setQ(sok); setSide(0); }, 300); return () => clearTimeout(t); }, [sok]);
  useEffect(() => { setSide(0); }, [valgt]);
  useEffect(() => {
    const min = ++nr.current;
    const p = new URLSearchParams({ side: String(side) });
    if (valgt !== 'alle') p.set('omrade', valgt);
    if (q) p.set('q', q);
    if (kilde) p.set('kilde', kilde);
    if (bare) p.set('virksomhet', '1');
    fetch(`/api/intern/nyheter?${p}`).then((r) => { if (!r.ok) throw new Error(); return r.json() as Promise<Svar>; }).then((s) => {
      if (min !== nr.current) return;
      setFeil(false); if (s.kilder) setKilder(s.kilder);
      setSvar((f) => (side && f ? { ...s, liste: [...f.liste, ...s.liste] } : s));
    }).catch(() => { if (min === nr.current) setFeil(true); });
  }, [valgt, q, kilde, bare, side]);
  return (
    <>
      <div className="wi-hode"><h1>Nyheter</h1></div>
      <div className="wi-filtre">
        <Segment etikett="Fagområde" verdi={valgt} sett={(v) => { location.hash = til('nyheter', ...(v === 'alle' ? [] : [v])).slice(1); }} valg={[{ id: 'alle', navn: 'Alle' }, ...d.sektorer.filter((s) => s !== 'annet').map((s) => ({ id: s, navn: sektorInfo(s)!.kort }))] as { id: InternSektor | 'alle'; navn: string }[]} />
        <input className="sokefelt" type="search" placeholder="Søk i tittel, ingress og virksomhet" aria-label="Søk i nyheter" value={sok} onChange={(e) => setSok(e.target.value)} />
        <label className="wi-filter">Kilde <select value={kilde} onChange={(e) => { setKilde(e.target.value); setSide(0); }}><option value="">Alle</option>{kilder.map((k) => <option key={k}>{k}</option>)}</select></label>
        <label className="bryter"><input type="checkbox" checked={bare} onChange={(e) => { setBare(e.target.checked); setSide(0); }} />Nevner en virksomhet</label>
      </div>
      {feil && <p className="feilmelding" role="alert">Kunne ikke hente nyhetene. Last siden på nytt.</p>}
      {!svar && !feil && <div className="laster"><span className="spinner" /> Henter nyheter …</div>}
      {svar && <>
        <p className="dempet liten-tekst" aria-live="polite">{svar.antall.toLocaleString('nb-NO')} artikler</p>
        {svar.liste.length ? <ul className="ny-liste">{svar.liste.map((n) => <NyhetRad key={n.url} n={n} />)}</ul> : <Tomt>Ingen artikler passer til filtrene.</Tomt>}
        {svar.flere && <button className="knapp knapp--sekundar vis-flere" onClick={() => setSide((s) => s + 1)}>Vis flere</button>}
      </>}
      <Metode>Hver artikkel hentes én gang og kobles til fagområdene den gjelder ut fra kilden og sektorordene i tittel og ingress. Samme artikkel i flere medier vises som én. Virksomheter kobles bare når navnet står i teksten. Listen inneholder tittel og ingress, ikke hele artikkelen.</Metode>
    </>
  );
}
