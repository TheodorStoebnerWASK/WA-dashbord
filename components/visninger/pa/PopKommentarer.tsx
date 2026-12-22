'use client';
// Kommentarene og analysene fra Poll of polls (RSS), eventuelt bare de som nevner en bestemt kommune eller et fylke.
import { useState } from 'react';
import { Seksjon } from '../../felles';
import { helSetning } from '@/lib/tekst';

export interface PopKommentar { t: string; l: string; d: string; x: string }
const dato = (d: string) => (d ? new Date(d).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Kommentarer som nevner navnet (med stor forbokstav, som helt ord). */
export function kommentarerOm(liste: PopKommentar[] | undefined, navn: string[]) {
  const rx = navn.filter(Boolean).map((n) => new RegExp(`(?<![\\p{L}])${esc(n)}(?![\\p{L}])`, 'u'));
  return (liste || []).filter((k) => rx.some((r) => r.test(`${k.t} ${k.x}`)));
}

export function PopKommentarer({ kommentarer, tittel = 'Kommentarer og analyser fra Poll of polls', antall = 8, kompakt }: { kommentarer?: PopKommentar[]; tittel?: string; antall?: number; kompakt?: boolean }) {
  const [vis, setVis] = useState(antall);
  if (!kommentarer?.length) return null;
  // Kompakt: bare dato og lenke til kommentaren hos Poll of polls
  if (kompakt) return (
    <Seksjon tittel={tittel}>
      <ul className="enkel-liste pop-lenker">{kommentarer.slice(0, antall).map((k) => <li key={k.l}><a href={k.l} target="_blank" rel="noreferrer">{k.t}</a> <span className="dempet liten-tekst">{dato(k.d)}</span></li>)}</ul>
    </Seksjon>
  );
  return (
    <Seksjon tittel={`${tittel} (${kommentarer.length})`}>
      <div className="pop-kommentarer">
        {kommentarer.slice(0, vis).map((k) => (
          <article key={k.l} className="pop-kommentar">
            <div className="dempet liten-tekst">{dato(k.d)}</div>
            <h4><a href={k.l} target="_blank" rel="noreferrer">{k.t}</a></h4>
            {k.x && <p className="liten-tekst">{helSetning(k.x, 280)}</p>}
          </article>
        ))}
      </div>
      {vis < kommentarer.length && <button className="knapp knapp-lys vis-flere" onClick={() => setVis(vis + 12)}>Vis flere</button>}
      {vis > antall && <button className="knapp knapp-lys vis-flere" onClick={() => setVis(antall)}>Vis færre</button>}
    </Seksjon>
  );
}
