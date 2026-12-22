'use client';
import { useEffect, useRef, useState } from 'react';

const ALLE_DASHBORD = [{ id: 'intern', navn: 'WA Intern', sti: '/intern' }, { id: 'helse', navn: 'WA Helse', sti: '/' }, { id: 'maritim', navn: 'WA Maritim', sti: '/maritim' }, { id: 'kritisk', navn: 'WA Kritisk infrastruktur', sti: '/kritisk' }, { id: 'pa', navn: 'WA Public Affairs', sti: '/pa' }];

/** Navnet øverst er en meny med WA Intern og de fire dashbordene. De man ikke er logget inn på, går via innloggingen. */
export function DashbordVelger({ aktiv, navn }: { aktiv: string; navn: string }) {
  const [tilgang, setTilgang] = useState<string[]>([]);
  const [apen, setApen] = useState(false);
  const boks = useRef<HTMLDivElement>(null);
  useEffect(() => { fetch('/api/tilgang').then((r) => r.json()).then((l: { id: string }[]) => setTilgang(l.map((x) => x.id))).catch(() => {}); }, []);
  useEffect(() => {
    const ut = (e: MouseEvent) => { if (boks.current && !boks.current.contains(e.target as Node)) setApen(false); };
    document.addEventListener('mousedown', ut);
    return () => document.removeEventListener('mousedown', ut);
  }, []);
  return (
    <div className="dashbordvelger" ref={boks}>
      <button className="topp-produkt" aria-haspopup="menu" aria-expanded={apen} onClick={() => setApen(!apen)}>{navn} <span aria-hidden className="pil">▾</span></button>
      {apen && (
        <div className="dashbordmeny" role="menu">
          {ALLE_DASHBORD.map((d) => {
            const har = tilgang.includes(d.id);
            const href = har ? d.sti : `/login?til=${d.id}`;
            return (
              <a key={d.id} role="menuitem" href={href} className={d.id === aktiv ? 'på' : ''} aria-current={d.id === aktiv ? 'page' : undefined}>
                {d.navn}{!har && <span className="dempet liten-tekst"> · logg inn</span>}
              </a>
            );
          })}
        </div>
      )}
    </div>
  );
}
