'use client';
import { useEffect, useState } from 'react';
import { Metode } from '../Metode';
import { Seksjon } from '../felles';
import { useIntern } from './felles';
import type { SikkerhetSvar } from '@/lib/sikkerhet';

const tid = (t: string) => new Date(t).toLocaleString('nb-NO', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
export function Sikkerhet() {
  const [s, setS] = useState<SikkerhetSvar | null>(null);
  const hent = () => { fetch('/api/intern?sikkerhet=1', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then(setS).catch(() => {}); };
  useEffect(hent, []);
  if (!s) return null;
  return (
    <Seksjon tittel="Sikkerhet" stil={{ ikon: 'skjold', farge: '#22709E' }}>
      <ul className="wi-liste wi-sikkerhet">{s.punkter.map((p) => <li key={p.navn}><b>{p.navn}</b> <span className={p.ok ? 'wi-gronn' : 'wi-rod'}>{p.ok ? 'I orden' : 'Bør rettes'}</span><span className="dempet liten-tekst wi-linje">{p.tekst}</span></li>)}</ul>
      {s.forsok && <p className="dempet liten-tekst">Siste 15 minutter: {s.forsok.feil} mislykkede innlogginger, {s.forsok.sperret} sperrede adresser.</p>}
      {s.kanGjenopprette && s.kopier.length > 0 && <Gjenopprett s={s} ferdig={hent} />}
      <Metode tittel="Om sikkerhetskopien">
        <p>Kopien omfatter kunder, møter, oppdrag, rådgivere, caser, Arendalsuka og overvåkingen. Opplastede dokumenter kopieres én gang, siden en lagret fil ikke kan endres. Kopiene ligger i det samme private lageret som dataene. De beskytter mot feilregistrering og sletting i løsningen, men ikke mot at selve lageret slettes i Vercel.</p>
        <p>Bare en administrator som er logget inn med Microsoft, kan sette et register tilbake. Dagens innhold kopieres først.</p>
      </Metode>
    </Seksjon>
  );
}
function Gjenopprett({ s, ferdig }: { s: SikkerhetSvar; ferdig: () => void }) {
  const { lagre, lagrer } = useIntern();
  const [kopi, setKopi] = useState(''), [fil, setFil] = useState(''), [ok, setOk] = useState('');
  const k = s.kopier.find((x) => x.id === kopi);
  return (
    <form className="reg-rad wi-gjenopprett" onSubmit={async (e) => { e.preventDefault(); if (!k || !fil || !confirm(`Sette «${s.registre[fil]}» tilbake til ${tid(k.tidspunkt)}? Endringer etter dette tas ut. Dagens innhold kopieres først.`)) return; if ((await lagre({ type: 'gjenopprett', kopi, fil })).ok) { setOk(`${s.registre[fil]} er satt tilbake til ${tid(k.tidspunkt)}.`); setKopi(''); setFil(''); ferdig(); } }}>
      <label className="velger liten"><span className="eyebrow">Sikkerhetskopi</span><select value={kopi} onChange={(e) => { setKopi(e.target.value); setFil(''); }}><option value="">Velg kopi</option>{s.kopier.map((x) => <option key={x.id} value={x.id}>{tid(x.tidspunkt)}{x.grunn ? `, ${x.grunn}` : ''}</option>)}</select></label>
      <label className="velger liten"><span className="eyebrow">Register</span><select value={fil} disabled={!k} onChange={(e) => setFil(e.target.value)}><option value="">Velg register</option>{k?.filer.map((x) => <option key={x} value={x}>{s.registre[x]}</option>)}</select></label>
      <button className="knapp knapp--sekundar" disabled={!fil || lagrer}>Gjenopprett</button>
      {ok && <p className="ok-melding" role="status">{ok}</p>}
    </form>
  );
}
