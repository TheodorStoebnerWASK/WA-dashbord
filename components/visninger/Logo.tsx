'use client';
import { useState } from 'react';
import { navnLogo } from '@/lib/navnLogo';
import type { Selskap } from '@/lib/types';

export function Logo({ s, str = 40 }: { s: Selskap; str?: number }) {
  const [feil, setFeil] = useState(false);
  const init = s.navn.replace(/\(.*?\)/g, '').split(/\s+/).filter((w) => /^[A-ZÆØÅ0-9]/i.test(w)).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
  const src = navnLogo(s.navn) || s.logo;
  if (src && !feil) return <img className="logo" src={src} alt="" width={str} height={str} style={{ width: str, height: str }} onError={() => setFeil(true)} />;
  return <span className="logo logo-init" style={{ width: str, height: str }} aria-hidden>{init}</span>;
}
