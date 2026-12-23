'use client';
// WA Helse › Kunder og salg: felles regler, navn og snarveier. Alt leses og lagres i de samme kundedataene som før
// (privat Vercel Blob via /api/kunder), så ingenting registreres to ganger.
import { useEffect, useState } from 'react';
import { finnTeam, team, type TeamPerson } from '@/lib/team';
import type { KundeStatus, PitchFase } from '@/lib/types';
import { FASE_NAVN, FASE_FARGE } from '@/lib/salgsfaser';
import { iso } from '../kunder';

export { FASE_NAVN, FASE_FARGE };

/** Salgsfasene som tilbys. «Avslag» er lagret som «ikke-na» fra før. */
export const FASER_SALG: PitchFase[] = ['aktuell', 'kontaktet', 'mote', 'avholdt', 'tilbud', 'ikke-na'];
/** Eldre faser som fortsatt kan stå på enkelte selskaper. De vises som de er, men tilbys ikke for nye registreringer. */
const ELDRE: Partial<Record<PitchFase, string>> = { vunnet: 'Vunnet (eldre registrering)', vent: 'På vent (eldre registrering)' };
export const faseNavn = (f?: PitchFase) => (f ? ELDRE[f] || FASE_NAVN[f] : '');
export const faseValg = (na?: PitchFase) => [...FASER_SALG, ...(na && !FASER_SALG.includes(na) ? [na] : [])];

/** Kundestatus. «Øvrig selskap» betyr at selskapet ikke har noen status. */
export const STATUSER: { id: KundeStatus | ''; navn: string }[] = [
  { id: 'kunde', navn: 'Kunde' }, { id: 'prospekt', navn: 'Prospekt' }, { id: 'tidligere', navn: 'Tidligere kunde' }, { id: '', navn: 'Øvrig selskap' },
];

// ---------- Hvem er jeg ----------
const NAVN = 'wa-helse-navn';
const les = () => { try { return localStorage.getItem(NAVN) || ''; } catch { return ''; } };
/** Den som bruker dashbordet (valgt én gang, huskes i nettleseren). Brukes som forhåndsvalg, aldri som filter. */
export function useMeg(): [TeamPerson | undefined, (navn: string) => void, string] {
  const [navn, setNavn] = useState('');
  useEffect(() => {
    setNavn(les());
    const f = () => setNavn(les());
    window.addEventListener('wa-meg', f);
    return () => window.removeEventListener('wa-meg', f);
  }, []);
  const sett = (n: string) => { try { localStorage.setItem(NAVN, n); } catch { /* ok */ } setNavn(n); window.dispatchEvent(new Event('wa-meg')); };
  const p = finnTeam(navn);
  return [p && team().some((x) => x.id === p.id) ? p : undefined, sett, navn];
}

// ---------- Snarveier ----------
/** Selskapsprofilen (én for alle selskaper, uansett hvor man klikker). */
export const profilLenke = (nokkel: string) => `#kunder/profil/${encodeURIComponent(nokkel)}`;
export function apneProfil(nokkel: string) { location.hash = profilLenke(nokkel).slice(1); }
export const minLenke = (id?: string) => (id ? `#kunder/mitt/${id}` : '#kunder/mitt');

export type RegType = 'mote' | 'selskap' | 'prospekt';
export interface RegValg { type: RegType; nokkel?: string; navn?: string }
/** Åpner registreringen (nytt møte, nytt selskap eller nytt prospekt) fra hvor som helst. */
export function registrer(type: RegType, valg: Omit<RegValg, 'type'> = {}) {
  window.dispatchEvent(new CustomEvent<RegValg>('ks-registrer', { detail: { type, ...valg } }));
}

// ---------- Oppfølging ----------
// Reglene ligger i lib/salgsregler.ts, så WA Intern teller på samme måte som fagdashbordene.
export * from '@/lib/salgsregler';
