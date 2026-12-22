'use client';
import { useMemo, useState } from 'react';
import { Seksjon, Stat } from '../../felles';
import { Graf } from '../../Graf';
import { IkonFlis } from '../../Ikon';
import { Metode } from '../../Metode';
import { Logo } from '../Logo';
import { belop, sektorsummer, type Regnskapsvurdering } from '@/lib/helse/marked';
import type { MarkedData } from '@/lib/types';
import type { GrafSpec } from '@/lib/graf';
import { gaTilSelskap, KILDE_MARKED, Mangler, sektorstil } from './felles';

export function Markedsoversikt({ marked, v }: { marked: MarkedData; v: Map<string, Regnskapsvurdering> }) {
  const [sok, setSok] = useState('');
  const sum = useMemo(() => sektorsummer(marked, v).filter((x) => x.antall), [marked, v]);
  const storste = useMemo(() => new Map(sum.map((x) => [x.id, marked.selskaper.filter((s) => s.sektor === x.id && s.logo).sort((a, b) => (v.get(b.nokkel)?.omsetning ?? -1) - (v.get(a.nokkel)?.omsetning ?? -1)).slice(0, 5)])), [sum, marked, v]);
  const treff = sok.trim().length > 1 ? marked.selskaper.filter((s) => `${s.navn} ${s.offisieltNavn || ''}`.toLowerCase().includes(sok.trim().toLowerCase())).slice(0, 8) : [];
  const studier = new Set(marked.selskaper.flatMap((s) => (s.studier || []).map((x) => x.id))).size;
  const spec: GrafSpec = useMemo(() => {
    const l = sum.filter((x) => x.nok && x.id !== 'organisasjoner').sort((a, b) => b.omsetning - a.omsetning);
    return { id: 'marked-sektorer', tittel: 'Samlet omsetning per sektor', undertittel: 'Milliarder kroner, siste tilgjengelige regnskapsår', form: 'liggende', enhet: 'mrd. kr', desimaler: 1, kilde: 'Kilde: Brønnøysundregistrene (Regnskapsregisteret). Bearbeidet av Wergeland Apenes.', datatype: 'registerdata',
      kategorier: l.map((x) => x.navn), serier: [{ navn: 'Omsetning', data: l.map((x) => Math.round(x.omsetning / 1e8) / 10), fargerPerPunkt: l.map((x) => sektorstil(x.id).farge) }] };
  }, [sum]);
  return (
    <>
      <div className="stats kompakt">
        <Stat tall={marked.selskaper.length.toLocaleString('nb-NO')} etikett="virksomheter i registeret" stil={{ ikon: 'bygg', farge: '#22709E' }} />
        <Stat tall={sum.length} etikett="hovedsektorer" stil={{ ikon: 'liste', farge: '#5B4B8A' }} />
        <Stat tall={studier.toLocaleString('nb-NO')} etikett="pågående fase 3-studier" stil={{ ikon: 'pille', farge: '#1F7A52' }} />
      </div>
      <div className="marked-sok">
        <input className="sokefelt" type="search" placeholder="Søk i hele registeret" aria-label="Søk i hele registeret" value={sok} onChange={(e) => setSok(e.target.value)} />
        {treff.length > 0 && <ul className="marked-soktreff">{treff.map((s) => <li key={s.nokkel}><button onClick={() => gaTilSelskap(s.nokkel)}><Logo s={s} str={26} /> <span>{s.navn}</span><span className="dempet liten-tekst">{marked.sektorer.find((x) => x.id === s.sektor)?.navn}</span></button></li>)}</ul>}
        {sok.trim().length > 1 && !treff.length && <p className="dempet liten-tekst">Ingen treff i registeret.</p>}
      </div>
      <Seksjon tittel="Sektorer" stil={{ ikon: 'liste', farge: '#5B4B8A' }}>
        <ul className="sektorkort">{sum.map((x) => {
          const st = sektorstil(x.id);
          return (
            <li key={x.id} style={{ ['--sf' as string]: st.farge }}>
              <button onClick={() => { location.hash = `marked/selskaper/sektor:${x.id}`; }}>
                <span className="sektorkort-hode"><IkonFlis {...st} str={36} /><strong>{x.navn}</strong><b>{x.antall}</b></span>
                <span className="dempet liten-tekst">{x.grupper.slice(0, 4).map(([g]) => g).join(', ')}</span>
                <span className="sektorkort-logoer">{storste.get(x.id)!.map((s) => <Logo key={s.nokkel} s={s} str={30} />)}</span>
                <span className="sektorkort-tall">
                  <span><small>Omsetning</small>{x.nok ? belop(x.omsetning) : <Mangler />}{x.nok && x.medOmsetning < x.antall && <small>{x.medOmsetning} av {x.antall} virksomheter</small>}</span>
                  <span><small>Registrerte ansatte</small>{x.medAnsatte ? x.ansatte.toLocaleString('nb-NO') : <Mangler />}{x.medAnsatte > 0 && x.medAnsatte < x.antall && <small>{x.medAnsatte} av {x.antall} virksomheter</small>}</span>
                </span>
              </button>
            </li>
          );
        })}</ul>
      </Seksjon>
      <Graf spec={spec} hoyde={420} />
      <Metode>
        <p>Samlet omsetning er summen av siste tilgjengelige selskapsregnskap, regnet om til kroner. Tallet vises bare når minst halvparten av virksomhetene i sektoren har sammenlignbare regnskap. Organisasjoner er holdt utenfor sammenligningen mellom sektorene.</p>
        <p>Virksomheter med betydelig aktivitet utenfor helse er ikke med i summene. Det samme gjelder omsetningen til norske avdelinger som leverer regnskapet til hele det utenlandske selskapet.</p>
        <p>Selskaper i samme konsern står hver for seg. Salg mellom dem, og fra grossist til apotek, kan derfor telle flere ganger. Regnskapene viser den registrerte virksomhetens omsetning, ikke salget i det norske markedet.</p>
      </Metode>
      <p className="dempet liten-tekst">{KILDE_MARKED}</p>
    </>
  );
}
