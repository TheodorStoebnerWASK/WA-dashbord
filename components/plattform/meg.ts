'use client';
// Rådgiveren som arbeider i denne nettleseren. Valget er felles for alle sidene på plattformen.
import { useEffect, useState } from 'react';

const NAVN = 'wa-helse-navn';
export const mittNavn = () => { try { return localStorage.getItem(NAVN) || ''; } catch { return ''; } };
export const settMittNavn = (n: string) => { try { localStorage.setItem(NAVN, n); } catch { /* ok */ } window.dispatchEvent(new Event('wa-meg')); };
export function useValgtNavn() {
  const [navn, sett] = useState('');
  useEffect(() => { const f = () => sett(mittNavn()); f(); window.addEventListener('wa-meg', f); return () => window.removeEventListener('wa-meg', f); }, []);
  return navn;
}
