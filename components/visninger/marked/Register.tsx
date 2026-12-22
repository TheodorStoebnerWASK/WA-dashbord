'use client';
import { useMemo, useState } from 'react';
import { useUnderside } from '../../felles';
import { Metode } from '../../Metode';
import { Logo } from '../Logo';
import { belop, type Regnskapsvurdering } from '@/lib/helse/marked';
import { medlemAv, ORGANISASJONER } from '@/lib/medlemskap';
import { rxAv } from '@/lib/kundesignal';
import type { AccessData, MarkedData, Selskap } from '@/lib/types';
import { Belop, Endring, KILDE_MARKED, Mangler, sektorstil } from './felles';
import { Selskapsprofil } from './Profil';

type Kol = 'navn' | 'sektor' | 'omsetning' | 'endring' | 'ansatte' | 'resultat';
const KOL: { id: Kol; navn: string }[] = [
  { id: 'navn', navn: 'Selskap' }, { id: 'sektor', navn: 'Sektor' }, { id: 'omsetning', navn: 'Omsetning' }, { id: 'endring', navn: 'Endring' }, { id: 'ansatte', navn: 'Ansatte' }, { id: 'resultat', navn: 'Årsresultat' },
];
const OMS = [['', 'Alle'], ['0-10', 'Under 10 mill.'], ['10-100', '10–100 mill.'], ['100-1000', '100 mill.–1 mrd.'], ['1000-', 'Over 1 mrd.'], ['mangler', 'Mangler data']] as const;
const ANS = [['', 'Alle'], ['0-10', 'Under 10'], ['10-50', '10–49'], ['50-250', '50–249'], ['250-', '250 eller flere'], ['mangler', 'Mangler data']] as const;
const iSpenn = (n: number | null | undefined, sp: string) => {
  if (!sp) return true;
  if (sp === 'mangler') return n == null;
  if (n == null) return false;
  const [a, b] = sp.split('-');
  return n >= Number(a) && (!b || n < Number(b));
};
const TOM = { gruppe: '', oms: '', ans: '', aar: '', org: '', norge: false, nm: false };

export function Register({ marked, acc, v }: { marked: MarkedData; acc: AccessData | null; v: Map<string, Regnskapsvurdering> }) {
  const [side, settSide] = useUnderside();
  const sektor = side.startsWith('sektor:') ? side.slice(7) : '';
  const [sok, setSok] = useState('');
  const [f, setF] = useState(TOM);
  const [vis, setVis] = useState(false);
  const [sort, setSort] = useState<{ k: Kol; ned: boolean }>({ k: 'omsetning', ned: true });
  const [antall, setAntall] = useState(50);
  const sektornavn = useMemo(() => new Map(marked.sektorer.map((x) => [x.id, x.navn])), [marked]);
  const iNyeMetoder = useMemo(() => {
    const eiere = [...new Set(Object.values(acc?.metoder || {}).map((m) => m.selskap).filter(Boolean))] as string[];
    return new Set(marked.selskaper.filter((s) => { const rx = rxAv(s.match); return rx && eiere.some((e) => rx.test(e)); }).map((s) => s.nokkel));
  }, [marked, acc]);
  const grupper = useMemo(() => [...new Set(marked.selskaper.filter((s) => !sektor || s.sektor === sektor).map((s) => s.gruppe).filter(Boolean))].sort((a, b) => a!.localeCompare(b!, 'nb')) as string[], [marked, sektor]);
  const aar = useMemo(() => [...new Set([...v.values()].map((x) => x.r?.aar).filter(Boolean))].sort((a, b) => b! - a!) as number[], [v]);
  const gruppe = grupper.includes(f.gruppe) ? f.gruppe : '';

  const liste = useMemo(() => {
    const q = sok.trim().toLowerCase();
    const verdi = (s: Selskap): string | number | null => { const r = v.get(s.nokkel); return sort.k === 'navn' ? s.navn : sort.k === 'sektor' ? sektornavn.get(s.sektor) || '' : sort.k === 'ansatte' ? s.ansatte ?? null : r?.[sort.k] ?? null; };
    return marked.selskaper.filter((s) => {
      const r = v.get(s.nokkel);
      return (!sektor || s.sektor === sektor) && (!gruppe || s.gruppe === gruppe) && (!q || `${s.navn} ${s.offisieltNavn || ''} ${s.konsern || ''} ${s.orgnr || ''} ${s.gruppe || ''}`.toLowerCase().includes(q))
        && iSpenn(r?.omsetning == null ? null : r.omsetning / 1e6, f.oms) && iSpenn(s.ansatte, f.ans) && (!f.aar || (f.aar === 'mangler' ? !r?.r : r?.r?.aar === Number(f.aar)))
        && (!f.org || medlemAv(s.nokkel).includes(f.org)) && (!f.norge || s.studier?.some((x) => x.norge)) && (!f.nm || iNyeMetoder.has(s.nokkel));
    }).sort((a, b) => {
      const x = verdi(a), y = verdi(b);
      // Manglende tall står alltid sist, uansett retning
      if (x == null || y == null) return x == null && y == null ? a.navn.localeCompare(b.navn, 'nb') : x == null ? 1 : -1;
      const d = typeof x === 'string' ? x.localeCompare(y as string, 'nb') : x - (y as number);
      return (sort.ned ? -d : d) || a.navn.localeCompare(b.navn, 'nb');
    });
  }, [marked, v, sektor, gruppe, sok, f, sort, sektornavn, iNyeMetoder]);

  const valgt = side && !sektor ? marked.selskaper.find((s) => s.nokkel === side) : undefined;
  if (valgt) return <Selskapsprofil key={valgt.nokkel} s={valgt} marked={marked} acc={acc} v={v} tilbake={() => settSide(valgt.sektor ? `sektor:${valgt.sektor}` : '')} apne={settSide} />;

  const aktive = [gruppe, f.oms, f.ans, f.aar, f.org, f.norge, f.nm].filter(Boolean).length;
  const velg = (etikett: string, felt: 'gruppe' | 'oms' | 'ans' | 'aar' | 'org', valg: readonly (readonly [string, string])[]) => (
    <label className="velger"><span className="eyebrow">{etikett}</span><select value={felt === 'gruppe' ? gruppe : f[felt]} onChange={(e) => { setF({ ...f, [felt]: e.target.value }); setAntall(50); }}>{valg.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</select></label>
  );
  return (
    <>
      <div className="lokale-filtre marked-filtre">
        <input className="sokefelt" type="search" placeholder="Søk i hele registeret" aria-label="Søk i registeret" value={sok} onChange={(e) => { setSok(e.target.value); if (e.target.value && sektor) settSide(''); setAntall(50); }} />
        <label className="velger"><span className="eyebrow">Sektor</span><select value={sektor} onChange={(e) => { settSide(e.target.value ? `sektor:${e.target.value}` : ''); setAntall(50); }}><option value="">Alle sektorer</option>{marked.sektorer.map((x) => <option key={x.id} value={x.id}>{x.navn}</option>)}</select></label>
        <button className="knapp knapp-lys" aria-expanded={vis} onClick={() => setVis(!vis)}>Flere filtre{aktive ? ` (${aktive})` : ''}</button>
        {aktive > 0 && <button className="lenkeknapp" onClick={() => setF(TOM)}>Nullstill</button>}
      </div>
      {vis && (
        <div className="marked-flere">
          {velg('Underkategori', 'gruppe', [['', 'Alle'], ...grupper.map((g) => [g, g] as const)])}
          {velg('Omsetning', 'oms', OMS)}
          {velg('Registrerte ansatte', 'ans', ANS)}
          {velg('Regnskapsår', 'aar', [['', 'Alle'], ...aar.map((a) => [String(a), String(a)] as const), ['mangler', 'Mangler regnskap']])}
          {velg('Medlemskap', 'org', [['', 'Alle'], ...ORGANISASJONER.map((o) => [o.id, o.navn] as const)])}
          <label className="bryter"><input type="checkbox" checked={f.norge} onChange={(e) => setF({ ...f, norge: e.target.checked })} /> Norske kliniske studier</label>
          <label className="bryter"><input type="checkbox" checked={f.nm} onChange={(e) => setF({ ...f, nm: e.target.checked })} /> Saker i Nye metoder</label>
        </div>
      )}
      <p className="dempet liten-tekst" aria-live="polite">{liste.length.toLocaleString('nb-NO')} {liste.length === 1 ? 'virksomhet' : 'virksomheter'}{sektor ? ` i ${sektornavn.get(sektor)}` : ''}</p>
      <div className="tabell-rull">
        <table className="pa-tabell marked-tabell">
          <thead><tr>{KOL.map((k) => (
            <th key={k.id} className={`k-${k.id}`} aria-sort={sort.k === k.id ? (sort.ned ? 'descending' : 'ascending') : 'none'}>
              <button onClick={() => setSort(sort.k === k.id ? { k: k.id, ned: !sort.ned } : { k: k.id, ned: !['navn', 'sektor'].includes(k.id) })}>{k.navn}<span aria-hidden>{sort.k === k.id ? (sort.ned ? ' ↓' : ' ↑') : ''}</span></button>
            </th>
          ))}</tr></thead>
          <tbody>{liste.slice(0, antall).map((s) => {
            const r = v.get(s.nokkel);
            const utenNorsk = !s.orgnr;
            return (
              <tr key={s.nokkel} className="klikkbar" onClick={() => settSide(s.nokkel)}>
                <td className="k-navn"><span className="marked-navn"><Logo s={s} str={32} /><span><button className="radlenke" onClick={(e) => { e.stopPropagation(); settSide(s.nokkel); }}>{s.navn}</button><span className="dempet liten-tekst">{s.gruppe}</span></span></span></td>
                <td className="k-sektor"><i className="prikk" style={{ background: sektorstil(s.sektor).farge }} /> {sektornavn.get(s.sektor)}</td>
                <td className="k-omsetning">{r?.omsetning != null ? <>{belop(r.omsetning)}<span className="dempet liten-tekst">{r.r!.aar}{r.r!.valuta !== 'NOK' ? `, fra ${r.r!.valuta}` : ''}</span></> : <Mangler t={utenNorsk ? 'Ingen norsk enhet' : undefined} />}</td>
                <td className="k-endring">{utenNorsk ? <span className="mangler">–</span> : <Endring v={r} />}</td>
                <td className="k-ansatte">{s.ansatte != null ? s.ansatte.toLocaleString('nb-NO') : utenNorsk ? <span className="mangler">–</span> : <Mangler />}</td>
                <td className="k-resultat">{utenNorsk ? <span className="mangler">–</span> : <Belop n={r?.resultat} />}</td>
              </tr>
            );
          })}</tbody>
        </table>
      </div>
      {!liste.length && <p className="tomt">Ingen virksomheter passer med valgene.</p>}
      {antall < liste.length && <button className="knapp knapp-lys vis-flere" onClick={() => setAntall(antall + 100)}>Vis flere ({liste.length - antall} igjen)</button>}
      <Metode>
        <p>Beløp i annen valuta er regnet om til kroner med Norges Banks årsgjennomsnitt før sortering. Opprinnelig valuta står i profilen.</p>
        <p>Endring er omsetning mot året før. Den beregnes ikke når regnskapsperiodene er ulikt lange, når valutaen er byttet, når året før mangler, eller når beløp trolig er ført i tusen kroner. * markerer store endringer som kan skyldes fusjon, fisjon eller endret virksomhet.</p>
        <p>Ansatte er tallet i Enhetsregisteret. Ansatte i datterselskaper er ikke med. Medlemskap er lest fra åpne medlemslister: {ORGANISASJONER.map((o) => `${o.navn} (${new Date(o.kontrollert).toLocaleDateString('nb-NO')})`).join(', ')}.</p>
      </Metode>
      <p className="dempet liten-tekst">{KILDE_MARKED}</p>
    </>
  );
}
