'use client';
// Fagområdene med lenke til hver side. Selve innholdet ligger i hvert fagområde.
import { Innholdsliste } from '../Innholdsliste';
import { innholdI } from '@/lib/faner';
import { INTERN_SEKTORER } from '@/lib/intern/typer';
import { useIntern } from './felles';

export function Fagomrader() {
  const { d } = useIntern();
  return (
    <>
      <div className="wi-hode"><h1>Fagområder</h1></div>
      {INTERN_SEKTORER.map((s) => d.sektorer.includes(s.id)
        ? <Innholdsliste key={s.id} navn={s.navn} farge={s.farge} grupper={innholdI(s.id)} sti={s.sti} />
        : <p key={s.id} className="dempet">{s.navn} krever innlogging. <a href={`/login?til=${s.id}`}>Logg inn</a></p>)}
    </>
  );
}
