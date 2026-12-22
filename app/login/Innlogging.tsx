'use client';
import { useEffect, useState } from 'react';

const NAVN: Record<string, string> = { helse: 'WA Helse', maritim: 'WA Maritim', kritisk: 'WA Kritisk infrastruktur', pa: 'WA Public Affairs' };

const FEIL: Record<string, string> = {
  tilgang: 'Kontoen har ikke tilgang ennå. Be administrator legge den til.', avbrutt: 'Innloggingen ble avbrutt. Prøv igjen.', utlopt: 'Innloggingen tok for lang tid. Prøv igjen.',
  microsoft: 'Microsoft bekreftet ikke innloggingen. Prøv igjen.', oppsett: 'Innlogging med Microsoft er ikke satt opp ennå.',
};

export default function Innlogging({ microsoft, medPassord }: { microsoft: boolean; medPassord: boolean }) {
  const [pw, setPw] = useState('');
  const [til, setTil] = useState('');
  useEffect(() => { const q = new URLSearchParams(location.search); setTil(q.get('til') || ''); setFeil(FEIL[q.get('feil') || ''] || ''); }, []);
  const [feil, setFeil] = useState('');
  const [jobber, setJobber] = useState(false);
  return (
    <main className="login">
      <div className="login-boks">
        <img className="login-logo" src="/wa-logo-hvit.svg" alt="Wergeland/Apenes" width={320} height={21} />
        <p className="eyebrow">Internt verktøy</p>
        <h1>{NAVN[til] || 'Wergeland Apenes'}</h1>
        {microsoft && <a className="knapp knapp-hvit login-microsoft" href={`/api/sso/start${til ? `?til=${encodeURIComponent(til)}` : ''}`}>
          <svg width="16" height="16" viewBox="0 0 21 21" aria-hidden="true"><path fill="#f25022" d="M0 0h10v10H0z" /><path fill="#7fba00" d="M11 0h10v10H11z" /><path fill="#00a4ef" d="M0 11h10v10H0z" /><path fill="#ffb900" d="M11 11h10v10H11z" /></svg>Logg inn med Microsoft</a>}
        {microsoft && medPassord && <p className="login-eller">eller med passord</p>}
        {!medPassord && feil && <p className="feil" role="alert">{feil}</p>}
        {medPassord && <form
          onSubmit={async (e) => {
            e.preventDefault();
            setJobber(true);
            setFeil('');
            const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pw, til }) });
            if (r.ok) location.href = (await r.json()).sti || '/';
            else {
              const vent = r.status === 429 ? Math.ceil(((await r.json().catch(() => ({}))).vent || 900) / 60) : 0;
              setFeil(r.status === 503 ? 'Passordet er ikke satt opp ennå (miljøvariablene i Vercel).' : vent ? `For mange feil forsøk. Prøv igjen om ${vent} min.` : 'Feil passord.');
              setJobber(false);
            }
          }}
        >
          <label className="felt">
            <span>Passord</span>
            <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus={!microsoft} autoComplete="current-password" />
          </label>
          {feil && <p className="feil" role="alert">{feil}</p>}
          <button className="knapp knapp-hvit" disabled={jobber || !pw}>{jobber ? 'Logger inn …' : 'Logg inn'}</button>
        </form>}
      </div>
      
    </main>
  );
}
