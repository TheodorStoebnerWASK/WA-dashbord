'use client';
// Den faste toppen på alle sider: søk, bruker, hovedmenyen og de fire fagområdene. Fanene i siden som er åpen, ligger under.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Ikon } from '../Ikon';
import { ALLE_PERSONER } from '@/lib/team';
import { INTERN_SEKTORER, type InternSektor } from '@/lib/intern/typer';
import { settMittNavn, useValgtNavn } from './meg';

export type Hovedvalg = 'oversikt' | 'kunder' | 'prosjekter' | 'arendalsuka' | 'byraet';
const MENY: { id: Hovedvalg; navn: string; ikon: string }[] = [
  { id: 'oversikt', navn: 'Oversikt', ikon: 'hus' },
  { id: 'kunder', navn: 'Kunder og salg', ikon: 'mal' },
  { id: 'prosjekter', navn: 'Oppdrag', ikon: 'liste' },
  { id: 'arendalsuka', navn: 'Arendalsuka', ikon: 'kalender' },
  { id: 'byraet', navn: 'Byrået', ikon: 'folk' },
];

interface Tilgang { omrader: string[]; bruker?: { id: string; navn: string; fullt: string; kilde?: string } }
let lagret: Tilgang | null = null;
/** Den innloggede og fagområdene hen har tilgang til. null til svaret er kommet. */
export function useTilgang() {
  const [t, sett] = useState<Tilgang | null>(lagret);
  useEffect(() => {
    if (lagret) return;
    fetch('/api/tilgang').then((r) => (r.ok ? r.json() : { omrader: [] })).then((t: Tilgang) => { lagret = t; sett(t); }).catch(() => {});
  }, []);
  return t;
}

export async function loggUt() { await fetch('/api/logout', { method: 'POST' }); location.href = '/login'; }

/** Hold aktivt valg synlig i de rullbare menyradene på mobil. */
export function visAktiv() {
  for (const el of document.querySelectorAll<HTMLElement>('.faner-indre .på, .underfaner-indre .på')) {
    const rad = el.closest<HTMLElement>('.faner-indre, .underfaner-indre')!;
    rad.scrollLeft += el.getBoundingClientRect().left - rad.getBoundingClientRect().left - (rad.clientWidth - el.offsetWidth) / 2;
  }
}

export function PlattformTopp({ aktiv, omrade, sok, hoyre, profil, children }: { aktiv?: Hovedvalg; omrade?: InternSektor; sok?: ReactNode; hoyre?: ReactNode; profil?: ReactNode; children?: ReactNode }) {
  const t = useTilgang();
  return (
    <header className="topp plattform">
      <div className="topp-indre">
        <a className="topp-logo" href="/intern#oversikt" aria-label="Til oversikten"><img src="/wa-logo.svg" alt="Wergeland/Apenes" width={401} height={26} /></a>
        {sok || <span className="globalsok" />}
        <div className="topp-hoyre">{hoyre}{profil || <BrukerMeny />}</div>
      </div>
      <div className="hovedrad">
        <nav className="faner" aria-label="Hovedmeny"><div className="faner-indre">
          {MENY.map((m) => <a key={m.id} href={`/intern#${m.id}`} className={m.id === aktiv ? 'på' : undefined} aria-current={m.id === aktiv ? 'page' : undefined}><Ikon navn={m.ikon} str={15} />{m.navn}</a>)}
        </div></nav>
        <nav className="omradeband" aria-label="Fagområder">
          {INTERN_SEKTORER.map((s) => { const har = !t || t.omrader.includes(s.id), valgt = s.id === omrade; return (
            <a key={s.id} href={har ? s.sti : `/login?til=${s.id}`} aria-label={s.navn} className={valgt ? 'valgt' : undefined} aria-current={valgt ? 'page' : undefined} style={{ '--omr': s.farge } as CSSProperties} title={har ? undefined : `${s.navn}: krever innlogging`}><span className="lang">{s.navn}</span><span className="kort">{s.kort}</span></a>); })}
        </nav>
      </div>
      {children}
    </header>
  );
}

/** Hvem som arbeider, egne sider og utlogging. Lik på alle sider; siden kan legge til egne valg. */
export function BrukerMeny({ personer = ALLE_PERSONER, nytt = 0, forfalt = 0, children }: { forfalt?: number; personer?: { id: string; navn: string; fullt: string }[]; nytt?: number; children?: (lukk: () => void) => ReactNode }) {
  const t = useTilgang(), valgt = useValgtNavn();
  const [apen, setApen] = useState(false);
  const boks = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const lukk = (e: MouseEvent) => { if (!boks.current?.contains(e.target as Node)) setApen(false); };
    const tast = (e: KeyboardEvent) => { if (e.key === 'Escape') setApen(false); };
    document.addEventListener('mousedown', lukk); document.addEventListener('keydown', tast);
    return () => { document.removeEventListener('mousedown', lukk); document.removeEventListener('keydown', tast); };
  }, []);
  // Fagområdene bruker det valgte navnet til «mine selskaper», så det følger den innloggede
  const innlogget = t?.bruker;
  useEffect(() => { if (innlogget && innlogget.navn !== valgt) settMittNavn(innlogget.navn); }, [innlogget, valgt]);
  const meg = innlogget || personer.find((r) => r.navn === valgt || r.fullt === valgt);
  const bilde = ALLE_PERSONER.find((x) => x.id === meg?.id)?.bilde;
  return (
    <div className="profilmeny" ref={boks}>
      <button className="profil-valg" aria-label={`Bruker: ${meg?.navn || 'velg navn'}`} aria-expanded={apen} onClick={() => setApen(!apen)}>
        {bilde ? <img className="avatar" src={`/team/${meg!.id}.jpg`} alt="" width={28} height={28} /> : <Ikon navn="folk" str={18} />}
        <span>{meg?.navn || 'Velg navn'}</span>
        {forfalt > 0 && innlogget?.kilde === 'epost' && <span className="profil-antall" title="Forfalte oppgaver" aria-label={`${forfalt} forfalte oppgaver`}>{forfalt}</span>}
        {nytt > 0 && <span className="profil-prikk" aria-label={`${nytt} nye i overvåkingen`} />}
      </button>
      {apen && (
        <div className="profilmeny-panel">
          {innlogget ? <p className="profilmeny-navn">{innlogget.fullt}</p> : (
            <label className="profilmeny-navn wi-meg"><span>Du er</span>
              <select value={meg?.navn || ''} onChange={(e) => settMittNavn(e.target.value)}>
                <option value="">Velg navn</option>{personer.map((r) => <option key={r.id} value={r.navn}>{r.fullt}</option>)}
              </select>
            </label>
          )}
          {children?.(() => setApen(false))}
          <button className="profilmeny-ut" onClick={loggUt}>Logg ut</button>
        </div>
      )}
    </div>
  );
}
