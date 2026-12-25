'use client';
import { useMemo, useState } from 'react';
import { Seksjon } from '../felles';
import { Graf } from '../Graf';
import { useNyheter } from './Nyheter';
import { maneder, mndNavn, mndNokkel } from '@/lib/analyse';
import type { AccessData, MarkedData, Selskap } from '@/lib/types';
import type { GrafSpec } from '@/lib/graf';
import { S } from '@/lib/sektor';
import { tilNok } from '@/lib/valuta';
import { troligTusen } from '@/lib/helse/marked';
import { Logo } from './Logo';

// Samme validerte sammenligningsfarger som ellers i dashbordet
const FARGER = ['#2F86B8', '#E5402A', '#2E9E6E', '#DDA21A', '#8A5AB0', '#B5651D'];
const BRREG = 'Kilde: Brønnøysundregistrene (Regnskapsregisteret). Bearbeidet av Wergeland Apenes.';
const rxAv = (s?: string) => { try { return s ? new RegExp(s, 'i') : null; } catch { return null; } };
const kort = (s: Selskap) => s.navn.replace(/\s*\(.*\)/, '').replace(/\s+(Norge|Norway)$/i, '');
/** Millioner kroner. Manglende tall er null og tegnes ikke. */
const nok = (v: number | null | undefined, valuta: string, aar?: number) => { const n = tilNok(v, valuta, aar); return n == null ? null : Math.round(n / 1e6); };
type Gruppe = 'okonomi' | 'klinisk' | 'synlighet';
const GRUPPER: { id: Gruppe; navn: string }[] = [{ id: 'okonomi', navn: 'Økonomi' }, { id: 'klinisk', navn: 'Klinisk og regulatorisk utvikling' }, { id: 'synlighet', navn: 'Synlighet' }];

/** Sammenlign opptil seks selskaper: økonomi, ansatte, Nye metoder, EMA, pipeline og medieomtale. */
export function SammenlignSelskaper({ marked, acc }: { marked: MarkedData; acc: AccessData | null }) {
  const helse = S().id === 'helse';
  const { liste: alleNyheter } = useNyheter();
  const nyheter = helse ? alleNyheter : [];
  // Helse starter med fire kjente legemiddelselskaper, de andre dashbordene med de fire største i første kategori
  const startvalg = useMemo(() => (helse ? ['935925525', '965599614', '915213596', '918229353'].filter((id) => marked.selskaper.some((s) => s.nokkel === id))
    : marked.selskaper.filter((s) => s.sektor === marked.sektorer[0]?.id && s.omsetningNok).sort((a, b) => b.omsetningNok! - a.omsetningNok!).slice(0, 4).map((s) => s.nokkel)), [marked, helse]);
  const [valgt, setValgt] = useState<string[]>(startvalg);
  const sel = valgt.map((id) => marked.selskaper.find((s) => s.nokkel === id)).filter(Boolean) as Selskap[];
  const farge = (i: number) => FARGER[i % FARGER.length];

  const specs = useMemo(() => {
    const ut: (GrafSpec & { gruppe: Gruppe })[] = [];
    if (!sel.length) return ut;
    const aar = [...new Set(sel.flatMap((s) => (s.regnskap || []).map((r) => r.aar)))].sort();
    const verdi = (s: Selskap, a: number, felt: 'omsetning' | 'resultat' | 'driftsresultat') => {
      const r = s.regnskap?.find((x) => x.aar === a);
      return r && !troligTusen(s.regnskap || []).has(a) ? nok(r[felt], r.valuta, r.aar) : null;
    };
    if (aar.length) {
      ut.push({
        id: `smp-oms-${valgt.join('_')}`, gruppe: 'okonomi', tittel: 'Omsetning', undertittel: 'Driftsinntekter i den registrerte virksomheten, millioner kroner', form: 'stolpe', enhet: 'mill. kr', kilde: BRREG,
        kategorier: aar.map(String), serier: sel.map((s, i) => ({ navn: kort(s), farge: farge(i), data: aar.map((a) => verdi(s, a, 'omsetning')) })),
      });
      ut.push({
        id: `smp-res-${valgt.join('_')}`, gruppe: 'okonomi', tittel: 'Årsresultat', undertittel: 'Millioner kroner', form: 'stolpe', enhet: 'mill. kr', kilde: BRREG,
        kategorier: aar.map(String), serier: sel.map((s, i) => ({ navn: kort(s), farge: farge(i), data: aar.map((a) => verdi(s, a, 'resultat')) })),
      });
      // Hvert selskaps siste år, så ingen får 0 fordi regnskapet for siste år mangler
      const sisteR = (s: Selskap) => s.regnskap?.find((x) => x.omsetning && x.driftsresultat != null && x.omsetning >= 1e6 && !troligTusen(s.regnskap || []).has(x.aar));
      const medMargin = sel.filter(sisteR);
      if (medMargin.length) ut.push({
        id: `smp-margin-${valgt.join('_')}`, gruppe: 'okonomi', tittel: 'Driftsmargin', undertittel: 'Driftsresultat i prosent av omsetning, siste tilgjengelige regnskapsår', form: 'liggende', enhet: '%', kilde: BRREG,
        kategorier: medMargin.map((s) => `${kort(s)} (${sisteR(s)!.aar})`),
        serier: [{ navn: 'Driftsmargin', data: medMargin.map((s) => Math.round((1000 * sisteR(s)!.driftsresultat!) / sisteR(s)!.omsetning!) / 10), fargerPerPunkt: medMargin.map((s) => farge(sel.indexOf(s))) }],
      });
    }
    if (sel.some((s) => s.ansatte != null)) ut.push({
      id: `smp-ansatte-${valgt.join('_')}`, gruppe: 'okonomi', tittel: 'Registrerte ansatte', undertittel: 'Ansatte registrert på virksomheten i Enhetsregisteret', form: 'liggende', enhet: 'ansatte', kilde: 'Kilde: Brønnøysundregistrene (Enhetsregisteret). Bearbeidet av Wergeland Apenes.',
      kategorier: sel.map(kort), serier: [{ navn: 'Ansatte', data: sel.map((s) => s.ansatte ?? null), fargerPerPunkt: sel.map((_, i) => farge(i)) }],
    });

    // Nye metoder: siste status per metode for hvert selskap
    if (acc?.metoder) {
      const typer = [['innfort', 'Innført', '#2E9E6E'], ['ikke-innfort', 'Ikke innført', '#E5402A'], ['bestilt', 'Bestilt, ikke besluttet', '#2F86B8']] as const;
      const telling = sel.map((s) => {
        const rx = rxAv(s.match);
        const t: Record<string, number> = { innfort: 0, 'ikke-innfort': 0, bestilt: 0 };
        for (const m of Object.values(acc.metoder!)) {
          if (!rx || !m.selskap || !rx.test(m.selskap)) continue;
          const bsf = [...m.h].reverse().find((h) => h.f === 'bsf');
          if (bsf && (bsf.s === 'innfort' || bsf.s === 'ikke-innfort')) t[bsf.s]++;
          else if (m.h.some((h) => h.f === 'bf' && ['full', 'forenklet', 'prisnotat'].includes(h.s))) t.bestilt++;
        }
        return t;
      });
      if (telling.some((t) => t.innfort + t['ikke-innfort'] + t.bestilt)) ut.push({
        id: `smp-nm-${valgt.join('_')}`, gruppe: 'klinisk', tittel: 'Metoder i Nye metoder', undertittel: 'Siste status per metode, fra protokollene 2023–2026', form: 'liggende', stablet: true, enhet: 'metoder',
        kilde: 'Kilde: Protokoller fra Bestillerforum og Beslutningsforum (nyemetoder.no), EMA. Bearbeidet av Wergeland Apenes.',
        kategorier: sel.map(kort), serier: typer.map(([id, navn, f]) => ({ navn, farge: f, data: telling.map((t) => t[id]) })),
      });
      const emaTyper = [['opinion', 'Anbefalt av CHMP', '#2F86B8'], ['godkjent', 'Godkjent i EU', '#2E9E6E'], ['avslag', 'Avslag', '#E5402A'], ['trukket', 'Trukket', '#DDA21A']] as const;
      const harEma = sel.some((s) => { const rx = rxAv(s.match); return (acc.ema || []).some((e) => rx && rx.test(e.innehaver || '')); });
      if (harEma) ut.push({
        id: `smp-ema-${valgt.join('_')}`, gruppe: 'klinisk', tittel: 'Saker hos EMA', undertittel: 'Siste to år', form: 'liggende', stablet: true, enhet: 'saker',
        kilde: 'Kilde: EMAs åpne legemiddeldata. Bearbeidet av Wergeland Apenes.',
        kategorier: sel.map(kort),
        serier: emaTyper.map(([id, navn, f]) => ({ navn, farge: f, data: sel.map((s) => { const rx = rxAv(s.match); return (acc.ema || []).filter((e) => e.type === id && rx && rx.test(e.innehaver || '')).length; }) })),
      });
    }
    if (sel.some((s) => s.studier?.length)) {
      ut.push({
        id: `smp-fase3-${valgt.join('_')}`, gruppe: 'klinisk', tittel: 'Pågående fase 3-studier', undertittel: 'Med og uten norske studiesentre', form: 'liggende', stablet: true, enhet: 'studier',
        kilde: 'Kilde: ClinicalTrials.gov. Bearbeidet av Wergeland Apenes.',
        kategorier: sel.map(kort),
        serier: [
          { navn: 'Med norske sentre', farge: '#E5402A', data: sel.map((s) => s.studier?.filter((x) => x.norge).length || 0) },
          { navn: 'Uten norske sentre', farge: '#2F86B8', data: sel.map((s) => s.studier?.filter((x) => !x.norge).length || 0) },
        ],
      });
    }
    if (nyheter.length) {
      const antall = sel.map((s) => { const rx = rxAv(s.match); return nyheter.filter((n) => rx && rx.test(`${n.t} ${n.i || ''}`)).length; });
      if (!antall.some(Boolean)) return ut;
      ut.push({
        id: `smp-omt-${valgt.join('_')}`, gruppe: 'synlighet', tittel: 'Medieomtale', undertittel: `Saker som nevner selskapet siden ${mndNavn(mndNokkel(nyheter[nyheter.length - 1].d))}`, form: 'liggende', enhet: 'saker',
        kilde: 'Kilde: Fag- og nyhetsmedier. Bearbeidet av Wergeland Apenes.',
        kategorier: sel.map(kort), serier: [{ navn: 'Saker', data: antall, fargerPerPunkt: sel.map((_, i) => farge(i)) }],
      });
      const mnd = maneder(mndNokkel(nyheter[nyheter.length - 1].d));
      ut.push({
        id: `smp-nyh-${valgt.join('_')}`, gruppe: 'synlighet', tittel: 'Utvikling i omtale', undertittel: 'Saker per måned som nevner selskapet', form: 'linje', enhet: 'saker',
        kilde: 'Kilde: Fag- og nyhetsmedier. Bearbeidet av Wergeland Apenes.',
        kategorier: mnd.map(mndNavn),
        serier: sel.map((s, i) => { const rx = rxAv(s.match); return { navn: kort(s), farge: farge(i), data: mnd.map((m) => nyheter.filter((n) => mndNokkel(n.d) === m && rx && rx.test(`${n.t} ${n.i || ''}`)).length) }; }),
      });
    }
    return ut;
  }, [sel, valgt, acc, nyheter]);

  const [sok, setSok] = useState('');
  const q = sok.trim().toLowerCase();
  const treff = q.length > 1 ? marked.selskaper.filter((s) => !valgt.includes(s.nokkel) && `${s.navn} ${s.offisieltNavn || ''} ${s.konsern || ''}`.toLowerCase().includes(q)).slice(0, 8) : [];
  const harStudier = sel.some((s) => s.studier?.length);
  const brukNok = (s: Selskap, felt: 'omsetning' | 'resultat') => {
    const r = s.regnskap?.find((x) => !troligTusen(s.regnskap || []).has(x.aar)); const n = r && nok(r[felt], r.valuta, r.aar);
    return n == null ? <span className="mangler">Mangler data</span> : <>{n.toLocaleString('nb-NO')} mill. <span className="dempet liten-tekst">({r!.aar}{r!.valuta !== 'NOK' ? `, fra ${r!.valuta}` : ''})</span></>;
  };
  return (
    <>
      <div className="marked-sok">
        <input className="sokefelt" type="search" disabled={valgt.length >= 6} placeholder={valgt.length >= 6 ? 'Seks selskaper er valgt' : 'Søk og legg til selskap'} aria-label="Søk og legg til selskap" value={sok} onChange={(e) => setSok(e.target.value)} />
        {treff.length > 0 && valgt.length < 6 && <ul className="marked-soktreff">{treff.map((s) => <li key={s.nokkel}><button onClick={() => { setValgt([...valgt, s.nokkel]); setSok(''); }}><Logo s={s} str={26} /> <span>{s.navn}</span><span className="dempet liten-tekst">{marked.sektorer.find((x) => x.id === s.sektor)?.navn}</span></button></li>)}</ul>}
        {q.length > 1 && !treff.length && <p className="dempet liten-tekst">Ingen treff i registeret.</p>}
      </div>
      <div className="lokale-filtre sml-valgt">
        {sel.map((s, i) => <button key={s.nokkel} className="chip på farget" style={{ ['--cf' as string]: farge(i) }} aria-label={`Fjern ${s.navn}`} onClick={() => setValgt(valgt.filter((x) => x !== s.nokkel))}>{kort(s)} ×</button>)}
        {sel.length > 1 && <button className="lenkeknapp" onClick={() => setValgt([])}>Fjern alle</button>}
      </div>
      {sel.length === 0 ? <p className="tomt">Søk og velg minst ett selskap.</p> : (
        <>
          <Seksjon tittel="Nøkkeltall">
            <div className="tabell-rull"><table className="pa-tabell">
              <thead><tr><th>Selskap</th><th>Omsetning</th><th>Årsresultat</th><th>Registrerte ansatte</th>{harStudier && <th>Fase 3-studier</th>}</tr></thead>
              <tbody>{sel.map((s, i) => (
                <tr key={s.nokkel}><td><i className="prikk" style={{ background: farge(i) }} /> {s.navn}</td><td>{brukNok(s, 'omsetning')}</td><td>{brukNok(s, 'resultat')}</td>
                  <td>{s.ansatte?.toLocaleString('nb-NO') ?? <span className="mangler">Mangler data</span>}</td>
                  {harStudier && <td>{s.studier?.length ?? '–'}</td>}</tr>
              ))}</tbody>
            </table></div>
          </Seksjon>
          {GRUPPER.map((g) => { const l = specs.filter((x) => x.gruppe === g.id); return l.length ? <Seksjon key={g.id} tittel={g.navn}><div className="rutenett-2">{l.map((sp) => <Graf key={sp.id} spec={sp} />)}</div></Seksjon> : null; })}
          <p className="dempet liten-tekst">Regnskapstall gjelder den registrerte virksomheten. Beløp i annen valuta er regnet om til kroner. Regnskapsår og datadekning kan variere, og manglende tall er utelatt fra grafene.</p>
        </>
      )}
    </>
  );
}
