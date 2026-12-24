'use client';
// Byråets felles arbeidsplattform: oversikt, kunder og salg, oppdrag, Arendalsuka og byrået. Kundedataene leses fra de
// samme registrene som fagområdene bruker. Politikk, nyheter og marked ligger i fagdashbordene, med samme topp.
import { useEffect, useState } from 'react';
import { BrukerMeny, PlattformTopp, visAktiv, type Hovedvalg } from '../plattform/Topp';
import { finnR, frister, InternProvider, lesHash, til, useIntern, useMeg } from './felles';
import { sektorInfo, type InternSvar } from '@/lib/intern/typer';
import { Oversikt } from './Oversikt';
import { FASER, Kunder } from './Kunder';
import { Kapasitet } from './Kapasitet';
import { FinnTeam, Kompetanse } from './Team';
import { Tjenester } from './Tjenester';
import { Prosjekter } from './Prosjekter';
import { Ressurser } from './Ressurser';
import { Casebank } from './Casebank';
import { Administrasjon } from './Administrasjon';
import { Nyheter } from './Nyheter';
import { Arendalsuka } from './Arendalsuka';
import { FellesSok, SokSide } from './Sok';

interface Undervalg { navn: string; hash: string[] }
const UNDER: Partial<Record<Hovedvalg, Undervalg[]>> = {
  kunder: [{ navn: 'Kunder', hash: ['kunder', 'register'] }, { navn: 'Salgsoversikt', hash: ['kunder', 'salg'] }, { navn: 'Møter', hash: ['kunder', 'moter'] }],
  arendalsuka: [{ navn: 'Program og salg', hash: ['arendalsuka', 'program'] }, { navn: 'Huset', hash: ['arendalsuka', 'huset'] }, { navn: 'Budsjett', hash: ['arendalsuka', 'budsjett'] }],
  byraet: [{ navn: 'Rådgivere', hash: ['kapasitet', 'radgivere'] }, { navn: 'Tjenester', hash: ['tjenester'] }, { navn: 'Kapasitet', hash: ['kapasitet', 'uker'] }, { navn: 'Casebank', hash: ['casebank'] }, { navn: 'Ressurser', hash: ['ressurser'] }],
};
/** Sidene i Byrået har beholdt adressene de hadde som egne hovedfaner. Nyheter og søk har ingen fane. */
const VALG: Record<string, Hovedvalg | undefined> = { oversikt: 'oversikt', kunder: 'kunder', prosjekter: 'prosjekter', arendalsuka: 'arendalsuka', byraet: 'byraet', kapasitet: 'byraet', tjenester: 'byraet', casebank: 'byraet', ressurser: 'byraet', administrasjon: 'byraet', nyheter: undefined, sok: undefined };
const STANDARD: Record<string, string> = { kunder: 'register', prosjekter: 'oppdrag', kapasitet: 'uker', arendalsuka: 'program' };

/** Adresser fra tidligere menyer → siden innholdet ligger på nå. */
function nyAdresse([a, b, c]: string[]): string[] | undefined {
  if (a === 'fagomrader') return ['oversikt'];
  if (a === 'byraet') return ['kapasitet', 'radgivere'];
  if (a === 'prosjekter' && b === 'tilbud') return ['kunder', 'salg', '~tilbud'];
  if (a === 'tjenester' && b === 'matrise') return ['tjenester'];
  if (a !== 'kunder') return undefined;
  if (b === 'kontroll') return ['administrasjon'];
  // Pitchlisten, salgsmulighetene og salgsoppfølgingen er samlet i Salgsoversikten
  if (b === 'pitch') return ['kunder', 'salg'];
  if (b === 'muligheter') return ['kunder', 'salg', '~muligheter'];
  if (b === 'salg' && c?.includes('~')) { const [o, s] = c.split('~'); const ny = s === 'tilbudsliste' ? 'tilbud' : ['tilbud', 'moter', 'oppfolging', 'muligheter'].includes(s) ? s : ''; return ny === s ? undefined : ['kunder', 'salg', ny ? `${o}~${ny}` : o]; }
  if (b === 'oppfolging') return ['kunder', 'salg', `${c || ''}~oppfolging`];
  if (b === 'register' && c === 'marked') return ['kunder', 'marked'];
  if (b === 'register' && (c === 'pitch' || (FASER as string[]).includes(c))) return ['kunder', 'salg'];
  return undefined;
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
      {side === 'nyheter' && <Nyheter omrade={under} />}
      {side === 'arendalsuka' && <Arendalsuka under={under} />}
      {side === 'kapasitet' && (under === 'team' ? <FinnTeam id={id} /> : under === 'kompetanse' ? <Kompetanse fane={id} /> : <Kapasitet under={under} id={id} />)}
      {side === 'tjenester' && <Tjenester valgt={under} />}
      {side === 'casebank' && <Casebank id={under} />}
      {side === 'administrasjon' && <Administrasjon />}
      {side === 'ressurser' && <Ressurser valgt={under} />}
    </main>
  );
}

export default function Intern() {
  const [hash, setHash] = useState<string[]>([]);
  useEffect(() => { document.body.classList.add('wa-app', 'intern-app'); return () => document.body.classList.remove('wa-app', 'intern-app'); }, []);
  useEffect(() => {
    const f = () => {
      const ny = nyAdresse(lesHash());
      if (ny) history.replaceState(null, '', til(...ny));
      setHash(lesHash());
    };
    // Nyhetene hentes samtidig med kundedataene, så siden ikke venter på dem etter tur
    if (lesHash()[0] === 'nyheter') fetch(`/api/intern/nyheter?${new URLSearchParams({ side: '0', ...(lesHash()[1] && { omrade: lesHash()[1] }) })}`).catch(() => {});
    f(); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f);
  }, []);
  const valgtNavn = useMeg(), meg = (d?: InternSvar | null) => (d ? finnR(d.radgivere, d.bruker?.navn || valgtNavn) : undefined);
  const side = hash[0] in VALG ? hash[0] : 'oversikt';
  const under = hash[1] || STANDARD[side] || '';
  const valg = VALG[side];
  useEffect(visAktiv, [side, under]);
  // En profil åpnes øverst. Tilbake til listen beholder plasseringen.
  const profil = ['profil', 'radgivere', 'oppdrag'].includes(under) && !hash[2]?.startsWith('ny') ? hash[2] : '';
  useEffect(() => { if (profil) window.scrollTo({ top: 0 }); }, [profil]);
  const paa = (u: Undervalg) => u.hash[0] === side && (!u.hash[1] || u.hash[1] === under || (u.hash[1] === 'register' && ['marked', 'profil'].includes(under)) || (u.hash[1] === 'radgivere' && ['kompetanse', 'team'].includes(under)));
  return (
    <InternProvider topp={(d) => (
      <PlattformTopp aktiv={valg} sok={<FellesSok />} profil={<BrukerMeny personer={d?.radgivere} forfalt={d && meg(d) ? frister(d).filter((f) => f.dato < d.idag && finnR(d.radgivere, f.hvem)?.id === meg(d)!.id).length : 0}>{(lukk) => <>{meg(d) && <a href={til('kapasitet', 'radgivere', meg(d)!.id)} onClick={lukk}>Min profil og oppgaver</a>}<a href={til('administrasjon')} onClick={lukk}>Administrasjon</a></>}</BrukerMeny>}>
        {valg && UNDER[valg] && <nav className="underfaner" aria-label="Visninger"><div className="underfaner-indre">
          {UNDER[valg]!.map((u) => <a key={u.navn} className={paa(u) ? 'på' : undefined} aria-current={paa(u) ? 'page' : undefined} href={til(...u.hash)}>{u.navn}</a>)}
          {valg === 'byraet' && <a className={`til-felles${side === 'administrasjon' ? ' på' : ''}`} href={til('administrasjon')}>Administrasjon</a>}
        </div></nav>}
      </PlattformTopp>
    )}>
      <Innhold side={side} under={under} id={hash[2] || ''} />
    </InternProvider>
  );
}
