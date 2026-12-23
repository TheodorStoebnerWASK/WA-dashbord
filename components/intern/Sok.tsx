'use client';
// Felles søk på plattformen. Serveren kontrollerer tilgangen; ingen KI brukes i søket.
import { useEffect, useRef, useState } from 'react';
import { Seksjon } from '../felles';
import { til, Tomt } from './felles';
import { VLogo } from './Kunder';

interface Treff { tittel: string; under?: string; href: string; ekstern?: boolean; logo?: string }
interface Gruppe { id: string; navn: string; antall: number; treff: Treff[] }
const IKON: Record<string, { ikon: string; farge: string }> = { virksomheter: { ikon: 'koffert', farge: '#1F7A52' }, muligheter: { ikon: 'mal', farge: '#7A4FB0' }, prosjekter: { ikon: 'liste', farge: '#2F6F99' }, radgivere: { ikon: 'folk', farge: '#22709E' }, saker: { ikon: 'storting', farge: '#5B4B8A' }, artikler: { ikon: 'avis', farge: '#A35714' }, caser: { ikon: 'stjerne', farge: '#1F7A52' }, tjenester: { ikon: 'lag', farge: '#7A4FB0' }, dokumenter: { ikon: 'dokument', farge: '#8A6100' } };

function useSok(q: string) {
  const [g, setG] = useState<Gruppe[] | null>(null), [feil, setFeil] = useState(false);
  useEffect(() => {
    setG(null); setFeil(false);
    if (q.trim().length < 2) return;
    const c = new AbortController();
    const t = setTimeout(() => fetch(`/api/sok?q=${encodeURIComponent(q.trim())}`, { signal: c.signal }).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((x) => setG(x.grupper)).catch((e) => { if (e.name !== 'AbortError') setFeil(true); }), 300);
    return () => { clearTimeout(t); c.abort(); };
  }, [q]);
  return { g, feil };
}
export function FellesSok() {
  const [q, setQ] = useState(''), [apen, setApen] = useState(false);
  const boks = useRef<HTMLFormElement>(null);
  const { g, feil } = useSok(q);
  useEffect(() => {
    const ut = (e: MouseEvent) => { if (!boks.current?.contains(e.target as Node)) setApen(false); };
    const tast = (e: KeyboardEvent) => { if (e.key === '/' && !/input|textarea|select/i.test((e.target as HTMLElement).tagName)) { e.preventDefault(); boks.current?.querySelector('input')?.focus(); } };
    document.addEventListener('mousedown', ut); document.addEventListener('keydown', tast);
    return () => { document.removeEventListener('mousedown', ut); document.removeEventListener('keydown', tast); };
  }, []);
  return (
    <form className="globalsok" role="search" ref={boks} onKeyDown={(e) => { if (e.key === 'Escape') setApen(false); }} onSubmit={(e) => { e.preventDefault(); if (q.trim().length > 1) { setApen(false); location.hash = til('sok', q.trim()).slice(1); } }}>
      <input type="search" value={q} placeholder="Søk etter virksomhet, sak, case eller rådgiver" aria-label="Søk i hele plattformen" onFocus={() => setApen(true)} onChange={(e) => { setQ(e.target.value); setApen(true); }} />
      {apen && q.trim().length > 1 && <div className="globalsok-treff">
        {feil ? <p className="dempet liten-tekst">Søket feilet. Prøv igjen.</p> : !g ? <p className="dempet liten-tekst">Søker …</p> : !g.length ? <p className="dempet liten-tekst">Ingen treff.</p> : <>
          {g.map((x) => <div key={x.id}><p className="eyebrow">{x.navn}</p>{x.treff.slice(0, 3).map((t, i) => <a key={i} href={t.href} {...(t.ekstern ? { target: '_blank', rel: 'noreferrer' } : {})} onClick={() => setApen(false)}><span>{t.tittel}</span>{t.under && <span className="dempet liten-tekst">{t.under}</span>}</a>)}</div>)}
          <button type="submit">Alle treff</button></>}
      </div>}
    </form>
  );
}
export function SokSide({ q }: { q: string }) {
  const { g, feil } = useSok(q);
  return (
    <>
      <div className="wi-hode"><h1>Søk{q && `: ${q}`}</h1></div>
      {q.trim().length < 2 ? <Tomt>Skriv minst to tegn i søkefeltet.</Tomt> : feil ? <p className="feilmelding" role="alert">Søket feilet. Last siden på nytt.</p> : !g ? <p className="dempet"><span className="spinner" /> Søker …</p> : !g.length ? <Tomt>Ingen treff.</Tomt>
        : <div className="wi-soketreff">{g.map((x) => <Seksjon key={x.id} tittel={`${x.navn} (${x.antall})`} stil={IKON[x.id]}><ul className="wi-liste">{x.treff.map((t, i) => <li key={i}><a className={x.id === 'virksomheter' ? 'wi-navn' : undefined} href={t.href} {...(t.ekstern ? { target: '_blank', rel: 'noreferrer' } : {})}>{x.id === 'virksomheter' && <VLogo v={{ navn: t.tittel, logo: t.logo }} str={22} />}{t.tittel}</a>{t.under && <span className="dempet liten-tekst">{t.under}</span>}</li>)}</ul>{x.antall > x.treff.length && <p className="dempet liten-tekst">Viser de {x.treff.length} første. Presiser søket for å se flere.</p>}</Seksjon>)}</div>}
    </>
  );
}
