'use client';
// Målinger om enkeltsaker, samlet manuelt fra åpne kilder (config/pa/saksmalinger.json). Felt kilden ikke oppgir, er null
// og vises som «ikke oppgitt». Hver måling har et ordrett sitat fra kilden, slik at tallet kan etterprøves.
import { useMemo, useState } from 'react';
import { Metode } from '../../../Metode';
import { Seksjon, Segment } from '../../../felles';
import data from '@/config/pa/saksmalinger.json';

type Tone = 'for' | 'mot' | 'noytral' | 'vetikke';
interface Svar { navn: string; pst: number | null; tone: Tone; tekst?: string }
interface Maling {
  id: string; tema: string; tittel: string; sporsmal: string; ordrett: boolean; institutt: string | null; oppdragsgiver: string;
  felt: string | null; publisert: string | null; sorter: string; antall: number | null; svar: Svar[]; sitat: string;
  kilde: { navn: string; url: string }; serie?: { svar: string; punkter: { naar: string; pst: number }[] }; merknad?: string; part?: boolean;
}
const MALINGER = (data.malinger as unknown as Maling[]).slice().sort((a, b) => b.sorter.localeCompare(a.sorter));
const TEMAER = [
  { id: 'energi', navn: 'Energi' }, { id: 'skatt', navn: 'Skatt' }, { id: 'helse', navn: 'Helse' }, { id: 'forsvar', navn: 'Forsvar' },
  { id: 'havbruk', navn: 'Havbruk' }, { id: 'pengebruk', navn: 'Offentlig pengebruk' }, { id: 'eu', navn: 'EU og EØS' },
];
const tall = (n: number) => n.toLocaleString('nb-NO');
const dato = (d: string) => new Date(`${d}T12:00:00`).toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' });

export function Saksmalinger() {
  const [tema, setTema] = useState('alle');
  const [q, setQ] = useState('');
  const [utenPart, setUtenPart] = useState(false);
  const treff = useMemo(() => {
    const ord = q.toLowerCase().split(/\s+/).filter(Boolean);
    return MALINGER.filter((m) => (tema === 'alle' || m.tema === tema) && (!utenPart || !m.part)
      && ord.every((o) => `${m.tittel} ${m.sporsmal} ${m.institutt || ''} ${m.oppdragsgiver} ${m.kilde.navn}`.toLowerCase().includes(o)));
  }, [tema, q, utenPart]);
  return (
    <>
      <Metode tittel="Metode og forbehold">
        <p>Tallene er hentet fra åpne pressemeldinger, rapporter og nyhetssaker. Oversikten er samlet manuelt, sist oppdatert {dato(data.oppdatert)}, og er ikke uttømmende.</p>
        <p>Målinger med ulik spørsmålstekst, metode eller svaralternativer kan ikke sammenlignes direkte. Spørsmål i anførselstegn er ordrett gjengitt. Ellers er spørsmålet beskrevet ut fra kildens omtale.</p>
        <p>Når svarene ikke summerer seg til 100 prosent, har kilden ikke oppgitt alle svarene, eller tallene er avrundet. Blått og rødt skiller svarene på hver side av saken. Grått er nøytrale svar og vet ikke.</p>
        <p>«Interesseorganisasjon» betyr at oppdragsgiveren selv arbeider for et standpunkt i saken.</p>
      </Metode>
      <div className="lokale-filtre">
        <Segment etikett="Tema" valg={[{ id: 'alle', navn: 'Alle' }, ...TEMAER]} verdi={tema} sett={setTema} />
        <input className="sokefelt" type="search" placeholder="Søk i sak, spørsmål, institutt eller oppdragsgiver" aria-label="Søk i målingene" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="liten-tekst"><input type="checkbox" checked={utenPart} onChange={(e) => setUtenPart(e.target.checked)} /> Skjul målinger fra interesseorganisasjoner</label>
      </div>
      <p className="dempet liten-tekst" aria-live="polite">{treff.length} {treff.length === 1 ? 'måling' : 'målinger'}</p>
      {TEMAER.map((t) => {
        const l = treff.filter((m) => m.tema === t.id);
        return l.length > 0 && (
          <Seksjon key={t.id} tittel={t.navn}>
            <div className="saksmalinger">{l.map((m) => <Kort key={m.id} m={m} />)}</div>
          </Seksjon>
        );
      })}
      {!treff.length && <p className="dempet">Ingen målinger passer med søket.</p>}
    </>
  );
}

function Kort({ m }: { m: Maling }) {
  const medTall = m.svar.filter((s) => s.pst !== null);
  return (
    <article className="saksmaling">
      <h3>{m.tittel}</h3>
      <p className="saksmaling-sporsmal">{m.ordrett ? `«${m.sporsmal}»` : m.sporsmal}</p>
      {medTall.length > 0 && (
        <div className="saksmaling-stolpe" aria-hidden="true">
          {medTall.map((s) => <i key={s.navn} className={`tone-${s.tone}`} style={{ width: `${s.pst}%` }} />)}
        </div>
      )}
      <ul className="saksmaling-svar">
        {m.svar.map((s) => <li key={s.navn}><i className={`prikk tone-${s.tone}`} />{s.navn} <strong>{s.pst !== null ? `${tall(s.pst)} %` : s.tekst}</strong></li>)}
      </ul>
      {m.serie && (
        <div className="saksmaling-serie">
          <p className="dempet liten-tekst">Utvikling, «{m.serie.svar}» (prosent)</p>
          <ol>{m.serie.punkter.map((p) => <li key={p.naar}><b>{tall(p.pst)}</b><i style={{ height: `${Math.round(p.pst * 0.4)}px` }} /><span>{m.serie!.punkter.length > 8 ? `’${p.naar.slice(-2)}` : p.naar}</span></li>)}</ol>
        </div>
      )}
      {m.merknad && <p className="liten-tekst">{m.merknad}</p>}
      <dl className="saksmaling-fakta">
        <div><dt>Institutt</dt><dd>{m.institutt || 'ikke oppgitt'}</dd></div>
        <div><dt>Oppdragsgiver</dt><dd>{m.oppdragsgiver}{m.part && <span className="saksmaling-part">Interesseorganisasjon</span>}</dd></div>
        <div><dt>Gjennomført</dt><dd>{m.felt || 'ikke oppgitt'}</dd></div>
        <div><dt>Publisert</dt><dd>{m.publisert ? dato(m.publisert) : 'ikke oppgitt'}</dd></div>
        <div><dt>Antall spurte</dt><dd>{m.antall ? tall(m.antall) : 'ikke oppgitt'}</dd></div>
        <div><dt>Kilde</dt><dd><a href={m.kilde.url} target="_blank" rel="noreferrer">{m.kilde.navn}</a></dd></div>
      </dl>
    </article>
  );
}
