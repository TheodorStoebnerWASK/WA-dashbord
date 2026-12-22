'use client';
// «/» var WA Helse. Gamle lenker med en side i adressen (/#marked/…) går dit, ellers åpnes oversikten.
import { useEffect } from 'react';

export function Inngang({ start }: { start: string }) {
  useEffect(() => { location.replace(location.hash.length > 1 ? `/helse${location.search}${location.hash}` : start); }, [start]);
  return <div className="laster"><span className="spinner" /> Åpner …</div>;
}
