'use client';
// Den faste toppen på plattformen: samme hovedmeny på alle sider. Fagområdene har sine egne faner på raden under.
import { useEffect, useState, type ReactNode } from 'react';
import { Ikon } from '../Ikon';
import { INTERN_SEKTORER, type InternSektor } from '@/lib/intern/typer';

export type Hovedvalg = 'oversikt' | 'kunder' | 'prosjekter' | 'fagomrader' | 'politikk' | 'nyheter' | 'byraet';

let lagret: string[] | null = null;
/** Fagområdene man er logget inn på. null til svaret er kommet. */
export function useTilgang() {
  const [t, sett] = useState<string[] | null>(lagret);
  useEffect(() => {
    if (lagret) return;
    fetch('/api/tilgang').then((r) => (r.ok ? r.json() : { omrader: [] })).then((t: { omrader: string[] }) => { lagret = t.omrader; sett(lagret); }).catch(() => {});
  }, []);
  return t;
}

/** Politikk ligger i WA Public Affairs. Uten tilgang dit åpnes politikken i et fagområde man har. */
const politikkSti = (t: string[] | null) => {
  if (!t || t.includes('pa')) return '/pa#oversikt';
  const s = INTERN_SEKTORER.find((x) => x.id !== 'pa' && t.includes(x.id));
  return s ? `${s.sti}#politikk` : '/pa#oversikt';
};

export async function loggUt() { await fetch('/api/logout', { method: 'POST' }); location.href = '/login'; }

/** Hold aktivt valg synlig i de rullbare menyradene på mobil. */
export function visAktiv() {
  for (const el of document.querySelectorAll<HTMLElement>('.faner-indre .på, .underfaner-indre .på')) {
    const rad = el.closest<HTMLElement>('.faner-indre, .underfaner-indre')!;
    rad.scrollLeft += el.getBoundingClientRect().left - rad.getBoundingClientRect().left - (rad.clientWidth - el.offsetWidth) / 2;
  }
}

export function PlattformTopp({ aktiv, sok, hoyre, children }: { aktiv: Hovedvalg; sok?: ReactNode; hoyre?: ReactNode; children?: ReactNode }) {
  const t = useTilgang();
  const meny: { id: Hovedvalg; navn: string; ikon: string; href: string }[] = [
    { id: 'oversikt', navn: 'Oversikt', ikon: 'hus', href: '/intern#oversikt' },
    { id: 'kunder', navn: 'Kunder og salg', ikon: 'mal', href: '/intern#kunder' },
    { id: 'prosjekter', navn: 'Prosjekter', ikon: 'liste', href: '/intern#prosjekter' },
    { id: 'fagomrader', navn: 'Fagområder', ikon: 'lag', href: '/intern#fagomrader' },
    { id: 'politikk', navn: 'Politikk', ikon: 'storting', href: politikkSti(t) },
    { id: 'nyheter', navn: 'Nyheter', ikon: 'avis', href: '/intern#nyheter' },
    { id: 'byraet', navn: 'Byrået', ikon: 'folk', href: '/intern#byraet' },
  ];
  return (
    <header className="topp plattform">
      <div className="topp-indre">
        <a className="topp-logo" href="/intern#oversikt" aria-label="Til oversikten"><img src="/wa-logo.svg" alt="Wergeland/Apenes" width={401} height={26} /></a>
        {sok}
        <div className="topp-hoyre">{hoyre}</div>
      </div>
      <nav className="faner" aria-label="Hovedmeny"><div className="faner-indre">
        {meny.map((m) => <a key={m.id} href={m.href} className={m.id === aktiv ? 'på' : undefined} aria-current={m.id === aktiv ? 'page' : undefined}><Ikon navn={m.ikon} str={15} />{m.navn}</a>)}
      </div></nav>
      {children}
    </header>
  );
}

/** Raden med de fire fagområdene, og fanene i det som er åpent. */
export function OmradeRad({ aktiv, children }: { aktiv?: InternSektor; children?: ReactNode }) {
  const t = useTilgang();
  return (
    <nav className="underfaner omraderad" aria-label="Fagområder"><div className="underfaner-indre">
      <span className="omradevalg">
        {INTERN_SEKTORER.map((s) => { const har = !t || t.includes(s.id); return (
          <a key={s.id} href={har ? omradeSti(s.id) : `/login?til=${s.id}`} className={s.id === aktiv ? 'valgt' : undefined} aria-current={s.id === aktiv ? 'page' : undefined} style={s.id === aktiv ? { color: s.farge, borderColor: s.farge } : undefined} title={har ? s.navn : `${s.navn}: logg inn`}>
            <Ikon navn={s.ikon} str={14} />{s.navn.replace('WA ', '')}</a>); })}
      </span>
      {children}
    </div></nav>
  );
}
/** Startsiden i et fagområde. WA Public Affairs åpner på markedet; politikken der ligger under Politikk. */
export const omradeSti = (s: InternSektor) => (s === 'pa' ? '/pa#kunder' : INTERN_SEKTORER.find((x) => x.id === s)!.sti);
