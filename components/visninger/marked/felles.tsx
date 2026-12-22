'use client';
import type { Regnskapsvurdering } from '@/lib/helse/marked';
import { belop } from '@/lib/helse/marked';
import type { Stil } from '../../Ikon';

export const SEKTORSTIL: Record<string, Stil> = {
  legemidler: { ikon: 'pille', farge: '#1F7A52' }, medtek: { ikon: 'puls', farge: '#C2410C' }, digital: { ikon: 'skjerm', farge: '#22709E' },
  tjenester: { ikon: 'sykehus', farge: '#2F6F99' }, apotek: { ikon: 'hus', farge: '#237A55' }, arbeid: { ikon: 'koffert', farge: '#5B4B8A' },
  omsorg: { ikon: 'hjerte', farge: '#A35714' }, syn: { ikon: 'sok', farge: '#1E4FA0' }, dyrehelse: { ikon: 'blad', farge: '#5E7A1F' },
  tannhelse: { ikon: 'stjerne', farge: '#22709E' }, trening: { ikon: 'lyn', farge: '#8A6100' }, forsikring: { ikon: 'skjold', farge: '#7A4AA0' },
  organisasjoner: { ikon: 'folk', farge: '#C0397A' },
};
export const sektorstil = (id: string) => SEKTORSTIL[id] || { ikon: 'bygg', farge: '#5E5B55' };

export const KILDE_MARKED = 'Kilder: Brønnøysundregistrene, EMA, ClinicalTrials.gov og Nye metoder. Regnskapstall gjelder den registrerte virksomheten. Regnskapsår, valuta og datadekning kan variere.';
export const Mangler = ({ t = 'Mangler data' }: { t?: string }) => <span className="mangler">{t}</span>;

export function Endring({ v }: { v?: Regnskapsvurdering }) {
  if (v?.endring == null) return <span className="mangler" title={v?.endringGrunn}>{v?.r ? 'Ikke beregnet' : 'Mangler data'}</span>;
  const n = Math.round(v.endring);
  return <span className={n > 0 ? 'opp' : n < 0 ? 'ned' : undefined}>{n > 0 ? '+' : ''}{n.toLocaleString('nb-NO')} %{Math.abs(v.endring) > 100 || v.endring < -50 ? ' *' : ''}</span>;
}
export const Belop = ({ n }: { n: number | null | undefined }) => (n == null ? <Mangler /> : <>{belop(n)}</>);
export const gaTilSelskap = (nokkel: string) => { location.hash = `marked/selskaper/${encodeURIComponent(nokkel)}`; };
