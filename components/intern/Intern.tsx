'use client';
// Plattformens fellessider: oversikt, kunder og salg, prosjekter, fagområder, nyheter og byrået. Kundedataene leses fra
// de samme registrene som fagområdene bruker. Politikk og fagsidene ligger på egne adresser med samme topp.
import { useEffect, useState } from 'react';
import { loggUt, PlattformTopp, visAktiv, type Hovedvalg } from '../plattform/Topp';
import { InternProvider, lesHash, settMittNavn, til, useIntern, useValgtNavn } from './felles';
import { sektorInfo, type InternSvar } from '@/lib/intern/typer';
import { Oversikt } from './Oversikt';
import { Kunder } from './Kunder';
import { Kapasitet } from './Kapasitet';
import { Tjenester } from './Tjenester';
import { Prosjekter } from './Prosjekter';
import { Ressurser } from './Ressurser';
import { Fagomrader } from './Fagomrader';
import { Nyheter } from './Nyheter';
import { Arendalsuka } from './Arendalsuka';
import { FellesSok, SokSide } from './Sok';

interface Undervalg { navn: string; hash: string[] }
const UNDER: Partial<Record<Hovedvalg, Undervalg[]>> = {
  kunder: [{ navn: 'Virksomheter', hash: ['kunder', 'register'] }, { navn: 'Salgsmuligheter', hash: ['kunder', 'muligheter'] }, { navn: 'Salgsprosess', hash: ['kunder', 'salg'] }, { navn: 'Oppfølging', hash: ['kunder', 'oppfolging'] }, { navn: 'Møter', hash: ['kunder', 'moter'] }],
  prosjekter: [{ navn: 'Oppdrag', hash: ['prosjekter', 'oppdrag'] }, { navn: 'Tilbud', hash: ['prosjekter', 'tilbud'] }, { navn: 'Leveranser', hash: ['prosjekter', 'leveranser'] }],
  arendalsuka: [{ navn: 'Program og salg', hash: ['arendalsuka', 'program'] }, { navn: 'Huset', hash: ['arendalsuka', 'huset'] }, { navn: 'Budsjett', hash: ['arendalsuka', 'budsjett'] }],
  byraet: [{ navn: 'Kapasitet', hash: ['kapasitet', 'uker'] }, { navn: 'Rådgivere', hash: ['kapasitet', 'radgivere'] }, { navn: 'Tjenester', hash: ['tjenester'] }, { navn: 'Ressurser', hash: ['ressurser'] }],
};
/** Sidene i Byrået har beholdt adressene de hadde som egne hovedfaner. */
const VALG: Record<string, Hovedvalg> = { oversikt: 'oversikt', kunder: 'kunder', prosjekter: 'prosjekter', fagomrader: 'fagomrader', nyheter: 'nyheter', sok: 'oversikt', arendalsuka: 'arendalsuka', byraet: 'byraet', kapasitet: 'byraet', tjenester: 'byraet', ressurser: 'byraet' };
const STANDARD: Record<string, string> = { kunder: 'register', prosjekter: 'oppdrag', kapasitet: 'uker', arendalsuka: 'program' };

function MegValg({ d }: { d: InternSvar }) {
  const meg = useValgtNavn();
  const innlogget = d.bruker?.navn;
  // Fagområdene bruker det valgte navnet til «mine selskaper», så det følger den innloggede
  useEffect(() => { if (innlogget && innlogget !== meg) settMittNavn(innlogget); }, [innlogget, meg]);
  // Er rådgiveren logget inn personlig, erstatter identiteten valget
  if (d.bruker) return <span className="wi-meg innlogget">{d.radgivere.find((r) => r.id === d.bruker!.id)?.bilde && <img className="avatar" src={`/team/${d.bruker.id}.jpg`} alt="" width={26} height={26} />}{d.bruker.fullt}</span>;
  return (
    <label className="wi-meg"><span>Du er</span>
      <select value={d.radgivere.find((r) => r.navn === meg || r.fullt === meg)?.navn || ''} onChange={(e) => settMittNavn(e.target.value)}>
        <option value="">Velg navn</option>{d.radgivere.map((r) => <option key={r.id} value={r.navn}>{r.fullt}</option>)}
      </select>
    </label>
  );
}

function Innhold({ side, under, id }: { side: string; under: string; id: string }) {
  const { d, feil } = useIntern();
  return (
    <main className="innhold hoved helse wi">
      {d.mangler.length > 0 && <p className="merknad" role="alert">Kundedata fra {d.mangler.map((s) => sektorInfo(s)?.navn).join(' og ')} kunne ikke leses. Tallene er ikke komplette. Last siden på nytt.</p>}
      {feil && <p className="feilmelding" role="alert">{feil}</p>}
      {side === 'oversikt' && <Oversikt />}
      {side === 'sok' && <SokSide q={under} />}
      {side === 'kunder' && <Kunder under={under} id={id} />}
      {side === 'prosjekter' && <Prosjekter under={under} id={id} />}
      {side === 'fagomrader' && <Fagomrader />}
      {side === 'nyheter' && <Nyheter omrade={under} />}
      {side === 'arendalsuka' && <Arendalsuka under={under} />}
      {side === 'kapasitet' && <Kapasitet under={under} id={id} />}
      {side === 'tjenester' && <Tjenester valgt={under} />}
      {side === 'ressurser' && <Ressurser valgt={under} />}
    </main>
  );
}

export default function Intern() {
  const [hash, setHash] = useState<string[]>([]);
  useEffect(() => { document.body.classList.add('wa-app', 'intern-app'); return () => document.body.classList.remove('wa-app', 'intern-app'); }, []);
  useEffect(() => { const f = () => setHash(lesHash()); f(); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  const side = !VALG[hash[0]] ? 'oversikt' : hash[0] === 'byraet' ? 'kapasitet' : hash[0];
  const under = hash[1] || STANDARD[side] || '';
  const valg = VALG[side];
  useEffect(visAktiv, [side, under]);
  const paa = (u: Undervalg) => u.hash[0] === side && (!u.hash[1] || u.hash[1] === under || (u.hash[1] === 'register' && (under === 'profil' || under === 'kontroll')));
  return (
    <InternProvider topp={(d) => (
      <PlattformTopp aktiv={valg} sok={<FellesSok />} hoyre={<>{d && <MegValg d={d} />}<button className="knapp knapp--naken" onClick={loggUt}>Logg ut</button></>}>
        {UNDER[valg] && <nav className="underfaner" aria-label="Visninger"><div className="underfaner-indre">
          {UNDER[valg]!.map((u) => <a key={u.navn} className={paa(u) ? 'på' : undefined} aria-current={paa(u) ? 'page' : undefined} href={til(...u.hash)}>{u.navn}</a>)}
        </div></nav>}
      </PlattformTopp>
    )}>
      <Innhold side={side} under={under} id={hash[2] || ''} />
    </InternProvider>
  );
}
