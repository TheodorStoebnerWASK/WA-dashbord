'use client';
// Alle sidene i et fagområde på ett sted. Listen lages av fanene i lib/faner.ts, så den stemmer alltid med menyen.
import type { CSSProperties } from 'react';
import { Ikon, FANE_IKON } from './Ikon';
import type { Innholdsgruppe } from '@/lib/faner';

export function Innholdsliste({ navn, farge, grupper, sti }: { navn: string; farge: string; grupper: Innholdsgruppe[]; sti: string }) {
  return (
    <nav className="innholdsliste" aria-label={`Innhold i ${navn}`} style={{ '--omr': farge } as CSSProperties}>
      <h2>Innhold i {navn}</h2>
      <div className="innholdsliste-indre">
        {grupper.map((g) => (
          <section key={g.id}>
            <h3><a href={`${sti}#${g.id}`}><Ikon navn={FANE_IKON[g.navn === 'Politikk' ? 'politikk' : g.id]} str={16} />{g.navn}</a></h3>
            {g.deler.flatMap((d) => d.lenker).length > 1 && <ul>{g.deler.map((d) => (
              <li key={d.navn}>
                {d.lenker[0].navn === d.navn
                  ? <><a href={`${sti}#${d.lenker[0].hash}`}>{d.navn}</a>{d.lenker.length > 1 && <Lenker l={d.lenker.slice(1)} sti={sti} />}</>
                  : <><a href={`${sti}#${d.lenker[0].hash}`}>{d.navn}</a><Lenker l={d.lenker} sti={sti} /></>}
              </li>))}</ul>}
          </section>))}
      </div>
    </nav>
  );
}
const Lenker = ({ l, sti }: { l: { navn: string; hash: string }[]; sti: string }) => <span className="innholdsliste-deler">{l.map((x) => <a key={x.hash} href={`${sti}#${x.hash}`}>{x.navn}</a>)}</span>;
