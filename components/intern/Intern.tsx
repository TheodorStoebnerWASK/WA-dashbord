'use client';
// WA Intern: startsiden for byrået. Samler det dashbordene allerede registrerer om kunder og salg, og legger til
// kapasitet, prosjekter, tjenester og ressurser. Dashbordene er fortsatt fagverktøyene.
import { useEffect, useState } from 'react';
import { DashbordVelger } from '../DashbordVelger';
import { Ikon } from '../Ikon';
import { InternProvider, lesHash, settMittNavn, til, useIntern, useMeg } from './felles';
import { sektorInfo } from '@/lib/intern/typer';
import { Oversikt } from './Oversikt';
import { Kunder } from './Kunder';
import { Kapasitet } from './Kapasitet';
import { Tjenester } from './Tjenester';
import { Prosjekter } from './Prosjekter';
import { Ressurser } from './Ressurser';

const FANER: { id: string; navn: string; ikon: string; under?: { id: string; navn: string }[] }[] = [
  { id: 'oversikt', navn: 'Oversikt', ikon: 'hus' },
  { id: 'kunder', navn: 'Kunder og salg', ikon: 'mal', under: [{ id: 'register', navn: 'Virksomheter' }, { id: 'salg', navn: 'Salgsprosess' }, { id: 'oppfolging', navn: 'Oppfølging' }, { id: 'moter', navn: 'Møter' }] },
  { id: 'kapasitet', navn: 'Kapasitet', ikon: 'graf', under: [{ id: 'uker', navn: 'Uke for uke' }, { id: 'radgivere', navn: 'Rådgivere' }] },
  { id: 'tjenester', navn: 'Tjenester', ikon: 'koffert' },
  { id: 'prosjekter', navn: 'Prosjekter', ikon: 'liste', under: [{ id: 'oppdrag', navn: 'Oppdrag' }, { id: 'tilbud', navn: 'Tilbud' }, { id: 'leveranser', navn: 'Leveranser' }] },
  { id: 'ressurser', navn: 'Ressurser', ikon: 'dokument' },
];

function Innhold() {
  const { d, feil } = useIntern();
  const meg = useMeg();
  const [hash, setHash] = useState<string[]>([]);
  useEffect(() => { const f = () => setHash(lesHash()); f(); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const fane = FANER.find((f) => f.id === hash[0]) || FANER[0];
  const under = hash[1] || fane.under?.[0].id || '';
  const id = hash[2] || '';
  useEffect(() => {
    for (const el of document.querySelectorAll<HTMLElement>('.faner-indre .på, .underfaner-indre .på')) {
      const rad = el.parentElement!;
      rad.scrollLeft += el.getBoundingClientRect().left - rad.getBoundingClientRect().left - (rad.clientWidth - el.offsetWidth) / 2;
    }
  }, [fane, under]);
  return (
    <>
      <header className="topp">
        <div className="topp-indre">
          <a className="topp-logo" href="#oversikt" aria-label="WA Intern, til forsiden"><img src="/wa-logo.svg" alt="Wergeland/Apenes" width={401} height={26} /></a>
          <DashbordVelger aktiv="intern" navn="WA Intern" />
          <div className="topp-hoyre">
            <label className="wi-meg"><span>Du er</span>
              <select value={d.radgivere.find((r) => r.navn === meg || r.fullt === meg)?.navn || ''} onChange={(e) => settMittNavn(e.target.value)}>
                <option value="">Velg navn</option>{d.radgivere.map((r) => <option key={r.id} value={r.navn}>{r.fullt}</option>)}
              </select>
            </label>
            <button className="knapp knapp--naken" onClick={async () => { await fetch('/api/logout', { method: 'POST' }); location.href = '/login'; }}>Logg ut</button>
          </div>
        </div>
        <nav className="faner" aria-label="Hovedfaner"><div className="faner-indre">
          {FANER.map((f) => <a key={f.id} className={f === fane ? 'på' : undefined} aria-current={f === fane ? 'page' : undefined} href={til(f.id)}><Ikon navn={f.ikon} str={15} />{f.navn}</a>)}
        </div></nav>
        {fane.under && <nav className="underfaner" aria-label={`Visninger i ${fane.navn}`}><div className="underfaner-indre">
          {fane.under.map((u) => { const paa = u.id === under || (under === 'profil' && u.id === 'register'); return <a key={u.id} className={paa ? 'på' : undefined} aria-current={paa ? 'page' : undefined} href={til(fane.id, u.id)}>{u.navn}</a>; })}
        </div></nav>}
      </header>
      <main className="innhold hoved helse wi">
        {d.mangler.length > 0 && <p className="merknad" role="alert">Kundedata fra {d.mangler.map((s) => sektorInfo(s)?.navn).join(' og ')} kunne ikke leses. Tallene er ikke komplette. Last siden på nytt.</p>}
        {feil && <p className="feilmelding" role="alert">{feil}</p>}
        {fane.id === 'oversikt' && <Oversikt />}
        {fane.id === 'kunder' && <Kunder under={under} id={id} />}
        {fane.id === 'kapasitet' && <Kapasitet under={under} id={id} />}
        {fane.id === 'tjenester' && <Tjenester valgt={under} />}
        {fane.id === 'prosjekter' && <Prosjekter under={under} id={id} />}
        {fane.id === 'ressurser' && <Ressurser />}
      </main>
    </>
  );
}

export default function Intern() {
  useEffect(() => { document.body.classList.add('wa-app', 'intern-app'); return () => document.body.classList.remove('wa-app', 'intern-app'); }, []);
  return <InternProvider><Innhold /></InternProvider>;
}
