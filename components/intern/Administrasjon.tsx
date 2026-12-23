'use client';
// Administrasjon: innhenting av filer, nye rådgivere, markedsregisteret og kontroll av registrene.
import { useState, type ReactNode } from 'react';
import { Seksjon } from '../felles';
import { HentCaser } from './Casebank';
import { HentCv, RadgiverPanel } from './Kapasitet';
import { Kontroll } from './Salg';
import { Sikkerhet } from './Sikkerhet';
import { ProfilMangler } from './Team';
import { HentTimeliste } from './Timeliste';
import { til, useIntern } from './felles';

export function Administrasjon() {
  const { d } = useIntern();
  const [ny, setNy] = useState(false), adm = d.administrator;
  const rad = (navn: string, tekst: string, handling: ReactNode) => <li><span><b>{navn}</b><span className="dempet liten-tekst">{tekst}</span></span>{handling}</li>;
  return (
    <>
      <div className="wi-hode"><h1>Administrasjon</h1></div>
      <Seksjon tittel="Innhenting og registre" stil={{ ikon: 'lag', farge: '#22709E' }}>
        <ul className="wi-liste wi-admin">
          {adm && rad('CV-bank', 'PowerPoint-fil. Fyller ut rådgiverprofilene.', <HentCv />)}
          {adm && rad('Casebank', 'PowerPoint-fil. Legger inn caser.', <HentCaser />)}
          {adm && rad('Timeliste', 'Excel- eller CSV-fil fra Tripletex. Viser hvem som har jobbet for hvilke kunder.', <HentTimeliste />)}
          {rad('Rådgivere', 'Ny profil med navn, stilling og kompetanse.', <button className="knapp knapp--sekundar" onClick={() => setNy(true)}>Legg til rådgiver</button>)}
          {rad('Markedsregisteret', 'Alle kjente virksomheter i fagområdene, også dem ingen arbeider med.', <a className="knapp knapp--sekundar" href={til('kunder', 'marked')}>Åpne registeret</a>)}
        </ul>
      </Seksjon>
      {!adm && <p className="dempet liten-tekst">En administrator henter inn filer og slår sammen registreringer.</p>}
      <Kontroll />
      <ProfilMangler />
      {adm && <Sikkerhet />}
      {ny && <RadgiverPanel lukk={() => setNy(false)} />}
    </>
  );
}
