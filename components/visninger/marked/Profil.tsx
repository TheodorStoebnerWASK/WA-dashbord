'use client';
import { useMemo, useState } from 'react';
import { Segment, Seksjon } from '../../felles';
import { Graf } from '../../Graf';
import { Logo } from '../Logo';
import { OmSelskapet } from '../../OmSelskapet';
import { useNyheter, NyhetRad } from '../Nyheter';
import { analyserSelskap, FASER } from '@/lib/selskapsanalyse';
import { BLA_STATUS_FORKLARING, rxAv } from '@/lib/kundesignal';
import { belop, erOrganisasjon, vurderRegnskap, type Regnskapsvurdering } from '@/lib/helse/marked';
import { milepaeler, produktfaser } from '@/lib/helse/faser';
import { medlemAv } from '@/lib/medlemskap';
import { veienTilNorge } from '@/lib/studier';
import { tilNok } from '@/lib/valuta';
import { datoKort } from '@/lib/analyse';
import type { AccessData, MarkedData, Regnskap, Selskap } from '@/lib/types';
import type { GrafSpec } from '@/lib/graf';
import { Belop, Endring, KILDE_MARKED, Mangler } from './felles';
import { Fasemetode, Fasetegn, Produktrad } from './Faser';

type Fane = 'oversikt' | 'regnskap' | 'pipeline' | 'tilgang' | 'nyheter';
const BRREG = 'Kilde: Brønnøysundregistrene (Regnskapsregisteret). Bearbeidet av Wergeland Apenes.';
const NM = (id: string) => `https://www.nyemetoder.no/metoder/${id.toLowerCase()}/`;
const by = (k?: string) => k && k.charAt(0) + k.slice(1).toLowerCase();

function Regnskapstabell({ l }: { l: Regnskap[] }) {
  const utenlandsk = l.some((r) => r.valuta !== 'NOK');
  return (
    <div className="tabell-rull"><table className="pa-tabell">
      <thead><tr><th>Regnskapsår</th><th>Omsetning</th><th>Driftsresultat</th><th>Årsresultat</th>{utenlandsk && <th>Omsetning i original valuta</th>}</tr></thead>
      <tbody>{l.map((r) => (
        <tr key={r.aar}><td>{r.aar}</td>{(['omsetning', 'driftsresultat', 'resultat'] as const).map((k) => <td key={k}><Belop n={tilNok(r[k], r.valuta, r.aar)} /></td>)}
          {utenlandsk && <td>{r.omsetning == null ? <Mangler /> : `${belop(r.omsetning)} ${r.valuta}`}</td>}</tr>
      ))}</tbody>
    </table></div>
  );
}

export function Selskapsprofil({ s, marked, acc, v, tilbake, apne }: { s: Selskap; marked: MarkedData; acc: AccessData | null; v: Map<string, Regnskapsvurdering>; tilbake: () => void; apne: (nokkel: string) => void }) {
  const [fane, setFane] = useState<Fane>('oversikt');
  const { liste: alleNyheter } = useNyheter();
  const r = v.get(s.nokkel) || vurderRegnskap(s);
  const sektor = marked.sektorer.find((x) => x.id === s.sektor)?.navn;
  const sosken = useMemo(() => (s.konsern ? marked.selskaper.filter((x) => x.konsern === s.konsern && x.nokkel !== s.nokkel) : []), [s, marked]);
  // Pipeline og tilgangssaker gjelder konsernet der koblingen er dokumentert i registeret. Regnskapet gjelder bare virksomheten.
  const enheter = useMemo(() => [s, ...sosken.filter((x) => x.sektor === 'legemidler' && s.sektor === 'legemidler')], [s, sosken]);
  const a = useMemo(() => {
    if (!acc) return null;
    const alle = enheter.map((x) => analyserSelskap(x, acc));
    const ider = new Set(enheter.map((x) => x.nokkel));
    const produkter = produktfaser(marked, acc).filter((p) => ider.has(p.selskap.nokkel));
    const unik = <T,>(l: T[], id: (x: T) => string) => [...new Map(l.map((x) => [id(x), x])).values()];
    return {
      egen: alle[0], produkter, milepaeler: milepaeler(produkter),
      metoder: unik(alle.flatMap((x) => x.metoder), (x) => x.id).sort((x, y) => y.dato.localeCompare(x.dato)),
      ema: unik(alle.flatMap((x) => x.ema), (x) => `${x.navn}${x.dato}${x.type}`).sort((x, y) => y.dato.localeCompare(x.dato)),
      hend: unik(alle.flatMap((x) => x.hend.filter((h) => h.type !== 'Media')), (x) => `${x.dato}${x.type}${x.navn}${x.tekst}`).sort((x, y) => y.dato.localeCompare(x.dato)),
      saksliste: unik(alle.flatMap((x) => x.saksliste), (x) => `${x.dato}${x.id}`),
      bla: unik(alle.flatMap((x) => x.bla.saker), (x) => `${x.preparat}${x.sykdom}${x.akseptert}`).sort((x, y) => Number(!!x.avsluttet) - Number(!!y.avsluttet) || (y.avsluttet || y.akseptert || '').localeCompare(x.avsluttet || x.akseptert || '')),
    };
  }, [enheter, marked, acc]);
  const nyheter = useMemo(() => { const rx = rxAv(s.match); return rx ? alleNyheter.filter((n) => rx.test(`${n.t} ${n.i || ''}`)) : []; }, [s, alleNyheter]);
  const studier = enheter.flatMap((x) => (x.studier || []).map((y) => ({ ...y, eier: x, veien: veienTilNorge(y) })))
    .sort((x, y) => Number(!!y.norge) - Number(!!x.norge) || Number(y.veien.status === 'planlagt') - Number(x.veien.status === 'planlagt') || (x.ferdig || '9').localeCompare(y.ferdig || '9'));
  const norske = studier.filter((x) => x.norge).length;
  const [antall, setAntall] = useState(30);
  const klinisk = s.sektor === 'legemidler' || studier.length > 0 || !!a?.metoder.length || !!a?.ema.length;
  const faner = ([['oversikt', 'Oversikt'], ['regnskap', 'Regnskap'], ...(klinisk ? [['pipeline', 'Pipeline'], ['tilgang', 'Legemiddeltilgang']] : []), ['nyheter', `Nyheter${nyheter.length ? ` (${nyheter.length})` : ''}`]] as [Fane, string][]).map(([id, navn]) => ({ id, navn }));
  const vurderes = a?.metoder.filter((x) => x.fase === 'vurdering') || [];
  const blaApen = a?.bla.filter((b) => !b.avsluttet) || [];
  const konsernnavn = enheter.map((x) => x.navn).join(' og ');
  const serie = [...(s.regnskap || [])].reverse();
  const okonomi: GrafSpec = {
    id: `profil-ok-${s.nokkel}`, tittel: 'Omsetning og årsresultat', undertittel: 'Millioner kroner', form: 'stolpe', enhet: 'mill. kr', kilde: BRREG, datatype: 'registerdata',
    kategorier: serie.map((x) => String(x.aar)),
    serier: [{ navn: 'Omsetning', farge: '#2F86B8', data: serie.map((x) => { const n = tilNok(x.omsetning, x.valuta, x.aar); return n == null ? null : Math.round(n / 1e5) / 10; }) }, { navn: 'Årsresultat', farge: '#DDA21A', data: serie.map((x) => { const n = tilNok(x.resultat, x.valuta, x.aar); return n == null ? null : Math.round(n / 1e5) / 10; }) }],
  };
  const ingen = (t: string) => <p className="dempet liten-tekst">{t}</p>;
  return (
    <div className="marked-profil">
      <button className="lenkeknapp" onClick={tilbake}>← {sektor || 'Selskaper'}</button>
      <header className="kunde-hode">
        <Logo s={s} str={80} />
        <div>
          <h2>{s.navn}</h2>
          <p>{[sektor, s.gruppe, by(s.kommune), ...medlemAv(s.nokkel).map((m) => `Medlem av ${m}`)].filter(Boolean).join(' · ')}</p>
          {sosken.length > 0 && <p className="liten-tekst">Samme konsern: {sosken.map((x, i) => <span key={x.nokkel}>{i > 0 && ', '}<button className="radlenke" onClick={() => apne(x.nokkel)}>{x.navn}</button></span>)}</p>}
          <p className="liten-tekst dempet">
            {s.orgnr ? <a href={`https://virksomhet.brreg.no/nb/oppslag/enheter/${s.orgnr}`} target="_blank" rel="noreferrer">Org.nr. {s.orgnr}</a> : 'Ingen norsk enhet i registeret'}
            {(s.hjemmeside || s.domene) && <> · <a href={(s.hjemmeside || s.domene)!.startsWith('http') ? s.hjemmeside : `https://${s.hjemmeside || s.domene}`} target="_blank" rel="noreferrer">Nettsted</a></>}
            {' · '}<a href={`#kunder/profil/${encodeURIComponent(s.nokkel)}`}>Åpne i Kunder og salg</a>
          </p>
        </div>
      </header>
      <dl className="profil-tall">
        <div><dt>{erOrganisasjon(s) ? 'Inntekter' : 'Omsetning'} {r.r?.aar || ''}</dt><dd><Belop n={r.omsetning} /></dd></div>
        <div><dt>Omsetningsvekst</dt><dd><Endring v={r} /></dd>{r.endringGrunn && <dd className="liten-tekst dempet">{r.endringGrunn}</dd>}</div>
        <div><dt>Registrerte ansatte</dt><dd>{s.ansatte != null ? s.ansatte.toLocaleString('nb-NO') : <Mangler />}</dd></div>
        {klinisk ? <div><dt>Fase 3-studier med norske sentre</dt><dd>{studier.length || s.sponsor ? norske : <Mangler />}</dd></div>
          : <div><dt>Årsresultat {r.r?.aar || ''}</dt><dd><Belop n={r.resultat} /></dd></div>}
      </dl>
      {r.r && r.r.aar < new Date().getFullYear() - 1 && <p className="merknad liten-tekst">Sist tilgjengelige regnskap gjelder {r.r.aar}.</p>}
      {klinisk && enheter.length > 1 && <p className="dempet liten-tekst">Pipeline og tilgangssaker gjelder {konsernnavn}. Regnskap, ansatte og «Om virksomheten» gjelder bare {s.navn}.</p>}
      <div className="lokale-filtre"><Segment etikett="Profil" verdi={fane} sett={setFane} valg={faner} /></div>

      {fane === 'oversikt' && <>
        {klinisk && (a ? <div className="rutenett-2">
          <section className="profil-boks">
            <h3>Aktuell utvikling</h3>
            <h4 className="eyebrow">Siste regulatoriske beslutninger</h4>
            {a.hend.length ? <ul className="kortliste">{a.hend.slice(0, 5).map((h, i) => <li key={i}><time>{datoKort(h.dato)}</time> {h.url ? <a href={h.url} target="_blank" rel="noreferrer">{h.navn}</a> : <b>{h.navn}</b>}: {h.tekst} ({h.type})</li>)}</ul> : ingen('Ingen siste tolv måneder.')}
            <h4 className="eyebrow">Norske tilgangssaker</h4>
            {a.saksliste.length + vurderes.length + blaApen.length ? <ul className="kortliste">
              {a.saksliste.map((x) => <li key={x.id + x.dato} className="uthevet"><time>{datoKort(x.dato)}</time> {x.url ? <a href={x.url} target="_blank" rel="noreferrer">{x.tittel}</a> : x.tittel}: på sakslisten til {x.forum}</li>)}
              {vurderes.slice(0, 5).map((x) => <li key={x.id}><a href={NM(x.id)} target="_blank" rel="noreferrer">{x.navn}</a>{x.bestilt ? `: metodevurdering bestilt ${datoKort(x.bestilt)}` : ': under behandling i Nye metoder'}</li>)}
              {blaApen.slice(0, 4).map((b, i) => <li key={i}><b>{b.preparat}</b>: blå resept, {(BLA_STATUS_FORKLARING[b.status || ''] || b.status || 'under behandling').replace(/^D(?=MP)/, 'D')}</li>)}
            </ul> : ingen('Ingen åpne saker funnet i Nye metoder eller på blå resept.')}
            {vurderes.length > 5 && <button className="lenkeknapp" onClick={() => setFane('tilgang')}>Se alle {vurderes.length} saker</button>}
            <h4 className="eyebrow">Kommende milepæler</h4>
            {a.milepaeler.length ? <ul className="kortliste">{a.milepaeler.slice(0, 5).map((m, i) => <li key={i}><time>{new Date(m.dato!).toLocaleDateString('nb-NO', { month: 'short', year: 'numeric' })}</time> {m.url ? <a href={m.url} target="_blank" rel="noreferrer">{m.produkt.virkestoff}</a> : m.produkt.virkestoff}: planlagt ferdigstillelse av primært endepunkt{m.norge ? ', norske sentre' : ''}<span className="dempet liten-tekst fase-ind">{m.indikasjon}</span></li>)}</ul> : ingen('Ingen planlagte datoer i ClinicalTrials.gov.')}
          </section>
          <section className="profil-boks">
            <h3>Pipeline</h3>
            <dl className="profil-tall to"><div><dt>Registrerte fase 3-studier</dt><dd>{studier.length || (s.sponsor ? 0 : <Mangler />)}</dd></div><div><dt>Med norske studiesentre</dt><dd>{studier.length || s.sponsor ? norske : <Mangler />}</dd></div></dl>
            {a.produkter.filter((p) => p.apenFase >= 3).length > 0 && <><h4 className="eyebrow">Nærmest en beslutning</h4><ul className="fase-liste smal">{a.produkter.filter((p) => p.apenFase >= 3).slice(0, 5).map((p) => <Produktrad key={p.id} p={p} />)}</ul></>}
            {a.produkter.length > 0 && <button className="lenkeknapp" onClick={() => setFane('pipeline')}>Se alle {a.produkter.length} virkestoffer</button>}
          </section>
        </div> : <p className="laster"><span className="spinner" /> Laster tilgangsdata …</p>)}
        <Seksjon tittel="Om virksomheten">{a ? <OmSelskapet s={s} r={a.egen} sektor={sektor} /> : <p>{s.formaal}</p>}</Seksjon>
        {nyheter.length > 0 && <Seksjon tittel="Siste omtale"><ul className="elementer">{nyheter.slice(0, 3).map((n) => <NyhetRad key={n.url} n={n} />)}</ul></Seksjon>}
      </>}

      {fane === 'regnskap' && (s.regnskap?.length ? <>
        <div className="rutenett-2">
          <Graf spec={okonomi} hoyde={320} />
          <div>
            <Regnskapstabell l={s.regnskap} />
            <dl className="profil-tall to"><div><dt>Driftsmargin {r.r?.aar}</dt><dd>{r.margin == null ? <Mangler /> : `${r.margin.toLocaleString('nb-NO', { maximumFractionDigits: 1 })} %`}</dd></div><div><dt>Regnskapsperiode</dt><dd className="liten-tekst">{r.r?.fra && r.r?.til ? `${datoKort(r.r.fra)} til ${datoKort(r.r.til)}` : r.r?.aar}</dd></div></dl>
          </div>
        </div>
        {r.forbehold.length > 0 && <ul className="merknad liten-tekst forbehold">{r.forbehold.map((f) => <li key={f}>{f}</li>)}</ul>}
        {!!s.konsernregnskap?.length && <Seksjon tittel="Konsernregnskap"><p className="liten-tekst">Omfatter også datterselskapene og skal ikke legges sammen med selskapsregnskapet.</p><Regnskapstabell l={s.konsernregnskap} /></Seksjon>}
      </> : <p className="tomt">{s.orgnr ? 'Mangler data. Virksomheten har ikke et åpent regnskap i Regnskapsregisteret. Det gjelder blant annet banker, forsikringsselskaper og en del utenlandske filialer.' : 'Ingen norsk enhet i registeret, og derfor ikke norske regnskapstall.'}</p>)}

      {fane === 'pipeline' && (a ? <>
        {a.produkter.length > 0 && <Seksjon tittel="Status per virkestoff"><Fasetegn /><ul className="fase-liste">{a.produkter.map((p) => <Produktrad key={p.id} p={p} />)}</ul><Fasemetode /></Seksjon>}
        <Seksjon tittel={`Fase 3-studier (${studier.length})`}>
          {studier.length ? <div className="tabell-rull"><table className="tabell bred"><thead><tr><th>Legemiddel</th><th>Sykdom</th><th>Status</th><th>Norske sentre</th></tr></thead>
            <tbody>{studier.slice(0, antall).map((x) => <tr key={x.eier.nokkel + x.id}><td><a href={`https://clinicaltrials.gov/study/${x.id}`} target="_blank" rel="noreferrer">{x.legemiddel[0] || x.id}</a>{enheter.length > 1 && <span className="dempet liten-tekst"> · {x.eier.navn}</span>}</td><td className="liten-tekst">{x.tilstand.join(', ')}</td><td className="liten-tekst">{x.veien.tekst}{x.veien.anslag && <span className="anslag">{x.veien.anslag}</span>}</td><td>{x.norge ? 'Ja' : '–'}</td></tr>)}</tbody></table></div>
            : ingen('Ingen pågående fase 3-studier med selskapet som hovedsponsor i ClinicalTrials.gov.')}
          {antall < studier.length && <button className="knapp knapp-lys vis-flere" onClick={() => setAntall(antall + 50)}>Vis flere ({studier.length - antall} igjen)</button>}
        </Seksjon>
      </> : null)}

      {fane === 'tilgang' && a && <>
        <Seksjon tittel={`Nye metoder (${a.metoder.length})`}>
          {a.metoder.length ? <div className="tabell-rull"><table className="tabell bred"><thead><tr><th>Legemiddel</th><th>Indikasjon</th><th>Status</th><th>Dato</th></tr></thead>
            <tbody>{a.metoder.map((x) => { const f = FASER.find((y) => y.id === x.fase)!; return <tr key={x.id}><td><a href={NM(x.id)} target="_blank" rel="noreferrer">{x.navn}</a><br /><span className="dempet liten-tekst">{x.id}</span></td><td className="liten-tekst">{x.indikasjon}</td><td><i className="prikk" style={{ background: f.farge }} /> {f.navn}</td><td>{datoKort(x.dato)}</td></tr>; })}</tbody></table></div>
            : ingen('Ingen metoder koblet til selskapet.')}
        </Seksjon>
        <div className="rutenett-2">
          <Seksjon tittel={`Blå resept (${a.bla.length})`}>{a.bla.length ? <ul className="kortliste">{a.bla.map((b, i) => <li key={i}><b>{b.preparat}</b>{b.sykdom ? `, ${b.sykdom.toLowerCase()}` : ''}: {BLA_STATUS_FORKLARING[b.status || ''] || b.status}{b.avsluttet ? `, ${datoKort(b.avsluttet)}` : ''}</li>)}</ul> : ingen('Ingen saker funnet hos DMP.')}</Seksjon>
          <Seksjon tittel={`EMA siste to år (${a.ema.length})`}>{a.ema.length ? <ul className="kortliste">{a.ema.map((e, i) => <li key={i}><time>{datoKort(e.dato)}</time> <a href={e.url} target="_blank" rel="noreferrer">{e.navn}</a>: {{ opinion: 'positiv CHMP-anbefaling', godkjent: 'markedsføringstillatelse', avslag: 'avslag', trukket: 'søknad trukket' }[e.type]}</li>)}</ul> : ingen('Ingen saker.')}</Seksjon>
        </div>
      </>}

      {fane === 'nyheter' && (nyheter.length ? <ul className="elementer">{nyheter.slice(0, 40).map((n) => <NyhetRad key={n.url} n={n} />)}</ul> : <p className="tomt">Ingen omtale funnet.</p>)}
      <p className="dempet liten-tekst">{KILDE_MARKED}</p>
    </div>
  );
}
