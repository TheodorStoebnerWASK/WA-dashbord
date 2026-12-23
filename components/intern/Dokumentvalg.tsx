'use client';
// Felt der dokumentet enten er en lenke eller en fil som lastes opp.
import { useRef, useState } from 'react';
import { AKSEPT, DELSTORRELSE, endelse, erFil, filnavn, FILTYPER, MAKS_FIL } from '@/lib/intern/fil';
import { Ikon } from '../Ikon';

async function lastOpp(f: File, frem: (andel: number) => void): Promise<string> {
  if (!FILTYPER[endelse(f.name)]) throw new Error('Filtypen kan ikke lastes opp. Bruk PDF, PowerPoint, Word, Excel eller bilde.');
  if (!f.size) throw new Error('Filen er tom.');
  if (f.size > MAKS_FIL) throw new Error('Filen kan være på inntil 100 MB.');
  const id = crypto.randomUUID(), deler = Math.ceil(f.size / DELSTORRELSE);
  for (let i = 0; i < deler; i++) {
    const q = new URLSearchParams({ id, navn: f.name, del: String(i), str: String(f.size) });
    const r = await fetch(`/api/intern/fil?${q}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: f.slice(i * DELSTORRELSE, (i + 1) * DELSTORRELSE) }).catch(() => { throw new Error('Mistet forbindelsen. Prøv igjen.'); });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.feil || `Kunne ikke laste opp filen (feil ${r.status}).`);
    if (j.url) return j.url;
    frem((i + 1) / deler);
  }
  throw new Error('Filen ble ikke lastet opp riktig. Prøv igjen.');
}

export function Dokumentvalg({ verdi, sett, krav, etikett, navn = 'Adresse', plassholder = 'https://' }: { verdi: string; sett: (url: string, filtittel?: string) => void; krav?: boolean; etikett?: string; navn?: string; plassholder?: string }) {
  const inn = useRef<HTMLInputElement>(null);
  const [andel, setAndel] = useState<number | null>(null), [feil, setFeil] = useState('');
  const velg = async (f?: File) => {
    if (!f) return;
    setFeil(''); setAndel(0);
    try { sett(await lastOpp(f, setAndel), f.name.replace(/\.[^.]+$/, '').replace(/_/g, ' ')); } catch (e) { setFeil((e as Error).message); }
    finally { setAndel(null); if (inn.current) inn.current.value = ''; }
  };
  return (
    <div className={etikett ? 'wi-felt bred' : 'wi-dokvalg-alene'}>{etikett && <span>{etikett}</span>}
      <div className="wi-dokvalg">
        {erFil(verdi) ? <><span className="wi-fil"><Ikon navn="dokument" str={16} /> {filnavn(verdi)}</span><button type="button" className="lenkeknapp" onClick={() => sett('')}>Bytt</button></>
          : <><input aria-label={navn} type="url" placeholder={plassholder} required={krav} disabled={andel != null} value={verdi} onChange={(e) => sett(e.target.value)} /><button type="button" className="wi-lastopp" disabled={andel != null} onClick={() => inn.current?.click()}>{andel == null ? 'Last opp fil' : `Laster opp ${Math.round(andel * 100)} %`}</button></>}
        <input ref={inn} type="file" accept={AKSEPT} hidden aria-label="Velg fil" onChange={(e) => velg(e.target.files?.[0])} />
      </div>
      {feil && <p className="feilmelding" role="alert">{feil}</p>}
    </div>
  );
}
