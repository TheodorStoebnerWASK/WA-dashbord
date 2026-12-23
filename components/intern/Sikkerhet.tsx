'use client';
import { useEffect, useState } from 'react';
import { Seksjon } from '../felles';
import type { SikkerhetSvar } from '@/lib/sikkerhet';

export function Sikkerhet() {
  const [s, setS] = useState<SikkerhetSvar | null>(null);
  useEffect(() => { fetch('/api/intern?sikkerhet=1', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then(setS).catch(() => {}); }, []);
  if (!s) return null;
  return (
    <Seksjon tittel="Sikkerhet" stil={{ ikon: 'skjold', farge: '#22709E' }}>
      <ul className="wi-liste wi-sikkerhet">{s.punkter.map((p) => <li key={p.navn}><b>{p.navn}</b> <span className={p.ok ? 'wi-gronn' : 'wi-rod'}>{p.ok ? 'I orden' : 'Bør rettes'}</span><span className="dempet liten-tekst wi-linje">{p.tekst}</span></li>)}</ul>
      {s.forsok && <p className="dempet liten-tekst">Siste 15 minutter: {s.forsok.feil} mislykkede innlogginger, {s.forsok.sperret} sperrede adresser.</p>}
    </Seksjon>
  );
}
