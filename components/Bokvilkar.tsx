'use client';
// Dialogen som må bekreftes før tall fra forskningsbøkene kan kopieres eller eksporteres.
// Fanger også opp markering og kopiering av tabeller og høyreklikk på grafer (elementer merket data-bok).
import { useEffect, useRef, useState } from 'react';
import { BOK_HENDELSE, harForstatt, krevForstatt, settForstatt } from '@/lib/boklisens';

export function Bokvilkar() {
  const ref = useRef<HTMLDialogElement>(null);
  const handling = useRef<(() => void) | undefined>(undefined);
  const [ok, setOk] = useState(false);
  useEffect(() => {
    const vis = (e: Event) => { handling.current = (e as CustomEvent<(() => void) | undefined>).detail || undefined; setOk(false); if (!ref.current?.open) ref.current?.showModal(); };
    const kopi = (e: ClipboardEvent) => {
      const sel = document.getSelection();
      if (harForstatt() || !sel || sel.isCollapsed || !sel.rangeCount) return;
      const r = sel.getRangeAt(0);
      if ([...document.querySelectorAll('[data-bok]')].some((x) => r.intersectsNode(x))) { e.preventDefault(); krevForstatt(); }
    };
    const meny = (e: MouseEvent) => {
      const t = e.target as Element;
      if (!harForstatt() && t.tagName === 'CANVAS' && t.closest('[data-bok]')) { e.preventDefault(); krevForstatt(); }
    };
    window.addEventListener(BOK_HENDELSE, vis);
    document.addEventListener('copy', kopi);
    document.addEventListener('contextmenu', meny);
    return () => { window.removeEventListener(BOK_HENDELSE, vis); document.removeEventListener('copy', kopi); document.removeEventListener('contextmenu', meny); };
  }, []);
  return (
    <dialog ref={ref} className="bokvilkar" aria-labelledby="bokvilkar-tittel">
      <h3 id="bokvilkar-tittel">Ikke til kommersiell bruk</h3>
      <p>Tallene er hentet fra «Konflikt og mobilisering» eller «Lokalvalgene 2023» (Cappelen Damm Akademisk). Lisensen er CC BY-NC-ND 4.0.</p>
      <ul>
        <li>Tallene kan ikke brukes kommersielt, for eksempel i kundeleveranser, tilbud eller salgspresentasjoner.</li>
        <li>Bearbeidede versjoner kan ikke deles.</li>
        <li>Kilden skal alltid oppgis.</li>
      </ul>
      <label className="bryter"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> Jeg har forstått at tallene ikke kan brukes kommersielt</label>
      <div className="rad">
        <button className="knapp" disabled={!ok} onClick={() => { settForstatt(); ref.current?.close(); const h = handling.current; handling.current = undefined; h?.(); }}>Fortsett</button>
        <button className="lenkeknapp" onClick={() => ref.current?.close()}>Avbryt</button>
      </div>
    </dialog>
  );
}
