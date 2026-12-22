'use client';
// Fagområdene med snarveier rett til innholdet. Selve innholdet ligger i hvert fagområde.
import { IkonFlis } from '../Ikon';
import { omradeSti } from '../plattform/Topp';
import { INTERN_SEKTORER, type InternSektor } from '@/lib/intern/typer';
import { til, useIntern } from './felles';

const INNHOLD: Record<InternSektor, { navn: string; hash: string }[]> = {
  helse: [
    { navn: 'Markedsoversikt', hash: 'marked/markedsoversikt' }, { navn: 'Legemidler på vei til Norge', hash: 'marked/faser' }, { navn: 'Kliniske studier (fase 3)', hash: 'marked/pipeline' },
    { navn: 'Nye metoder', hash: 'marked/beslutning' }, { navn: 'Blå resept', hash: 'marked/blaresept' }, { navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'Regulatoriske saker', hash: 'kunder/regulatorisk' },
    { navn: 'Helsepolitikk', hash: 'politikk' }, { navn: 'Helsenyheter', hash: 'nyheter' },
  ],
  maritim: [
    { navn: 'Største selskaper', hash: 'marked/selskaper' }, { navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'Tidlige signaler', hash: 'kunder/signaler' },
    { navn: 'Anbud', hash: 'anbud' }, { navn: 'Maritim politikk', hash: 'politikk' }, { navn: 'Maritime nyheter', hash: 'nyheter' },
  ],
  kritisk: [
    { navn: 'Største selskaper', hash: 'marked/selskaper' }, { navn: 'Salgsmuligheter', hash: 'kunder/salg' }, { navn: 'Aktuelt om selskapene', hash: 'kunder/kundeoversikt' },
    { navn: 'Anbud', hash: 'anbud' }, { navn: 'Infrastrukturpolitikk', hash: 'politikk' }, { navn: 'Nyheter', hash: 'nyheter' },
  ],
  pa: [
    { navn: 'Markedsregister', hash: 'kunder/pselskaper' }, { navn: 'Markedet per sektor', hash: 'kunder/pmarked' }, { navn: 'Politiske signaler', hash: 'kunder/ovsignaler' },
    { navn: 'Salgsmuligheter', hash: 'kunder/ovmuligheter' }, { navn: 'Min overvåking', hash: 'kunder/ovmin' }, { navn: 'Politisk analyse', hash: 'stortinget/adagsorden' }, { navn: 'Politiske nyheter', hash: 'nyheter' },
  ],
};

export function Fagomrader() {
  const { d } = useIntern();
  return (
    <>
      <div className="wi-hode"><h1>Fagområder</h1></div>
      <div className="wi-fagomrader">
        {INTERN_SEKTORER.map((s) => { const har = d.sektorer.includes(s.id); return (
          <section key={s.id} className="wi-fagomrade" style={{ borderTopColor: s.farge }}>
            <a className="wi-navn" href={har ? omradeSti(s.id) : `/login?til=${s.id}`}><IkonFlis ikon={s.ikon} farge={s.farge} str={40} /><span><b>{s.navn}</b><span className="dempet">{s.om}</span></span></a>
            {har ? <><a className="wi-apne" style={{ background: s.farge }} href={omradeSti(s.id)}>Åpne {s.navn}<span aria-hidden="true">→</span></a><ul>{INNHOLD[s.id].map((x) => <li key={x.hash}><a href={`${s.sti}#${x.hash}`}>{x.navn}</a></li>)}</ul><p className="wi-fagomrade-salg"><a href={til('kunder', 'register', s.id)}>Kunder og salg i området</a></p></> : <p className="dempet">Krever innlogging. <a href={`/login?til=${s.id}`}>Logg inn</a></p>}
          </section>); })}
      </div>
    </>
  );
}
