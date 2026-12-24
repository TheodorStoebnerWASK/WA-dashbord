'use client';
// Kunder og salg på tvers av fagområdene. Endringer lagres i kunderegisteret til fagområdet virksomheten hører til.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { finnNavn, motestatus, MOTESTATUS, muligDobbelt, navn, slaSammen, type SamletMote, type Motestatus } from '@/lib/intern/moter';
import { Seksjon, Segment } from '../felles';
import { Metode } from '../Metode';
import { mittNavn } from '../plattform/meg';
import { Logo } from '../visninger/Logo';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import type { KundeKontakt, KundeStatus, PitchFase, Selskap } from '@/lib/types';
import type { KundeSak } from '@/lib/intern/politikk';
import { Markedsregister, MulighetListe, SakLinje } from './Salg';
import { Kundeteam } from './Team';
import { Relevante } from './Casebank';
import { Salgsoversikt } from './Salgsoversikt';
import { plussDager } from '@/lib/intern/kapasitet';
import { ALLE_OMRADER, finnVirksomhet, hoererTil, kundeansvarlige, PROSJEKT_FARGE, PROSJEKT_STATUS, sektorInfo, type InternMote, type InternSektor, type InternSvar, type Salgsmulighet, type Virksomhet } from '@/lib/intern/typer';
import { datoKort, Dekning, FlereFiltre, Kontakt, Felt, finnR, ga, Handling, kr, Merke, moterI, muligheterFor, nesteFor, oppgaveFor, type Salgslinje, Panel, Person, PersonValg, PIPELINE, SektorMerke, STATUS_FARGE, STATUS_NAVN, til, Tomt, useIntern, useMeg, lenkeI, hvem, dobleTilbud } from './felles';

export const VLogo = ({ v, str = 28 }: { v: { navn: string; logo?: string }; str?: number }) => <Logo s={v as unknown as Selskap} str={str} />;
export const FASER: PitchFase[] = [...PIPELINE, 'vent', 'ikke-na'];

const TITTEL: Record<string, string> = { salg: 'Salgsoversikt', moter: 'Møter', marked: 'Markedsregister' };
export function Kunder({ under, id }: { under: string; id: string }) {
  const { d } = useIntern();
  const [ny, setNy] = useState<'' | 'virksomhet' | 'mote'>('');
  const lukk = useCallback(() => setNy(''), []);
  if (under === 'profil') return <Profil id={id} />;
  if (!d.sektorer.length) return <Tomt>Logg inn på et av fagområdene for å se kundene der.</Tomt>;
  return (
    <>
      <div className="wi-hode"><h1>{TITTEL[under] || 'Kunder'}</h1>{under === 'moter' ? <button className="knapp" onClick={() => setNy('mote')}>Nytt møte</button> : under !== 'salg' && <button className="knapp" onClick={() => setNy('virksomhet')}>Legg til virksomhet</button>}</div>
      {under === 'salg' ? <Salgsoversikt start={id} /> : under === 'moter' ? <Moter start={id} /> : under === 'marked' ? <><p className="wi-tilbake"><a href={til('administrasjon')}>Administrasjon</a></p><Markedsregister start="" /></> : <Kundeliste start={id} />}
      {ny === 'virksomhet' && <NyVirksomhet lukk={lukk} />}
      {ny === 'mote' && <NyttMote lukk={lukk} />}
    </>
  );
}

/** Felles filtre i Kunder og salg: fagområde og ansvarlig. Visningene legger til status. Sektor ligger under Flere filtre. */
export function useFilter(start = '') {
  const { d } = useIntern();
  const omr = (y: string) => { const x = y.split('~')[0]; return (d.sektorer.includes(x as InternSektor) ? (x as InternSektor) : ''); };
  const [sektor, setSektor] = useState<InternSektor | ''>(omr(start));
  const [ansvarlig, setAnsvarlig] = useState('');
  const [bransje, setBransje] = useState('');
  useEffect(() => { setSektor(omr(start)); }, [start]); // eslint-disable-line react-hooks/exhaustive-deps
  const bransjer = useMemo(() => [...new Set(d.virksomheter.map((v) => v.bransje).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, 'nb')), [d.virksomheter]);
  const valg = [{ id: '' as const, navn: 'Alle' }, ...ALLE_OMRADER.filter((s) => d.sektorer.includes(s.id)).map((s) => ({ id: s.id, navn: s.kort }))];
  const iBransje = (v: Virksomhet) => !bransje || v.bransje === bransje;
  const passer = (v: Virksomhet) => iBransje(v) && (!sektor || v.deler.some((x) => x.sektor === sektor)) && (!ansvarlig || v.deler.some((x) => (!sektor || x.sektor === sektor) && finnR(d.radgivere, x.ansvarlig)?.id === ansvarlig));
  const passerLinje = (l: Salgslinje) => iBransje(l.v) && (!sektor || l.omrader.includes(sektor)) && (!ansvarlig || (l.m ? finnR(d.radgivere, l.ansvarlig)?.id === ansvarlig : l.v.ansvarlige.some((x) => finnR(d.radgivere, x)?.id === ansvarlig)));
  const omradeUi = <Segment<InternSektor | ''> etikett="Fagområde" verdi={sektor} sett={setSektor} valg={valg} />;
  return { sektor, ansvarlig, settAnsvarlig: setAnsvarlig, passer, passerOmrade: (v: Virksomhet) => !sektor || v.deler.some((x) => x.sektor === sektor), passerLinje, flere: bransje ? 1 : 0, omradeUi, ui: <>
    {omradeUi}
    <label className="wi-filter"><span>Ansvarlig</span><PersonValg verdi={ansvarlig} sett={setAnsvarlig} tom="Alle" /></label>
  </>, bransjeUi: bransjer.length > 1 && <label className="wi-filter"><span>Sektor</span><select value={bransje} onChange={(e) => setBransje(e.target.value)}><option value="">Alle</option>{bransjer.map((x) => <option key={x}>{x}</option>)}</select></label> };
}

const StatusValg = ({ verdi, sett, valg, navn = 'Status' }: { navn?: string; verdi: string; sett: (v: string) => void; valg: [string, string][] }) => <label className="wi-filter"><span>{navn}</span><select value={verdi} onChange={(e) => sett(e.target.value)}>{valg.map(([i, n]) => <option key={i} value={i}>{n}</option>)}</select></label>;
/** Alle virksomhetene det er registrert noe om. Er et fagområde valgt, gjelder statusen i det fagområdet. */
function Kundeliste({ start }: { start: string }) {
  const { d } = useIntern();
  const f = useFilter(start);
  const [status, setStatus] = useState('kunde');
  const [q, setQ] = useState('');
  const [antall, setAntall] = useState(50);
  useEffect(() => { const st = start.split('~').pop()!; setStatus(['prospekt', 'tidligere', 'alle'].includes(st) ? st : 'kunde'); }, [start]);
  const s = q.trim().toLowerCase();
  const harStatus = (x: { status?: string; fase?: string }) => status === 'alle' || x.status === status || (status === 'prospekt' && !x.status && !!x.fase);
  const liste = d.virksomheter.filter((v) => f.passer(v) && (f.sektor ? v.deler.some((x) => x.sektor === f.sektor && harStatus(x)) : harStatus(v)) && (!s || v.navn.toLowerCase().includes(s) || v.orgnr?.includes(s.replace(/\s/g, '')) || v.kontakt?.navn.toLowerCase().includes(s)));
  return (
    <>
      <div className="wi-filtre">{f.ui}<StatusValg navn="Kundestatus" verdi={status} sett={setStatus} valg={[['kunde', 'Aktive kunder'], ['prospekt', 'Prospekter'], ['tidligere', 'Tidligere kunder'], ['alle', 'Alle']]} /><input className="sokefelt" type="search" placeholder="Søk etter virksomhet eller kontaktperson" aria-label="Søk etter virksomhet eller kontaktperson" value={q} onChange={(e) => setQ(e.target.value)} /></div>
      {f.bransjeUi && <FlereFiltre aktive={f.flere}>{f.bransjeUi}</FlereFiltre>}
      <Dekning hva="Kundelisten" bareDelvis />
      <p className="dempet liten-tekst" role="status">{liste.length} {liste.length === 1 ? 'virksomhet' : 'virksomheter'}</p>
      {liste.length ? <div className="tabell-rull"><table className="pa-tabell klikkbar wi-tabell wi-register">
        <thead><tr><th>Virksomhet</th><th className="k-bred">Fagområde</th><th>Kundeansvarlig</th><th className="k-bred">Kontaktperson</th><th className="k-bred">Siste kontakt</th><th>Neste møte</th></tr></thead>
        <tbody>{liste.slice(0, antall).map((v) => (
          <tr key={v.id} className="klikkbar" onClick={() => ga('kunder', 'profil', v.id)}>
            <td className="bryt"><span className="wi-navn"><VLogo v={v} /><a href={til('kunder', 'profil', v.id)} onClick={(e) => e.stopPropagation()}>{v.navn}</a></span></td>
            <td className="k-bred"><Omrader v={v} /></td>
            <td>{kundeansvarlige(v).length ? <span className="wi-merker">{kundeansvarlige(v).map((a, _, l) => <Person key={a} t={a} navn={l.length === 1} />)}</span> : <span className="dempet">Ingen</span>}</td>
            <td className="k-bred">{v.kontakt && <Kontakt v={v} />}</td>
            <td className="k-bred">{datoKort(v.sistKontakt)}</td>
            <td>{datoKort(v.nesteMote)}</td>
          </tr>))}</tbody>
      </table></div> : <Tomt>Ingen virksomheter passer med filtrene.</Tomt>}
      {liste.length > antall && <button className="knapp knapp--sekundar vis-flere" onClick={() => setAntall(antall + 50)}>Vis flere</button>}
      <Metode tittel="Om registeret">
        <p>Listen viser registreringene i fagdashbordene og kundene utenfor fagområdene. De er slått sammen på organisasjonsnummer. Uten organisasjonsnummer brukes navnet, og bare når det er entydig. Har fagområdene ulik kundestatus, vises den som er kommet lengst.</p>
        <p>Siste kontakt er registrert kontakt eller siste gjennomførte møte. Markedsregisteret, med alle kjente virksomheter i fagområdene, ligger under <a href={til('administrasjon')}>Administrasjon</a>.</p>
      </Metode>
    </>
  );
}
const Omrader = ({ v }: { v: Virksomhet }) => <span className="wi-merker">{[...new Set(v.deler.map((x) => x.sektor))].map((s) => <SektorMerke key={s} s={s} />)}</span>;

/** Deltakere og møteansvarlig. Er ingen av dem ført, brukes den som booket. Avtalte møter uten møteregistrering vises for kundeansvarlig. */
const deltar = (d: InternSvar, { v, m }: { v: Virksomhet; m: { id?: string; deltakere?: string; moteansvarlig?: string; booketAv?: string } }, id: string) => {
  const med = [...navn(m.deltakere), ...navn(m.moteansvarlig)];
  return (med.length ? med : m.id ? navn(m.booketAv) : v.ansvarlige).some((x) => finnNavn((y) => finnR(d.radgivere, y), x)?.id === id);
};
type Motevalg = 'kommende' | 'avholdt' | 'ubekreftet' | 'avlyst' | 'utenbooker' | 'utendato' | 'utendeltakere';
type Moterad = ReturnType<typeof moterI>[number];
/** Møter der det mangler hvem fra WA som booket eller var med, eller når møtet ble booket. Samme regel brukes i merknaden på forsiden. */
export const manglerBooker = (d: InternSvar, { m }: Moterad) => !!m.id && !navn(m.booketAv).some((x) => finnNavn((y) => finnR(d.radgivere, y), x));
export const manglerDeltakere = (d: InternSvar, { m }: Moterad) => !!m.id && motestatus(m, d.idag) === 'gjennomfort' && !m.deltakere;
export const manglerBookingdato = (_: InternSvar, { m }: Moterad) => !!m.id && !m.booketDato;
const MANGLER: Partial<Record<Motevalg, (d: InternSvar, x: Moterad) => boolean>> = { utenbooker: manglerBooker, utendato: manglerBookingdato, utendeltakere: manglerDeltakere };
const MOTEVALG: { id: Motevalg; navn: string; status?: Motestatus; tom: string }[] = [
  { id: 'kommende', navn: 'Kommende', status: 'kommende', tom: 'Ingen kommende møter' }, { id: 'avholdt', navn: 'Gjennomførte', status: 'gjennomfort', tom: 'Ingen gjennomførte møter de siste tolv månedene' },
  { id: 'ubekreftet', navn: 'Ikke bekreftet', status: 'ubekreftet', tom: 'Ingen passerte møter venter på bekreftelse' }, { id: 'avlyst', navn: 'Avlyste', status: 'avlyst', tom: 'Ingen avlyste møter' },
  { id: 'utenbooker', navn: 'Ukjent booker', tom: 'Alle møtene har en registrert booker' }, { id: 'utendato', navn: 'Uten bookingdato', tom: 'Alle møtene har bookingdato' },
  { id: 'utendeltakere', navn: 'Uten deltakere', tom: 'Alle gjennomførte møter har registrerte deltakere' }];
function Moter({ start }: { start: string }) {
  const { d } = useIntern();
  const f = useFilter(start);
  const meg = finnR(d.radgivere, useMeg());
  const [mine, setMine] = useState(start === 'mine');
  const valgtNaar = (x: string): Motevalg => MOTEVALG.find((y) => y.id === x)?.id || 'kommende';
  const [naar, setNaar] = useState<Motevalg>(valgtNaar(start));
  useEffect(() => { setNaar(valgtNaar(start)); }, [start]);
  const [rediger, setRediger] = useState<{ v: Virksomhet; m: InternMote } | null>(null);
  const alle = moterI(d, plussDager(d.idag, -365), '9999-12-31').filter((x) => f.passerOmrade(x.v) && (!mine || (meg && deltar(d, x, meg.id))) && (!f.ansvarlig || deltar(d, x, f.ansvarlig))).map((x) => ({ ...x, status: motestatus(x.m, d.idag) }));
  const passer = (x: (typeof alle)[number], y: (typeof MOTEVALG)[number]) => (y.status ? x.status === y.status : MANGLER[y.id]!(d, x));
  const valg = MOTEVALG.find((x) => x.id === naar)!, liste = alle.filter((x) => passer(x, valg));
  if (naar !== 'kommende') liste.reverse();
  return (
    <>
      <div className="wi-filtre">
        <Segment etikett="Status" verdi={naar} sett={setNaar} valg={MOTEVALG.map((x) => ({ x, n: alle.filter((y) => passer(y, x)).length })).filter(({ x, n }) => x.status || n || naar === x.id).map(({ x, n }) => ({ id: x.id, navn: `${x.navn} (${n})` }))} />
        <Segment etikett="Møter" verdi={mine ? 'mine' : 'alle'} sett={(x) => setMine(x === 'mine')} valg={[{ id: 'alle', navn: 'Alle møter' }, { id: 'mine', navn: 'Mine møter' }]} />
        {f.omradeUi}{!mine && <label className="wi-filter"><span>Rådgiver</span><PersonValg verdi={f.ansvarlig} sett={f.settAnsvarlig} tom="Alle" /></label>}
      </div>
      <Dekning hva="Møtelisten" bareDelvis />
      <MuligDobbelt virksomheter={d.virksomheter.filter((v) => f.passerOmrade(v))} />
      {mine && !meg ? <Tomt>Velg navnet ditt i brukermenyen øverst til høyre for å se møtene dine.</Tomt> : liste.length ? <>
        <p className="dempet liten-tekst" role="status">{liste.length} {liste.length === 1 ? 'møte' : 'møter'}{naar !== 'kommende' && ' de siste tolv månedene'}</p>
        <div className="tabell-rull"><table className="pa-tabell klikkbar wi-tabell">
          <thead><tr><th>Dato</th><th>Virksomhet</th><th className="k-bred">Fagområde</th><th>Tema</th><th className="k-bred">Fra WA</th><th className="k-bred">Booket av</th><th className="k-bred">Fra virksomheten</th><th className="k-bred">Sted</th><th></th></tr></thead>
          <tbody>{liste.map(({ v, m, status }, i) => (
            <tr key={i} className="klikkbar" onClick={() => ga('kunder', 'profil', v.id)}>
              <td>{datoKort(m.dato)}{m.tid && <span className="dempet liten-tekst wi-linje">kl. {m.tid}</span>}</td>
              <td className="bryt"><span className="wi-navn"><VLogo v={v} /><a href={til('kunder', 'profil', v.id)} onClick={(e) => e.stopPropagation()}>{v.navn}</a></span></td>
              <td className="k-bred">{m.sektorer ? <span className="wi-merker">{m.sektorer.map((s) => <SektorMerke key={s} s={s} />)}</span> : <Omrader v={v} />}</td>
              <td className="bryt">{m.id || naar === 'kommende' ? m.tema : 'Avtalt møte som ikke er ført i møtelisten'}{(status === 'ubekreftet' || naar === 'utenbooker') && <Motemerke v={v} m={m} />}</td>
              <td className="k-bred bryt">{m.deltakere}{m.moteansvarlig && <span className="dempet liten-tekst wi-linje">Ansvarlig: {m.moteansvarlig}</span>}</td><td className="k-bred">{m.booketAv ? <Person t={m.booketAv} /> : m.id && <span className="dempet">Ukjent</span>}</td><td className="k-bred bryt">{m.eksterne}</td><td className="k-bred">{m.sted}</td>
              <td>{m.id && m.sektor && <button className="lenkeknapp" aria-label={`Rediger møtet med ${v.navn}`} onClick={(e) => { e.stopPropagation(); setRediger({ v, m: m as InternMote }); }}>Rediger</button>}</td>
            </tr>))}</tbody></table></div></> : <Tomt>{valg.tom}{mine ? ' med deg som deltaker.' : '.'}</Tomt>}
      {rediger && <MotePanel v={rediger.v} mote={rediger.m} lukk={() => setRediger(null)} />}
      <Metode><p>Mine møter er møter du er ansvarlig for eller deltar i. Er ingen av delene ført, brukes den som booket. Avtalte møter som ikke er ført i møtelisten, vises for den som er ansvarlig for virksomheten.</p><p>Et møte er gjennomført når en rådgiver har bekreftet det. Samme møte ført i flere fagområder vises én gang når klokkeslett og tema eller deltakere stemmer, eller når en rådgiver har bekreftet det. Ellers vises det som mulig dobbeltføring. Eldre møter ligger i virksomhetens historikk.</p></Metode>
    </>
  );
}
/** Velg virksomhet, og registrer møtet i det samme skjemaet som på profilen. */
export function NyttMote({ lukk }: { lukk: () => void }) {
  const { d } = useIntern();
  const [q, setQ] = useState('');
  const [valgt, setValgt] = useState('');
  const [ny, setNy] = useState(false);
  const v = valgt ? d.virksomheter.find((x) => hoererTil(x, valgt)) : undefined;
  if (v) return <MotePanel v={v} lukk={lukk} />;
  if (ny) return <NyVirksomhet lukk={lukk} sok={q} ferdig={setValgt} />;
  const s = q.trim().toLowerCase();
  const treff = s ? d.virksomheter.filter((x) => x.navn.toLowerCase().includes(s) || x.orgnr?.includes(s.replace(/\s/g, ''))).sort((a, b) => Number(!a.navn.toLowerCase().startsWith(s)) - Number(!b.navn.toLowerCase().startsWith(s))).slice(0, 8) : [];
  return (
    <Panel tittel="Nytt møte" lukk={lukk}>
      <Felt etikett="Virksomhet"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} /></Felt>
      {s && <ul className="reg-treff">
        {treff.map((x) => <li key={x.id}><button type="button" onClick={() => setValgt(x.id)}><span className="wi-navn"><VLogo v={x} str={24} />{x.navn}</span><Omrader v={x} /></button></li>)}
        <li><button type="button" onClick={() => setNy(true)}><span>Legg til «{q.trim()}» som ny virksomhet</span></button></li>
      </ul>}
    </Panel>
  );
}

// ---------- Ny virksomhet ----------
export type Treff = { orgnr?: string; navn: string; logo?: string; nokler: Partial<Record<InternSektor, string>> };
/** «ferdig» får id-en til virksomheten. Uten den åpnes profilen. */
export function NyVirksomhet({ lukk, start, sok = '', ferdig }: { lukk: () => void; start?: Treff; sok?: string; ferdig?: (id: string) => void }) {
  const { d, lagre } = useIntern();
  const meg = useMeg();
  const [q, setQ] = useState(sok);
  const [treff, setTreff] = useState<Treff[] | null>(null);
  const [valgt, setValgt] = useState<Treff | null>(start || null);
  const [sektorer, setSektorer] = useState<InternSektor[]>(() => { const n = start ? (Object.keys(start.nokler) as InternSektor[]) : []; const u = n.filter((s) => s !== 'pa'); return (u.length ? u : n).slice(0, 1); });
  const [felt, setFelt] = useState({ status: 'prospekt', fase: '', ansvarlig: '', nesteSteg: '', nesteDato: '' });
  useEffect(() => { const m = finnR(d.radgivere, meg); if (m) setFelt((f) => (f.ansvarlig ? f : { ...f, ansvarlig: m.navn })); }, [meg, d.radgivere]);
  useEffect(() => {
    if (q.trim().length < 2) { setTreff(null); return; }
    const t = setTimeout(() => fetch(`/api/intern?sok=${encodeURIComponent(q.trim())}`).then((r) => r.json()).then((x) => setTreff(x.treff || [])).catch(() => setTreff([])), 300);
    return () => clearTimeout(t);
  }, [q]);
  const velg = (t: Treff) => { setValgt(t); const n = (Object.keys(t.nokler) as InternSektor[]).filter((s) => s !== 'pa'); setSektorer(n.length ? n : t.nokler.pa && d.sektorer.includes('pa') ? [] : ['annet']); };
  const finnes = valgt && d.virksomheter.find((v) => (valgt.orgnr ? v.orgnr === valgt.orgnr : v.navn.toLowerCase() === valgt.navn.toLowerCase()));
  return (
    <Panel tittel="Legg til virksomhet" lukk={lukk}>
      {!valgt ? <>
        <Felt etikett="Navn eller org.nr."><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} /></Felt>
        {treff && <ul className="reg-treff">
          {treff.map((t) => <li key={(t.orgnr || '') + t.navn}><button type="button" onClick={() => velg(t)}><span className="wi-navn"><VLogo v={t} str={24} />{t.navn}</span><span className="wi-merker">{(Object.keys(t.nokler) as InternSektor[]).map((s) => <SektorMerke key={s} s={s} />)}</span></button></li>)}
          <li><button type="button" onClick={() => velg({ navn: q.trim(), nokler: {} })}><span>Opprett «{q.trim()}» uten org.nr.</span></button></li>
        </ul>}
      </> : finnes ? <p className="merknad">{valgt.navn} er allerede registrert. {ferdig ? <button className="lenkeknapp" onClick={() => ferdig(finnes.id)}>Velg virksomheten</button> : <a href={til('kunder', 'profil', finnes.id)} onClick={lukk}>Åpne profilen</a>}. <button className="lenkeknapp" onClick={() => setValgt(null)}>Velg en annen</button></p> : (
        <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); const r = await lagre({ type: 'nySelskap', orgnr: valgt.orgnr, navn: valgt.navn, sektorer, felt }); if (r.ok) { if (ferdig && r.id) { ferdig(r.id); return; } lukk(); if (r.id) ga('kunder', 'profil', r.id); } }}>
          <div className="reg-valgt"><span className="wi-navn"><VLogo v={valgt} str={24} /><b>{valgt.navn}</b> <span className="dempet liten-tekst">{valgt.orgnr}</span></span><button type="button" className="lenkeknapp" onClick={() => setValgt(null)}>Bytt</button></div>
          <OmradeValg valgt={sektorer} sett={setSektorer} />
          <SalgFelt kort felt={felt} sett={(x) => setFelt({ ...felt, ...x })} />
          <Handling tekst="Legg til" sperret={!sektorer.length} />
        </form>)}
    </Panel>
  );
}
type SF = { status: string; fase: string; ansvarlig: string; nesteSteg: string; nesteDato: string };
/** «kort» viser kundestatus og ansvarlig først. Resten ligger under «Flere opplysninger». */
function SalgFelt({ felt, sett, kort }: { felt: SF; sett: (x: Partial<SF>) => void; kort?: boolean }) {
  const status = <Felt etikett="Kundestatus"><select value={felt.status} onChange={(e) => sett({ status: e.target.value })}><option value="">Ikke satt</option>{Object.entries(STATUS_NAVN).map(([i, n]) => <option key={i} value={i}>{n}</option>)}</select></Felt>;
  const fase = <Felt etikett="Salgsfase"><select value={felt.fase} onChange={(e) => sett({ fase: e.target.value })}><option value="">Ikke satt</option>{[...FASER, ...(felt.fase === 'vunnet' ? ['vunnet' as PitchFase] : [])].map((x) => <option key={x} value={x}>{FASE_NAVN[x]}</option>)}</select></Felt>;
  const ansvarlig = <Felt etikett="Ansvarlig rådgiver"><PersonValg som="navn" verdi={felt.ansvarlig} sett={(v) => sett({ ansvarlig: v })} /></Felt>;
  const neste = <><Felt etikett="Følges opp"><input type="date" value={felt.nesteDato} onChange={(e) => sett({ nesteDato: e.target.value })} /></Felt>
    <Felt etikett="Neste steg" bred><input value={felt.nesteSteg} onChange={(e) => sett({ nesteSteg: e.target.value })} /></Felt></>;
  return kort ? <><div className="wi-skjema">{status}{ansvarlig}</div><details className="wi-flere wi-flere--skjema"><summary>Salgsfase og neste steg</summary><div className="wi-skjema">{fase}{neste}</div></details></> : <div className="wi-skjema">{status}{fase}{ansvarlig}{neste}</div>;
}

// ---------- Profil ----------

interface Detaljer { kontakter: (KundeKontakt & { sektor: InternSektor })[]; moter: InternMote[]; notater: { id: string; tekst: string; av: string; innlogget?: true; dato: string; sektor: InternSektor }[]; kommentarer: { sektor: InternSektor; tekst: string; av?: string; innlogget?: true; dato?: string }[] }
function Profil({ id }: { id: string }) {
  const { d } = useIntern();
  const [rediger, setRediger] = useState<'' | 'salg' | 'mote' | 'kontakt' | 'omrade' | 'tilbud' | 'neste'>('');
  const [valgt, setValgt] = useState<InternMote | (KundeKontakt & { sektor: InternSektor }) | null>(null);
  const [x, setX] = useState<Detaljer | null | undefined>(undefined);
  const v = finnVirksomhet(d.virksomheter, id);
  const vid = v?.id;
  useEffect(() => { setX(undefined); }, [vid]);
  // Hentes på nytt etter hver lagring (d endres), så historikken alltid er oppdatert
  useEffect(() => {
    if (!vid) return;
    let av = false;
    fetch(`/api/intern?profil=${encodeURIComponent(vid)}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((y) => { if (!av) setX(y); }).catch(() => { if (!av) setX(null); });
    return () => { av = true; };
  }, [vid, d]);
  if (!v) return /^\d{9}$/.test(id) ? <MarkedProfil orgnr={id} /> : <Tomt>Fant ikke virksomheten i fagområdene du er logget inn på. <a href={til('kunder')}>Til kundene</a></Tomt>;
  const prosjekter = d.prosjekter.filter((p) => hoererTil(v, p.kunde));
  const o = oppgaveFor(v, d.idag), neste = nesteFor(d, v), muligheter = muligheterFor(d, v);
  const doble = dobleTilbud(d).find((y) => y.v === v);
  // Salgsarbeidet for de fire fagområdene følges opp i fagdashbordene
  const ifag = v.deler.filter((y) => y.sektor !== 'annet'), utenfor = ifag.length < v.deler.length;
  // Opprinnelsen vises når fagområdene har registrert forskjellige opplysninger
  const ulike = ([['kundestatus', (y: Virksomhet['deler'][number]) => y.status && STATUS_NAVN[y.status]], ['ansvarlig', (y) => y.ansvarlig]] as [string, (y: Virksomhet['deler'][number]) => string | undefined][]).flatMap(([n, les]) => { const l = v.deler.filter(les); return new Set(l.map(les)).size > 1 ? [[n, l.map((y) => `${les(y)} i ${sektorInfo(y.sektor)!.navn}`).join(', ')]] : []; });
  const arendal = (d.arendalsuka?.tider || []).filter((t) => !['Ledig', 'Ikke til salgs'].includes(t.status) && hoererTil(v, t.virksomhet));
  const fakta = (navn: string, verdi: ReactNode, tom: string, endre?: () => void, handling = 'Endre') => <div><span className="eyebrow">{navn}</span>{verdi || <span className="dempet">{tom}</span>}{endre && <button className="lenkeknapp" aria-label={`${handling} ${navn.toLowerCase()}`} onClick={endre}>{handling}</button>}</div>;
  const moter = slaSammen(x?.moter || v.moter);
  const kommende = moter.filter((m) => motestatus(m, d.idag) === 'kommende').reverse(), tidligere = moter.filter((m) => motestatus(m, d.idag) !== 'kommende');
  const lukk = () => { setRediger(''); setValgt(null); };
  const venter = <p className="dempet"><span className="spinner" /> Henter …</p>;
  const feilet = <p className="dempet">Kunne ikke hente opplysningene. Last siden på nytt.</p>;
  return (
    <>
      <p className="wi-tilbake"><a href={til('kunder')}>Kunder</a></p>
      <div className="wi-hode"><div className="wi-profilhode"><VLogo v={v} str={56} /><div><h1>{v.navn}</h1><p className="wi-merker"><Kundestatus s={v.status} />{v.deler.map((y) => <SektorMerke key={y.sektor + y.nokkel} s={y.sektor} />)}{(v.bransje || v.orgnr) && <span className="dempet liten-tekst">{[v.bransje, v.orgnr && `Org.nr. ${v.orgnr}`].filter(Boolean).join(' · ')}</span>}</p></div></div>
        <div className="seksjon-handlinger">{utenfor && <button className="knapp" onClick={() => setRediger('salg')}>Oppdater salg</button>}{ifag.map((y) => <a key={y.sektor + y.nokkel} className="knapp" href={lenkeI(y.sektor, y.nokkel, v.orgnr)}>Følg opp i {sektorInfo(y.sektor)!.navn}</a>)}<button className="knapp knapp--sekundar" onClick={() => setRediger('mote')}>Nytt møte</button></div></div>
      {o && <p className="merknad">{o.tekst}</p>}
      {doble && <p className="merknad">Tilbudet står både på virksomheten og på {doble.m.map((y) => `«${y.navn}»`).join(' og ')}. Salgsmuligheten er styrende. <button className="lenkeknapp" onClick={() => setRediger('tilbud')}>Avklar tilbudet</button></p>}
      {ulike.length > 0 && <p className="dempet liten-tekst">Fagområdene har ulik {ulike.map(([n]) => n).join(' og ')}: {ulike.map(([, l]) => l).join('. ')}.</p>}
      <div className="stats kompakt wi-fakta">
        {fakta('Kundeansvarlig', kundeansvarlige(v).length > 0 && <span className="wi-merker">{kundeansvarlige(v).map((a) => <Person key={a} t={a} lenke />)}</span>, 'Ingen', () => setRediger('salg'))}
        {fakta('Kontaktperson', v.kontakt && <Kontakt v={v} />, 'Ingen registrert', () => setRediger('kontakt'), 'Legg til')}
        {fakta('Siste kontakt', datoKort(v.sistKontakt), 'Ingen registrert')}
        {fakta('Neste møte', datoKort(v.nesteMote), 'Ikke avtalt')}
      </div>
      <p className="wi-fakta-rad"><span>Neste steg <b>{neste ? [neste.steg || 'Følges opp', datoKort(neste.dato)].filter(Boolean).join(', ') : 'Ikke satt'}</b> <button className="lenkeknapp" aria-label="Endre neste steg" onClick={() => setRediger('neste')}>Endre</button></span>{(v.tilbudsverdi != null || v.tilbudsfrist || v.deler.some((y) => y.fase === 'tilbud')) && <span>Tilbud <b>{v.tilbudsverdi != null ? kr(v.tilbudsverdi) : 'Uten verdi'}</b>{v.tilbudsfrist && `, frist ${datoKort(v.tilbudsfrist)}`} <button className="lenkeknapp" aria-label="Rediger tilbud" onClick={() => setRediger('tilbud')}>Rediger</button></span>}</p>
      <Seksjon tittel="Status i fagområdene" stil={{ ikon: 'vekst', farge: '#1F7A52' }} hoyre={<span className="seksjon-handlinger">{!utenfor && <button className="lenkeknapp" onClick={() => setRediger('salg')}>Oppdater salg</button>}<button className="lenkeknapp" onClick={() => setRediger('omrade')}>Endre fagområde</button></span>}>
        <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Fagområde</th><th>Kundestatus</th><th>Salgsfase</th><th className="k-bred">Ansvarlig</th><th className="k-bred">Neste steg</th><th className="k-bred">Følges opp</th><th></th></tr></thead><tbody>
          {v.deler.map((y) => <tr key={y.sektor + y.nokkel}><td>{sektorInfo(y.sektor)!.navn}</td><td><Kundestatus s={y.status} /></td><td className="bryt">{y.fase && y.fase !== 'vunnet' ? <Merke tekst={FASE_NAVN[y.fase]} farge={FASE_FARGE[y.fase]} /> : <span className="dempet">Ikke satt</span>}{y.motestatus && !y.motestatus.avholdt && <span className="dempet liten-tekst wi-linje">Møtedatoen {datoKort(y.motestatus.dato)} er passert</span>}</td><td className="k-bred"><Person t={y.ansvarlig} /></td><td className="k-bred bryt">{y.nesteSteg}</td><td className="k-bred">{datoKort(y.nesteDato)}</td><td>{y.sektor !== 'annet' && <a href={lenkeI(y.sektor, y.nokkel, v.orgnr)}>Åpne i fagdashbordet</a>}</td></tr>)}
        </tbody></table></div>
      </Seksjon>
      <div className={muligheter.length ? 'rutenett-2' : undefined}>
        {muligheter.length > 0 && <MulighetListe v={v} />}
        <Seksjon tittel="Oppdrag" stil={{ ikon: 'liste', farge: '#2F6F99' }} hoyre={<a href={til('prosjekter', 'oppdrag', `ny:${v.id}`)}>Nytt oppdrag</a>}>
          {prosjekter.length ? <ul className="wi-liste">{prosjekter.map((p) => <li key={p.id}><a href={til('prosjekter', 'oppdrag', p.id)}><b>{p.navn}</b></a> <Merke tekst={PROSJEKT_STATUS[p.status]} farge={PROSJEKT_FARGE[p.status]} /><span className="dempet liten-tekst">{[finnR(d.radgivere, p.ansvarlig)?.navn, p.slutt && `Til ${datoKort(p.slutt)}`].filter(Boolean).join(' · ')}</span></li>)}</ul> : <Tomt>Ingen oppdrag registrert.</Tomt>}
        </Seksjon>
      </div>
      <Kundeteam v={v} />
      <Relevante kunde={v} tjenester={[...v.tjenester, ...v.aktuelle]} maks={3} bareKunde={v.status === 'kunde'} />
      {arendal.length > 0 && <Seksjon tittel="Arendalsuka 2027" stil={{ ikon: 'kalender', farge: '#2F6F99' }} hoyre={<a href={til('arendalsuka', 'program')}>Programmet</a>}><ul className="wi-liste">{arendal.map((t) => <li key={t.id}><b>Kl. {t.start.replace(':', '.')}–{t.slutt.replace(':', '.')}</b> {t.status}<span className="dempet liten-tekst">{[t.pakke, t.pris != null ? kr(t.pris) : 'Pris ikke avklart'].filter(Boolean).join(' · ')}</span></li>)}</ul></Seksjon>}
      <div className="rutenett-2">
        <Seksjon tittel="Møter" stil={{ ikon: 'kalender', farge: '#A35714' }} hoyre={<button className="lenkeknapp" onClick={() => setRediger('mote')}>Nytt møte</button>}>
          <MuligDobbelt virksomheter={[{ ...v, moter: x?.moter || v.moter }]} />
          {moter.length ? <ul className="wi-liste">{[...kommende, ...tidligere].slice(0, 12).map((m) => <li key={m.sektor + m.id}><b>{datoKort(m.dato)}{m.tid ? ` kl. ${m.tid}` : ''}</b> {m.tema} <button className="lenkeknapp" onClick={() => { setValgt(m); setRediger('mote'); }}>Rediger</button>{motestatus(m, d.idag) !== 'kommende' && <Motemerke v={v} m={m} />}<span className="dempet liten-tekst">{[m.moteansvarlig && `Møteansvarlig: ${m.moteansvarlig}`, m.deltakere && `Fra WA: ${m.deltakere}`, `Booket av: ${m.booketAv || 'ukjent'}`, m.eksterne && `Fra virksomheten: ${m.eksterne}`, m.nesteSteg && `Neste steg: ${m.nesteSteg}`, m.sektorer.length > 1 && `Ført i ${m.sektorer.map((s) => sektorInfo(s)!.navn).join(' og ')}`].filter(Boolean).join(' · ')}</span></li>)}</ul> : <Tomt>Ingen møter registrert.</Tomt>}
        </Seksjon>
        <Seksjon tittel="Kontaktpersoner" stil={{ ikon: 'person', farge: '#22709E' }} hoyre={<button className="lenkeknapp" onClick={() => setRediger('kontakt')}>Legg til</button>}>
          {x === undefined ? venter : !x ? feilet : x.kontakter.length ? <ul className="wi-liste">{x.kontakter.map((k) => <li key={k.sektor + k.id}><b>{k.navn}</b> {k.rolle} <button className="lenkeknapp" onClick={() => { setValgt(k); setRediger('kontakt'); }}>Rediger</button><span className="dempet liten-tekst">{k.epost && <a href={`mailto:${k.epost}`}>{k.epost}</a>}{k.epost && k.mobil && ' · '}{k.mobil && <a href={`tel:${k.mobil.replace(/\s/g, '')}`}>{k.mobil}</a>}</span></li>)}</ul> : <Tomt>Ingen kontaktpersoner registrert.</Tomt>}
        </Seksjon>
      </div>
      <Seksjon tittel="Notater og historikk" stil={{ ikon: 'dokument', farge: '#5E5B55' }}>
        <NyttNotat v={v} />
        {x === undefined ? venter : !x ? feilet : <Historikk v={v} x={x} />}
      </Seksjon>
      <Signaler orgnr={v.orgnr} deler={v.deler} />
      {v.tjenester.length + v.aktuelle.length > 0 && <details className="wi-flere"><summary>Tidligere registrerte tjenester</summary><TjenesteListe v={v} /></details>}
      {rediger === 'salg' && <SalgPanel v={v} lukk={lukk} />}
      {rediger === 'mote' && <MotePanel v={v} mote={valgt as InternMote | null} lukk={lukk} />}
      {rediger === 'kontakt' && <KontaktPanel v={v} kontakt={valgt as (KundeKontakt & { sektor: InternSektor }) | null} lukk={lukk} />}
      {rediger === 'neste' && <NesteStegPanel v={v} m={neste?.m} lukk={lukk} />}
      {rediger === 'tilbud' && <TilbudPanel v={v} lukk={lukk} />}
      {rediger === 'omrade' && <OmradePanel v={v} lukk={lukk} />}
    </>
  );
}

const Kundestatus = ({ s }: { s?: KundeStatus }) => (s ? <Merke tekst={STATUS_NAVN[s]} farge={STATUS_FARGE[s]} /> : <span className="dempet">Ingen kundestatus</span>);
function NyttNotat({ v }: { v: Virksomhet }) {
  const { lagre, lagrer } = useIntern();
  const [t, setT] = useState('');
  const [s, setS] = useState<string>(v.deler[0].sektor);
  return (
    <form className="wi-notat" onSubmit={async (e) => { e.preventDefault(); if (t.trim() && (await lagre({ type: 'kunde', id: v.id, sektorer: [s], notat: t })).ok) setT(''); }}>
      <textarea rows={2} aria-label="Nytt notat" placeholder="Nytt notat" value={t} onChange={(e) => setT(e.target.value)} />
      <div>{v.deler.length > 1 && <label className="wi-filter"><span>Synlig i</span><select value={s} onChange={(e) => setS(e.target.value)}>{v.deler.map((x) => <option key={x.sektor + x.nokkel} value={x.sektor}>{sektorInfo(x.sektor)!.navn}</option>)}</select></label>}<button className="knapp knapp--sekundar" disabled={lagrer || !t.trim()}>Lagre notat</button></div>
    </form>
  );
}
function Historikk({ v, x }: { v: Virksomhet; x: Detaljer }) {
  const { d } = useIntern();
  const [alle, setAlle] = useState(false);
  const rader = [
    ...x.notater.map((n) => ({ dato: n.dato, art: 'Notat', tekst: n.tekst, av: hvem(n.av, n.innlogget), s: [n.sektor] })),
    ...x.kommentarer.map((k) => ({ dato: k.dato || '', art: 'Kommentar', tekst: k.tekst, av: hvem(k.av, k.innlogget), s: [k.sektor] })),
    ...slaSammen(x.moter).filter((m) => motestatus(m, d.idag) !== 'kommende').map((m) => ({ dato: m.dato, art: m.gjennomfort === false ? 'Avlyst møte' : m.gjennomfort ? 'Møte' : 'Møte, ikke bekreftet', tekst: [m.tema, m.nesteSteg && `Neste steg: ${m.nesteSteg}`].filter(Boolean).join('. '), av: [m.booketAv && `Booket av ${m.booketAv}`, m.utfall && `ført av ${hvem(m.utfall.av, m.utfall.innlogget)} ${datoKort(m.utfall.dato)}`].filter(Boolean).join(', '), s: m.sektorer })),
    ...muligheterFor(d, v).flatMap((m) => m.historikk.map((h) => ({ dato: h.dato, art: 'Salgsmulighet', tekst: `${m.navn}: ${h.hva}`, av: hvem(h.av, h.innlogget), s: [m.sektor] }))),
  ].sort((a, b) => b.dato.localeCompare(a.dato));
  if (!rader.length) return <Tomt>Ingen historikk registrert.</Tomt>;
  return <><ul className="wi-liste">{(alle ? rader : rader.slice(0, 8)).map((r, i) => <li key={i}><b>{datoKort(r.dato) || 'Uten dato'}</b> <span className="wi-fritekst">{r.tekst}</span><span className="dempet liten-tekst">{[r.art, r.av, r.s.map((s) => sektorInfo(s)?.navn).join(' og ')].filter(Boolean).join(' · ')}</span></li>)}</ul>{rader.length > 8 && <button className="lenkeknapp" onClick={() => setAlle(!alle)}>{alle ? 'Vis færre' : `Vis alle ${rader.length}`}</button>}<Metode tittel="Om historikken"><p>«Innlogget» betyr at navnet kommer fra personlig innlogging. Andre navn er valgt i nettleseren og viser ikke sikkert hvem som gjorde endringen.</p></Metode></>;
}

/** Virksomhet som står i markedsregisteret, men som ingen arbeider med ennå. */
function MarkedProfil({ orgnr }: { orgnr: string }) {
  const [r, setR] = useState<{ orgnr: string; navn: string; logo?: string; bransje?: string; nokler: Treff['nokler'] } | null | undefined>(undefined);
  const [ny, setNy] = useState(false);
  useEffect(() => { let av = false; setR(undefined); fetch(`/api/intern/register?orgnr=${orgnr}`).then((x) => (x.ok ? x.json() : null)).then((x) => { if (!av) setR(x?.virksomhet || null); }).catch(() => { if (!av) setR(null); }); return () => { av = true; }; }, [orgnr]);
  if (r === undefined) return <p className="dempet"><span className="spinner" /> Henter …</p>;
  if (!r) return <Tomt>Fant ikke virksomheten i fagområdene du er logget inn på. <a href={til('kunder')}>Til kundene</a></Tomt>;
  const deler = (Object.entries(r.nokler) as [InternSektor, string][]).map(([sektor, nokkel]) => ({ sektor, nokkel }));
  return (
    <>
      <p className="wi-tilbake"><a href={til('kunder', 'marked')}>Markedsregisteret</a></p>
      <div className="wi-hode"><div className="wi-profilhode"><VLogo v={r} str={56} /><div><h1>{r.navn}</h1><p className="wi-merker"><Merke tekst="Ikke i salgsarbeidet" farge="#6F6B62" />{deler.map((x) => <SektorMerke key={x.sektor} s={x.sektor} />)}<span className="dempet liten-tekst">{[r.bransje, `Org.nr. ${r.orgnr}`].filter(Boolean).join(' · ')}</span></p></div></div>
        <button className="knapp" onClick={() => setNy(true)}>Legg til i Kunder og salg</button></div>
      <Signaler orgnr={r.orgnr} deler={deler} />
      <Seksjon tittel="Marked og analyse" stil={{ ikon: 'graf', farge: '#22709E' }}><ul className="wi-liste">{deler.map((x) => <li key={x.sektor}><a href={lenkeI(x.sektor, x.nokkel, r.orgnr)}>Profilen i {sektorInfo(x.sektor)!.navn}</a></li>)}</ul></Seksjon>
      {ny && <NyVirksomhet start={r} lukk={() => setNy(false)} />}
    </>
  );
}

function SalgPanel({ v, lukk }: { v: Virksomhet; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const meg = finnR(d.radgivere, useMeg())?.id;
  const [gjelder, setGjelder] = useState<string>((v.deler.find((x) => meg && finnR(d.radgivere, x.ansvarlig)?.id === meg) || v.deler[0]).sektor);
  const fra = (g: string): SF => { const l = v.deler.filter((x) => g === 'alle' || x.sektor === g); const lik = (n: 'status' | 'fase' | 'ansvarlig' | 'nesteSteg' | 'nesteDato') => (l.every((x) => x[n] === l[0][n]) ? l[0][n] || '' : ''); return { status: lik('status'), fase: lik('fase'), ansvarlig: lik('ansvarlig'), nesteSteg: lik('nesteSteg'), nesteDato: lik('nesteDato') }; };
  const [start, setStart] = useState(() => fra(gjelder));
  const [felt, setFelt] = useState(start);
  const bytt = (g: string) => { const n = fra(g); setGjelder(g); setStart(n); setFelt(n); };
  const endret = Object.fromEntries((Object.keys(felt) as (keyof SF)[]).filter((n) => felt[n] !== start[n]).map((n) => [n, felt[n]]));
  const ulikt = gjelder === 'alle' && v.deler.some((x) => x.status !== v.deler[0].status || x.fase !== v.deler[0].fase || x.ansvarlig !== v.deler[0].ansvarlig);
  return (
    <Panel tittel={`Oppdater ${v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'kunde', id: v.id, sektorer: gjelder === 'alle' ? v.deler.map((x) => x.sektor) : [gjelder], felt: endret })).ok) lukk(); }}>
        {v.deler.length > 1 && <div><Segment etikett="Gjelder" verdi={gjelder} sett={bytt} valg={[...[...new Set(v.deler.map((x) => x.sektor))].map((x) => ({ id: x as string, navn: sektorInfo(x)!.kort })), { id: 'alle', navn: 'Alle områdene' }]} />{gjelder === 'alle' && <p className="merknad">Feltene du endrer, erstatter det som står i {v.deler.map((x) => sektorInfo(x.sektor)!.navn).join(' og ')}.{ulikt && ' Tomme felt har ulike verdier i fagområdene.'}</p>}</div>}
        <SalgFelt felt={felt} sett={(x) => setFelt({ ...felt, ...x })} />
        <Handling sperret={!Object.keys(endret).length} />
      </form>
    </Panel>
  );
}
/** Neste steg og dato, uten resten av salgsskjemaet. Lagres på salgsmuligheten når den er valgt, ellers der virksomhetens neste steg står. */
export function NesteStegPanel({ v, m, lukk }: { v: Virksomhet; m?: Salgsmulighet; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const meg = finnR(d.radgivere, useMeg())?.id;
  const [del] = useState(() => v.deler.filter((x) => x.nesteSteg || x.nesteDato).sort((a, b) => (a.nesteDato || '9').localeCompare(b.nesteDato || '9'))[0] || v.deler.find((x) => meg && finnR(d.radgivere, x.ansvarlig)?.id === meg) || v.deler[0]);
  const fra = m || del;
  const [f, setF] = useState({ nesteSteg: fra.nesteSteg || '', nesteDato: fra.nesteDato || '' });
  const uendret = f.nesteSteg === (fra.nesteSteg || '') && f.nesteDato === (fra.nesteDato || '');
  return (
    <Panel tittel={`Neste steg for ${m ? m.navn : v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); const r = m ? await lagre({ type: 'mulighet', mulighet: { id: m.id, virksomhet: v.id, ...f } }) : await lagre({ type: 'kunde', id: v.id, sektorer: [del.sektor], nokkel: del.nokkel, felt: f }); if (r.ok) lukk(); }}>
        <p><a href={til('kunder', 'profil', v.id)} onClick={lukk}>{v.navn}</a>{(v.deler.length > 1 || m) && <span className="dempet"> · {sektorInfo(m?.sektor || del.sektor)!.navn}</span>}</p>
        <Felt etikett="Neste steg" bred><input autoFocus value={f.nesteSteg} onChange={(e) => setF({ ...f, nesteSteg: e.target.value })} /></Felt>
        <Felt etikett="Følges opp"><input type="date" value={f.nesteDato} onChange={(e) => setF({ ...f, nesteDato: e.target.value })} /></Felt>
        <Handling sperret={uendret} />
      </form>
    </Panel>
  );
}
const HvorLagres = ({ v, verdi, sett }: { v: Virksomhet; verdi: string; sett: (s: string) => void }) => (v.deler.length > 1 ? <Felt etikett="Registreres i"><select value={verdi} onChange={(e) => sett(e.target.value)}>{v.deler.map((x) => <option key={x.sektor} value={x.sektor}>{sektorInfo(x.sektor)!.navn}</option>)}</select></Felt> : null);

/** Status på et passert eller avlyst møte. Er møtet ikke bekreftet, føres utfallet her, sammen med neste steg. */
export function Motemerke({ v, m }: { v: Virksomhet; m: Partial<InternMote> & { dato: string } }) {
  const { d, lagre, lagrer } = useIntern();
  const [panel, setPanel] = useState<'' | 'bekreft' | 'registrer'>(''), status = motestatus(m, d.idag);
  const lukk = () => setPanel('');
  return <span className="wi-motestatus liten-tekst" onClick={(e) => e.stopPropagation()}><span className={`s-${status}`}>{MOTESTATUS[status]}</span>{status === 'ubekreftet' && (m.id ? <>
    <button className="lenkeknapp" aria-label={`Bekreft at møtet med ${v.navn} ble gjennomført`} onClick={() => setPanel('bekreft')}>Gjennomført</button>
    <button className="lenkeknapp" disabled={lagrer} aria-label={`Merk møtet med ${v.navn} som avlyst`} onClick={() => lagre({ type: 'kunde', id: v.id, fra: m.sektor, nokkel: m.nokkel, mote: { ...motefelt(m), gjennomfort: false } })}>Avlyst</button></>
    : <button className="lenkeknapp" aria-label={`Registrer møtet med ${v.navn}`} onClick={() => setPanel('registrer')}>Registrer møtet</button>)}
    {panel === 'bekreft' && <BekreftPanel v={v} m={m as InternMote} lukk={lukk} />}{panel === 'registrer' && <MotePanel v={v} dato={m.dato} lukk={lukk} />}</span>;
}
/** Feltene som lagres på møtet. Uten «booketAv» beholdes det som står. */
const motefelt = ({ id, dato, tid, tema, sted, deltakere, eksterne, ansvarlig, moteansvarlig, nesteSteg }: Partial<InternMote>) => ({ id, dato, tid, tema, sted, deltakere, eksterne, ansvarlig, moteansvarlig, nesteSteg });
const DeltakerValg = ({ med, sett }: { med: string[]; sett: (l: string[]) => void }) => { const { d } = useIntern(); return <fieldset className="wi-valg"><legend>Deltakere fra WA</legend>{d.radgivere.map((r) => <label key={r.id} className="bryter"><input type="checkbox" checked={med.includes(r.navn)} onChange={(e) => sett(e.target.checked ? [...med, r.navn] : med.filter((x) => x !== r.navn))} /> {r.navn}</label>)}</fieldset>; };
/** Bekreft møtet og registrer neste steg i samme lagring. */
function BekreftPanel({ v, m, lukk }: { v: Virksomhet; m: InternMote; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const del = v.deler.find((x) => x.sektor === m.sektor && x.nokkel === m.nokkel) || v.deler[0];
  const fra = { nesteSteg: del.nesteSteg || '', nesteDato: del.nesteDato || '' }, [f, setF] = useState(fra);
  const start = navn(m.deltakere).map((x) => finnNavn((y) => finnR(d.radgivere, y), x)?.navn || x), [med, setMed] = useState(start);
  const felt = Object.fromEntries((['nesteSteg', 'nesteDato'] as const).filter((n) => f[n] !== fra[n]).map((n) => [n, f[n]]));
  return (
    <Panel tittel={`Møtet med ${v.navn} ${datoKort(m.dato)}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'kunde', id: v.id, fra: m.sektor, nokkel: m.nokkel, mote: { ...motefelt(m), deltakere: med.join() === start.join() ? m.deltakere : med.join(', '), nesteSteg: felt.nesteSteg || m.nesteSteg, gjennomfort: true }, ...(Object.keys(felt).length && { felt }) })).ok) lukk(); }}>
        <Felt etikett="Neste steg" bred><input autoFocus value={f.nesteSteg} onChange={(e) => setF({ ...f, nesteSteg: e.target.value })} /></Felt>
        <Felt etikett="Følges opp"><input type="date" value={f.nesteDato} onChange={(e) => setF({ ...f, nesteDato: e.target.value })} /></Felt>
        <DeltakerValg med={med} sett={setMed} />
        <Handling tekst="Bekreft gjennomført" />
        {v.deler.length > 1 && <p className="dempet liten-tekst">Neste steg lagres i {sektorInfo(del.sektor)!.navn}.</p>}
      </form>
    </Panel>
  );
}
/** Møter som kan være ført to ganger. Ingenting slås sammen før en rådgiver har svart. */
function MuligDobbelt({ virksomheter }: { virksomheter: Virksomhet[] }) {
  const { lagre, lagrer } = useIntern();
  const l = virksomheter.flatMap((v) => muligDobbelt(v.moter).map(([a, b]) => ({ v, a, b })));
  if (!l.length) return null;
  const vis = (m: SamletMote) => `«${m.tema}»${m.tid ? ` kl. ${m.tid}` : ''} (${m.sektorer.map((s) => sektorInfo(s)!.kort).join(', ')})`;
  const svar = (x: (typeof l)[number], samme: boolean) => lagre({ type: 'moteSamme', id: x.v.id, samme, a: { id: x.a.id, sektor: x.a.sektor }, b: { id: x.b.id, sektor: x.b.sektor } });
  return <details className="wi-dobbelt merknad" open={l.length < 4 || undefined}><summary>{l.length === 1 ? 'Ett møte kan være ført to ganger' : `${l.length} møter kan være ført to ganger`}</summary><ul className="wi-liste">{l.map((x) => <li key={x.v.id + x.a.sektor + x.a.id + x.b.sektor + x.b.id}><span><b>{x.v.navn}</b> {datoKort(x.a.dato)}: {vis(x.a)} og {vis(x.b)}</span> <span className="wi-merker"><button className="knapp liten" disabled={lagrer} aria-label={`Samme møte med ${x.v.navn} ${datoKort(x.a.dato)}`} onClick={() => svar(x, true)}>Samme møte</button><button className="knapp liten knapp--stille" disabled={lagrer} aria-label={`To ulike møter med ${x.v.navn} ${datoKort(x.a.dato)}`} onClick={() => svar(x, false)}>To ulike møter</button></span></li>)}</ul></details>;
}
const JA_NEI: Record<string, boolean | null | undefined> = { ja: true, nei: false, ukjent: null, '': null };
function MotePanel({ v, mote, dato, lukk }: { v: Virksomhet; mote?: (InternMote & Partial<SamletMote>) | null; dato?: string; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const meg = finnR(d.radgivere, d.bruker?.navn || mittNavn()); // må være klart når skjemaet åpnes
  const [s, setS] = useState<string>(mote?.sektor || v.deler[0].sektor);
  const [m, setM] = useState({ dato: mote?.dato || dato || d.idag, moteansvarlig: mote?.moteansvarlig || '', tid: mote?.tid || '', tema: mote?.tema || '', sted: mote?.sted || '', eksterne: mote?.eksterne || '', nesteSteg: mote?.nesteSteg || '' });
  const [booketAv, setBooketAv] = useState(mote ? mote.booketAv || '' : meg?.navn || '');
  const [booketDato, setBooketDato] = useState(mote ? mote.booketDato || '' : d.idag);
  const [valgtStatus, setHoldt] = useState<string | null>(mote ? (mote.gjennomfort === undefined ? '' : mote.gjennomfort ? 'ja' : 'nei') : null);
  // Navn som ikke finnes i teamet, beholdes slik de er skrevet
  const [med, setMed] = useState<string[]>(() => (mote ? navn(mote.deltakere).map((x) => finnNavn((y) => finnR(d.radgivere, y), x)?.navn || x) : meg ? [meg.navn] : []));
  const like = mote ? [] : slaSammen(v.moter).filter((x) => x.dato === m.dato && x.gjennomfort !== false), delt = mote?.foringer && mote.foringer.length > 1 ? mote.foringer : undefined;
  const passert = m.dato <= d.idag, holdt = !passert && valgtStatus !== 'nei' ? '' : valgtStatus || '', booket = booketDato && booketDato <= m.dato ? booketDato : '';
  return (
    <Panel tittel={`Møte med ${v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'kunde', id: v.id, fra: s, nokkel: mote?.nokkel, mote: { ...m, id: mote?.id, tema: m.tema || 'Møte', ansvarlig: booketAv || (mote?.booketAv ? undefined : mote?.ansvarlig), booketAv, booketDato: booket, gjennomfort: JA_NEI[holdt], deltakere: [...new Set(med)].join(', ') } })).ok) lukk(); }}>
        <div className="wi-skjema">
          <Felt etikett="Dato"><input type="date" required value={m.dato} onChange={(e) => setM({ ...m, dato: e.target.value })} /></Felt>
          <Felt etikett="Klokkeslett"><input type="time" value={m.tid} onChange={(e) => setM({ ...m, tid: e.target.value })} /></Felt>
          <Felt etikett="Tema" bred><input value={m.tema} onChange={(e) => setM({ ...m, tema: e.target.value })} /></Felt>
          <Felt etikett="Møteansvarlig"><PersonValg som="navn" verdi={m.moteansvarlig} sett={(x) => setM({ ...m, moteansvarlig: x })} tom="Ikke registrert" /></Felt>
          <Felt etikett="Booket av"><PersonValg som="navn" verdi={booketAv} sett={setBooketAv} tom="Ikke registrert" /></Felt>
          <Felt etikett="Status"><select required={!mote && m.dato < d.idag} value={holdt} onChange={(e) => setHoldt(e.target.value)}><option value="">{m.dato >= d.idag ? 'Kommende' : mote ? 'Ikke bekreftet' : 'Velg status'}</option>{passert && <option value="ja">Gjennomført</option>}{!mote && m.dato < d.idag && <option value="ukjent">Ikke bekreftet</option>}<option value="nei">Avlyst</option></select></Felt>
          {!mote && <HvorLagres v={v} verdi={s} sett={setS} />}
        </div>
        <DeltakerValg med={med} sett={setMed} />
        <details className="wi-flere wi-flere--skjema" open={!!mote || m.dato < d.idag || undefined}><summary>Sted, booket dato og neste steg</summary><div className="wi-skjema">
          <Felt etikett="Booket dato"><input type="date" max={m.dato < d.idag ? m.dato : d.idag} value={booket} onChange={(e) => setBooketDato(e.target.value)} /></Felt>
          <Felt etikett="Sted"><input value={m.sted} onChange={(e) => setM({ ...m, sted: e.target.value })} /></Felt>
          <Felt etikett="Deltakere fra virksomheten" bred><input value={m.eksterne} onChange={(e) => setM({ ...m, eksterne: e.target.value })} /></Felt>
          <Felt etikett="Neste steg" bred><input value={m.nesteSteg} onChange={(e) => setM({ ...m, nesteSteg: e.target.value })} /></Felt>
        </div></details>
        {like.length > 0 && <p className="merknad">{like.length === 1 ? 'Et møte' : `${like.length} møter`} med {v.navn} {datoKort(m.dato)} er alt registrert: {like.map((x) => `«${x.tema}»${x.tid ? ` kl. ${x.tid}` : ''} i ${x.sektorer.map((y) => sektorInfo(y)!.navn).join(' og ')}`).join(', ')}. Registrer bare hvis dette er et annet møte.</p>}
        {delt && <p className="dempet liten-tekst">Møtet er ført i {delt.map((x) => sektorInfo(x.sektor)!.navn).join(' og ')}. Dato og status gjelder alle. {mote!.sektor !== delt[1].sektor && <button type="button" className="lenkeknapp" onClick={async () => { if ((await lagre({ type: 'moteSamme', id: v.id, samme: false, a: { id: delt[1].id, sektor: delt[1].sektor }, b: { id: mote!.id, sektor: mote!.sektor } })).ok) lukk(); }}>Ikke samme møte</button>}</p>}
        <Handling tekst={mote ? 'Lagre' : 'Registrer møtet'} />
        <p className="dempet liten-tekst">Det sendes ingen kalenderinvitasjon.</p>
      </form>
    </Panel>
  );
}
function KontaktPanel({ v, kontakt, lukk }: { v: Virksomhet; kontakt?: (KundeKontakt & { sektor: InternSektor }) | null; lukk: () => void }) {
  const { lagre } = useIntern();
  const [s, setS] = useState<string>(kontakt?.sektor || v.deler[0].sektor);
  const [k, setK] = useState({ navn: kontakt?.navn || '', rolle: kontakt?.rolle || '', epost: kontakt?.epost || '', mobil: kontakt?.mobil || '' });
  return (
    <Panel tittel={kontakt ? 'Rediger kontaktperson' : 'Ny kontaktperson'} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'kunde', id: v.id, fra: s, kontaktperson: { ...k, id: kontakt?.id } })).ok) lukk(); }}>
        <div className="wi-skjema">
          <Felt etikett="Navn"><input required value={k.navn} onChange={(e) => setK({ ...k, navn: e.target.value })} /></Felt>
          <Felt etikett="Rolle"><input value={k.rolle} onChange={(e) => setK({ ...k, rolle: e.target.value })} /></Felt>
          <Felt etikett="E-post"><input type="email" value={k.epost} onChange={(e) => setK({ ...k, epost: e.target.value })} /></Felt>
          <Felt etikett="Telefon"><input type="tel" value={k.mobil} onChange={(e) => setK({ ...k, mobil: e.target.value })} /></Felt>
          {!kontakt && <HvorLagres v={v} verdi={s} sett={setS} />}
        </div><Handling />
      </form>
    </Panel>
  );
}
/** Tilbudet føres på salgsmuligheten når det finnes en, ellers på virksomheten. */
export function TilbudPanel({ v, lukk }: { v: Virksomhet; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const apne = muligheterFor(d, v).filter((m) => m.status === 'apen'), paa = v.tilbudsverdi != null || !!v.tilbudsfrist;
  const [hvor, setHvor] = useState((apne.find((m) => m.fase === 'tilbud' || m.verdi != null) || (paa ? undefined : apne[0]))?.id || '');
  const m = apne.find((x) => x.id === hvor), fra = (x?: Salgsmulighet) => ({ verdi: String((x ? x.verdi : v.tilbudsverdi) ?? ''), frist: (x ? x.frist : v.tilbudsfrist) || '' });
  const [f, setF] = useState(() => fra(m)), [flytt, setFlytt] = useState(false);
  const tilbud = [v.tilbudsverdi != null ? kr(v.tilbudsverdi) : 'uten verdi', v.tilbudsfrist && `frist ${datoKort(v.tilbudsfrist)}`].filter(Boolean).join(', ');
  return (
    <Panel tittel={`Tilbud til ${v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); const verdi = f.verdi.replace(/\s/g, ''); if ((await lagre(m ? { type: 'mulighet', flyttTilbud: flytt, mulighet: { id: m.id, virksomhet: v.id, verdi, frist: f.frist } } : { type: 'tillegg', id: v.id, tilbudsverdi: verdi, tilbudsfrist: f.frist })).ok) lukk(); }}>
        {apne.length > 0 && <Felt etikett="Gjelder" bred><select value={hvor} onChange={(e) => { setHvor(e.target.value); setF(fra(apne.find((x) => x.id === e.target.value))); }}>{apne.map((x) => <option key={x.id} value={x.id}>{x.navn}</option>)}<option value="">Virksomheten, uten salgsmulighet</option></select></Felt>}
        <div className="wi-skjema"><Felt etikett="Verdi i kroner, uten mva."><input inputMode="numeric" pattern="[0-9 \u00a0]*" value={f.verdi} onChange={(e) => setF({ ...f, verdi: e.target.value })} /></Felt><Felt etikett="Tilbudsfrist"><input type="date" value={f.frist} onChange={(e) => setF({ ...f, frist: e.target.value })} /></Felt></div>
        {m && paa && <label className="bryter"><input type="checkbox" checked={flytt} onChange={(e) => setFlytt(e.target.checked)} /> Det er samme tilbud som står på virksomheten ({tilbud}). Fjern det der.</label>}
        <Handling />
      </form>
    </Panel>
  );
}
/** Avkrysning av fagområder. «Utenfor fagområdene» står alene. */
function OmradeValg({ valgt, sett }: { valgt: InternSektor[]; sett: (s: InternSektor[]) => void }) {
  const { d } = useIntern();
  return <fieldset className="wi-valg"><legend>Fagområde</legend>{ALLE_OMRADER.filter((s) => d.sektorer.includes(s.id)).map((s) => <label key={s.id} className="bryter"><input type="checkbox" checked={valgt.includes(s.id)} onChange={(e) => sett(!e.target.checked ? valgt.filter((x) => x !== s.id) : s.id === 'annet' ? ['annet'] : [...valgt.filter((x) => x !== 'annet'), s.id])} /> {s.navn}</label>)}</fieldset>;
}
export function OmradePanel({ v, lukk }: { v: Virksomhet; lukk: () => void }) {
  const { lagre } = useIntern();
  const na = [...new Set(v.deler.map((x) => x.sektor))];
  const [valgt, setValgt] = useState<InternSektor[]>(na);
  const bort = na.filter((s) => !valgt.includes(s)), mal = valgt.find((s) => na.includes(s)) || valgt[0];
  const uendret = !bort.length && valgt.length === na.length;
  return (
    <Panel tittel={`Fagområder for ${v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); const r = await lagre({ type: 'omrader', id: v.id, omrader: valgt }); if (r.ok) { lukk(); if (r.id && r.id !== v.id) ga('kunder', 'profil', r.id); } }}>
        <OmradeValg valgt={valgt} sett={setValgt} />
        {bort.length > 0 && mal && <p className="merknad">Status, møter, kontaktpersoner, notater, salgsmuligheter og oppdrag flyttes fra {bort.map((s) => sektorInfo(s)!.navn).join(' og ')} til {mal === 'annet' ? 'registeret for kunder utenfor fagområdene' : sektorInfo(mal)!.navn}.</p>}
        <p className="dempet liten-tekst">Kunder utenfor fagområdene vises bare i WA Intern.</p>
        <Handling sperret={!valgt.length || uendret} />
      </form>
    </Panel>
  );
}

/** Hva virksomheten kjøper, og hva som er aktuelt å tilby. Lagres ved hvert valg. */
function TjenesteListe({ v }: { v: Virksomhet }) {
  const { d, lagre, lagrer } = useIntern();
  const sett = (id: string, til: '' | 'kjoper' | 'aktuell') => lagre({ type: 'tillegg', id: v.id, tjenester: til === 'kjoper' ? [...v.tjenester, id] : v.tjenester.filter((x) => x !== id), aktuelle: til === 'aktuell' ? [...v.aktuelle, id] : v.aktuelle.filter((x) => x !== id) });
  return (
      <ul className="wi-tjenestevalg">{d.tjenester.map((t) => { const na = v.tjenester.includes(t.id) ? 'kjoper' : v.aktuelle.includes(t.id) ? 'aktuell' : ''; return (
        <li key={t.id}><a href={til('tjenester', t.id)}>{t.navn}</a><select aria-label={`${t.navn} for ${v.navn}`} className={na} disabled={lagrer} value={na} onChange={(e) => sett(t.id, e.target.value as '')}><option value="">Ikke vurdert</option><option value="kjoper">Kjøper i dag</option><option value="aktuell">Aktuell å tilby</option></select></li>); })}</ul>
  );
}

/** Politiske saker og nyheter om virksomheten. Hentes når profilen åpnes; ingen KI-kjøring. */
function Signaler({ orgnr, deler }: { orgnr?: string; deler: { sektor: InternSektor; nokkel: string }[] }) {
  const [s, setS] = useState<{ tilgang: boolean; liste: KundeSak[] } | null | undefined>(undefined);
  const [n, setN] = useState<{ antall: number; liste: { tittel: string; url: string; dato: string; kilde: string }[] } | null | undefined>(undefined);
  useEffect(() => {
    if (!orgnr) return;
    let av = false; setS(undefined); setN(undefined);
    const hent = (u: string, sett: (x: never) => void) => fetch(u).then((r) => (r.ok ? r.json() : null)).then((x) => { if (!av) sett(x as never); }).catch(() => { if (!av) sett(null as never); });
    hent(`/api/intern/forslag?del=virksomhet&orgnr=${orgnr}`, setS); hent(`/api/intern/nyheter?orgnr=${orgnr}`, setN);
    return () => { av = true; };
  }, [orgnr]);
  const venter = <p className="dempet"><span className="spinner" /> Henter …</p>, feilet = <p className="dempet">Kunne ikke hente opplysningene. Last siden på nytt.</p>;
  const helse = deler.find((x) => x.sektor === 'helse');
  return (
    <div className="rutenett-2">
      <Seksjon tittel="Politiske saker" stil={{ ikon: 'varsel', farge: '#C2410C' }}>
        {!orgnr ? <Tomt>Virksomheten mangler org.nr. og kan ikke kobles til politiske saker.</Tomt> : s === undefined ? venter : s === null ? feilet
          : !s.tilgang ? <Tomt>Politiske saker vises når du er logget inn på WA Public Affairs eller WA Maritim.</Tomt>
          : s.liste.length ? <ul className="wi-saker">{s.liste.slice(0, 5).map((x) => <li key={x.sak.id}><SakLinje sak={x.sak} kobling={x.kobling} grunn={x.grunn} /></li>)}</ul> : <Tomt>Ingen politiske saker er koblet til virksomheten.</Tomt>}
        {helse && <p className="liten-tekst"><a href={lenkeI('helse', helse.nokkel)}>Legemidler, metoder og tilgangsløp i WA Helse</a></p>}
      </Seksjon>
      <Seksjon tittel="Nyheter" stil={{ ikon: 'avis', farge: '#2F6F99' }}>
        {!orgnr ? <Tomt>Virksomheten mangler org.nr. og kan ikke kobles til nyheter.</Tomt> : n === undefined ? venter : !n ? feilet
          : n.liste.length ? <ul className="wi-liste">{n.liste.slice(0, 6).map((x) => <li key={x.url}><a href={x.url} target="_blank" rel="noreferrer">{x.tittel}</a><span className="dempet liten-tekst">{x.kilde} · {datoKort(x.dato)}</span></li>)}</ul> : <Tomt>Ingen nyheter nevner virksomheten.</Tomt>}
      </Seksjon>
    </div>
  );
}
