'use client';
// Salgsmuligheter, forslag fra politisk overvåking, markedsregisteret og kontroll av duplikater.
import { useCallback, useEffect, useRef, useState } from 'react';
import { Seksjon, Segment } from '../felles';
import { Metode } from '../Metode';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import type { PitchFase } from '@/lib/types';
import { MULIGHET_STATUS, sektorInfo, type InternSektor, type MulighetStatus, type Salgsmulighet, type Virksomhet } from '@/lib/intern/typer';
import type { Forslag, SakKort, Steg } from '@/lib/intern/politikk';
import type { Kontroll as KontrollSvar } from '@/lib/intern/kontroll';
import { datoKort, FlereFiltre, Kontakt, Felt, finnR, ga, Handling, kr, Merke, muligheterFor, Panel, Person, PersonValg, PIPELINE, SektorMerke, StatusMerke, til, Tomt, useIntern, useMeg } from './felles';
import { useFilter, VLogo } from './Kunder';

// ---------- Politiske saker ----------
const STEG: Record<Steg, { navn: string; farge: string }> = { tidlig: { navn: 'Tidlig signal', farge: '#C2410C' }, forslag: { navn: 'Formelt forslag', farge: '#22709E' }, vedtatt: { navn: 'Vedtak', farge: '#1F7A52' }, gjennomforing: { navn: 'Gjennomføring', farge: '#5B4B8A' } };
const KOBLING: Record<string, string> = { bekreftet: 'Dokumentert kobling', sannsynlig: 'Sannsynlig kobling', uavklart: 'Uavklart kobling' };
export const sakSti = (har: InternSektor[], id: string) => (har.includes('pa') ? `/pa#signaler/ovsignaler/${encodeURIComponent(id)}` : `/maritim#kunder/signaler/${encodeURIComponent(id)}`);

const punktum = (t?: string) => (t ? t.replace(/\.*\s*$/, '.') : undefined);
const perSak = (l: Forslag[]) => { const m = new Map<string, Forslag[]>(); for (const f of l) m.set(f.sak.id, [...(m.get(f.sak.id) || []), f]); return [...m.values()]; };
/** Én sak i en liste. Funnet og kilden er dokumentert; koblingen og behovet merkes etter hvor sikre de er. */
export function SakLinje({ sak, kobling, grunn }: { sak: SakKort; kobling?: string; grunn?: string }) {
  const { d } = useIntern();
  return (
    <div className="wi-sak">
      <p className="wi-merker"><Merke tekst={STEG[sak.steg].navn} farge={STEG[sak.steg].farge} /><span className="dempet liten-tekst">{[datoKort(sak.dato), sak.frist?.dato && (sak.frist.dager ?? -1) >= 0 && `Frist ${datoKort(sak.frist.dato)}`].filter(Boolean).join(' · ')}</span></p>
      <a href={sakSti(d.sektorer, sak.id)}><b>{sak.tittel}</b></a>
      {sak.behov && <p>{!sak.analysert && <span className="dempet">Mulig behov: </span>}{sak.behov}</p>}
      <p className="dempet liten-tekst">{[[kobling && KOBLING[kobling], punktum(grunn)].filter(Boolean).join(': '), sak.begrenset && 'Originaldokumentet er ikke lest.'].filter(Boolean).join(' ')}</p>
    </div>
  );
}

// ---------- Salgsmuligheter ----------
export const STATUSFARGE: Record<MulighetStatus, string> = { apen: '#22709E', vunnet: '#1F7A52', tapt: '#6F6B62', avvist: '#8A877F' };

export function Muligheter({ start }: { start: string }) {
  const { d } = useIntern();
  const [vis, setVis] = useState<'egne' | 'nye'>(start === 'nye' ? 'nye' : 'egne');
  useEffect(() => { if (start === 'nye') setVis('nye'); }, [start]);
  return (
    <>
      <div className="wi-filtre"><Segment etikett="Visning" verdi={vis} sett={setVis} valg={[{ id: 'egne', navn: `Under arbeid (${d.muligheter.filter((m) => m.status === 'apen').length})` }, { id: 'nye', navn: 'Nye forslag' }]} /></div>
      {vis === 'nye' ? <Nye /> : <Egne start={start} />}
    </>
  );
}
function Egne({ start }: { start: string }) {
  const { d } = useIntern();
  const f = useFilter(start);
  const [status, setStatus] = useState<MulighetStatus | ''>('apen');
  const [fase, setFase] = useState('');
  const [apen, setApen] = useState<{ v: Virksomhet; m: Salgsmulighet } | null>(null);
  const liste = d.virksomheter.flatMap((v) => muligheterFor(d, v).map((m) => ({ v, m })))
    .filter(({ v, m }) => (!status || m.status === status) && (!fase || m.fase === fase) && f.passerLinje({ id: m.id, v, m, tittel: m.navn, ansvarlig: m.ansvarlig, omrader: [m.sektor] }))
    .sort((a, b) => (a.m.frist || a.m.nesteDato || '9').localeCompare(b.m.frist || b.m.nesteDato || '9') || a.v.navn.localeCompare(b.v.navn, 'nb'));
  return (
    <>
      <div className="wi-filtre">{f.ui}
        <label className="wi-filter"><span>Status</span><select value={status} onChange={(e) => setStatus(e.target.value as MulighetStatus | '')}><option value="">Alle</option>{Object.entries(MULIGHET_STATUS).map(([i, n]) => <option key={i} value={i}>{n}</option>)}</select></label>
      </div>
      <FlereFiltre aktive={f.flere + (fase ? 1 : 0)}>{f.bransjeUi}<label className="wi-filter"><span>Salgsfase</span><select value={fase} onChange={(e) => setFase(e.target.value)}><option value="">Alle</option>{PIPELINE.map((x) => <option key={x} value={x}>{FASE_NAVN[x]}</option>)}</select></label></FlereFiltre>
      {liste.length ? <div className="tabell-rull"><table className="pa-tabell klikkbar wi-tabell">
        <thead><tr><th>Salgsmulighet</th><th className="k-omrade">Fagområde</th><th className="k-bred">Kontaktperson</th><th>Ansvarlig</th><th>Fase</th><th className="k-bred">Neste steg</th><th className="k-bred">Frist</th><th className="k-bred">Verdi</th></tr></thead>
        <tbody>{liste.map(({ v, m }) => (
          <tr key={m.id} className="klikkbar" onClick={() => setApen({ v, m })}>
            <td className="bryt"><span className="wi-navn"><VLogo v={v} /><span><button className="lenkeknapp" onClick={(e) => { e.stopPropagation(); setApen({ v, m }); }}>{m.navn}</button><a className="dempet liten-tekst wi-linje" href={til('kunder', 'profil', v.id)} onClick={(e) => e.stopPropagation()}>{v.navn}</a></span></span></td>
            <td className="k-omrade"><SektorMerke s={m.sektor} /></td><td className="k-bred"><Kontakt v={v} /></td><td><Person t={m.ansvarlig} /></td>
            <td>{m.status === 'apen' ? <Merke tekst={FASE_NAVN[m.fase]} farge={FASE_FARGE[m.fase]} /> : <Merke tekst={MULIGHET_STATUS[m.status]} farge={STATUSFARGE[m.status]} />}</td>
            <td className="k-bred bryt">{m.nesteSteg}{m.nesteDato && <span className="dempet liten-tekst wi-linje">{datoKort(m.nesteDato)}</span>}</td><td className="k-bred">{datoKort(m.frist)}</td><td className="k-bred tall">{kr(m.verdi)}</td>
          </tr>))}</tbody></table></div> : <Tomt>Ingen salgsmuligheter passer med filtrene. Nye opprettes fra virksomhetsprofilen eller fra <a href={til('kunder', 'muligheter', 'nye')}>Nye forslag</a>.</Tomt>}
      {apen && <MulighetPanel v={apen.v} m={apen.m} lukk={() => setApen(null)} />}
    </>
  );
}

/** Salgsmulighetene i virksomhetsprofilen. */
export function MulighetListe({ v }: { v: Virksomhet }) {
  const { d } = useIntern();
  const [apen, setApen] = useState<Salgsmulighet | 'ny' | null>(null);
  const liste = [...muligheterFor(d, v)].sort((a, b) => Number(a.status !== 'apen') - Number(b.status !== 'apen') || b.endret.localeCompare(a.endret));
  return (
    <Seksjon tittel="Salgsmuligheter" stil={{ ikon: 'mal', farge: '#7A4FB0' }} hoyre={<button className="lenkeknapp" onClick={() => setApen('ny')}>Ny salgsmulighet</button>}>
      {liste.length ? <ul className="wi-liste">{liste.map((m) => <li key={m.id}><button className="lenkeknapp" onClick={() => setApen(m)}><b>{m.navn}</b></button> <span className="wi-merker"><SektorMerke s={m.sektor} />{m.status === 'apen' ? <Merke tekst={FASE_NAVN[m.fase]} farge={FASE_FARGE[m.fase]} /> : <Merke tekst={MULIGHET_STATUS[m.status]} farge={STATUSFARGE[m.status]} />}</span><span className="dempet liten-tekst">{[m.ansvarlig, m.nesteSteg, m.verdi != null && kr(m.verdi), m.frist && `Frist ${datoKort(m.frist)}`].filter(Boolean).join(' · ')}</span></li>)}</ul> : <Tomt>Ingen salgsmuligheter er skilt ut.</Tomt>}
      {apen && <MulighetPanel v={v} m={apen === 'ny' ? undefined : apen} lukk={() => setApen(null)} />}
    </Seksjon>
  );
}

export function MulighetPanel({ v, m, lukk }: { v: Virksomhet; m?: Salgsmulighet; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const meg = finnR(d.radgivere, useMeg());
  const [f, setF] = useState({ navn: m?.navn || '', sektor: m?.sektor || v.deler[0].sektor, status: m?.status || 'apen' as MulighetStatus, fase: m?.fase || 'aktuell' as PitchFase, ansvarlig: m ? m.ansvarlig || '' : meg?.navn || finnR(d.radgivere, v.ansvarlige[0])?.navn || '', verdi: m?.verdi != null ? String(m.verdi) : '', frist: m?.frist || '', nesteSteg: m?.nesteSteg || '', nesteDato: m?.nesteDato || '', behov: m?.behov || '', prosjekt: m?.prosjekt || '' });
  const [tj, setTj] = useState(m?.tjenester || []);
  const sett = (x: Partial<typeof f>) => setF({ ...f, ...x });
  const prosjekter = d.prosjekter.filter((p) => p.kunde === v.id || v.tidligere?.includes(p.kunde || ''));
  const send = async (opprett = false) => {
    const r = await lagre({ type: 'mulighet', mulighet: { id: m?.id, virksomhet: v.id, ...f, verdi: f.verdi.replace(/\s/g, ''), tjenester: tj } });
    if (!r.ok) return;
    lukk();
    if (opprett && r.id) ga('prosjekter', 'oppdrag', `ny:${v.id}:${r.id}`);
  };
  return (
    <Panel tittel={m ? m.navn : `Ny salgsmulighet for ${v.navn}`} lukk={lukk}>
      <form className="reg-skjema" onSubmit={(e) => { e.preventDefault(); send(); }}>
        {m && <p><a href={til('kunder', 'profil', v.id)} onClick={lukk}>{v.navn}</a></p>}
        <div className="wi-skjema">
          <Felt etikett="Tjeneste eller oppdrag" bred><input required autoFocus={!m} value={f.navn} onChange={(e) => sett({ navn: e.target.value })} /></Felt>
          <Felt etikett="Fagområde"><select value={f.sektor} onChange={(e) => sett({ sektor: e.target.value as InternSektor })}>{d.sektorer.map((s) => <option key={s} value={s}>{sektorInfo(s)!.navn}</option>)}</select></Felt>
          <Felt etikett="Ansvarlig rådgiver"><PersonValg som="navn" verdi={f.ansvarlig} sett={(x) => sett({ ansvarlig: x })} /></Felt>
          <Felt etikett="Status"><select value={f.status} onChange={(e) => sett({ status: e.target.value as MulighetStatus })}>{Object.entries(MULIGHET_STATUS).map(([i, n]) => <option key={i} value={i}>{n}</option>)}</select></Felt>
          <Felt etikett="Salgsfase"><select value={f.fase} disabled={f.status !== 'apen'} onChange={(e) => sett({ fase: e.target.value as PitchFase })}>{PIPELINE.map((x) => <option key={x} value={x}>{FASE_NAVN[x]}</option>)}</select></Felt>
          <Felt etikett="Verdi i kroner, uten mva."><input inputMode="numeric" pattern="[0-9 \u00a0]*" value={f.verdi} onChange={(e) => sett({ verdi: e.target.value })} /></Felt>
          <Felt etikett="Tilbudsfrist"><input type="date" value={f.frist} onChange={(e) => sett({ frist: e.target.value })} /></Felt>
          <Felt etikett="Neste steg"><input value={f.nesteSteg} onChange={(e) => sett({ nesteSteg: e.target.value })} /></Felt>
          <Felt etikett="Følges opp"><input type="date" value={f.nesteDato} onChange={(e) => sett({ nesteDato: e.target.value })} /></Felt>
          <Felt etikett="Rådgivningsbehov" bred><textarea rows={2} value={f.behov} onChange={(e) => sett({ behov: e.target.value })} /></Felt>
          {(prosjekter.length > 0 || f.prosjekt) && <Felt etikett="Oppdrag" bred><select value={f.prosjekt} onChange={(e) => sett({ prosjekt: e.target.value })}><option value="">Ikke koblet</option>{prosjekter.map((p) => <option key={p.id} value={p.id}>{p.navn}</option>)}</select></Felt>}
        </div>
        <fieldset className="wi-valg"><legend>Tjenester</legend>{d.tjenester.map((t) => <label key={t.id} className="bryter"><input type="checkbox" checked={tj.includes(t.id)} onChange={(e) => setTj(e.target.checked ? [...tj, t.id] : tj.filter((x) => x !== t.id))} /> {t.navn}</label>)}</fieldset>
        <Handling>{f.status === 'vunnet' && !f.prosjekt && <button type="button" className="knapp knapp--sekundar" disabled={!f.navn.trim()} onClick={() => send(true)}>Lagre og opprett oppdrag</button>}</Handling>
        {m?.kilde && <p className="liten-tekst">Kilde: {m.kilde.url ? <a href={m.kilde.url} target="_blank" rel="noreferrer">{m.kilde.tittel}</a> : m.kilde.tittel}{m.kilde.id && <> · <a href={sakSti(d.sektorer, m.kilde.id)}>Åpne saken</a></>}</p>}
        {m && m.historikk.length > 0 && <><h3>Historikk</h3><ul className="wi-liste">{[...m.historikk].reverse().map((h, i) => <li key={i}><b>{datoKort(h.dato)}</b> {h.hva}<span className="dempet liten-tekst">{h.av}</span></li>)}</ul></>}
      </form>
    </Panel>
  );
}

// ---------- Nye forslag ----------
interface ForslagSvar { tilgang: boolean; antall: number; flere?: boolean; liste: Forslag[] }
export function useForslag(p: string) {
  const [svar, setSvar] = useState<ForslagSvar | null>(null);
  const [feil, setFeil] = useState(false);
  const nr = useRef(0);
  const hent = useCallback((side = 0) => {
    const min = ++nr.current;
    return fetch(`/api/intern/forslag?${p}&side=${side}`, { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((x: ForslagSvar) => { if (min !== nr.current) return; setFeil(false); setSvar((f) => (side && f ? { ...x, liste: [...f.liste, ...x.liste] } : x)); }).catch(() => { if (min === nr.current) setFeil(true); });
  }, [p]);
  useEffect(() => { hent(); }, [hent]);
  return { svar, feil, hent };
}
function Nye() {
  const { d, lagrer } = useIntern();
  const [omrade, setOmrade] = useState<InternSektor | ''>('');
  const [steg, setSteg] = useState<Steg | ''>('');
  const [ansvarlig, setAnsvarlig] = useState('');
  const [avviste, setAvviste] = useState(false);
  const [side, setSide] = useState(0);
  const p = new URLSearchParams({ ...(omrade && { omrade }), ...(steg && { steg }), ...(ansvarlig && { ansvarlig }), ...(avviste && { avviste: '1' }) }).toString();
  const { svar, feil, hent } = useForslag(p);
  useEffect(() => { setSide(0); }, [p]);
  const ferdig = () => { setSide(0); return hent(); };
  return (
    <>
      <div className="wi-filtre">
        <Segment<InternSektor | ''> etikett="Fagområde" verdi={omrade} sett={setOmrade} valg={[{ id: '', navn: 'Alle' }, ...d.sektorer.map((s) => ({ id: s, navn: sektorInfo(s)!.kort }))]} />
        <label className="wi-filter"><span>Ansvarlig</span><select value={ansvarlig} onChange={(e) => setAnsvarlig(e.target.value)}><option value="">Alle</option><option value="uten">Ikke tildelt</option>{d.radgivere.filter((r) => !r.egen).map((r) => <option key={r.id} value={r.id}>{r.fullt}</option>)}</select></label>
        <label className="wi-filter"><span>Status</span><select value={avviste ? 'avvist' : ''} onChange={(e) => setAvviste(e.target.value === 'avvist')}><option value="">Nye</option><option value="avvist">Avviste</option></select></label>
      </div>
      <FlereFiltre aktive={steg ? 1 : 0}><label className="wi-filter"><span>Fase i saken</span><select value={steg} onChange={(e) => setSteg(e.target.value as Steg | '')}><option value="">Alle</option>{Object.entries(STEG).map(([i, x]) => <option key={i} value={i}>{x.navn}</option>)}</select></label></FlereFiltre>
      {feil ? <p className="feilmelding" role="alert">Kunne ikke hente forslagene. Last siden på nytt.</p> : !svar ? <p className="dempet"><span className="spinner" /> Henter forslag …</p>
        : !svar.tilgang ? <Tomt>Forslag fra politisk overvåking vises når du er logget inn på WA Public Affairs eller WA Maritim.</Tomt> : <>
          <p className="dempet liten-tekst" role="status">{svar.antall} forslag</p>
          {svar.liste.length ? perSak(svar.liste).map((l) => <section key={l[0].sak.id} className="wi-forslagssak"><SakLinje sak={l[0].sak} /><ul className="wi-forslag">{l.map((x) => <ForslagRad key={x.id} f={x} avvist={avviste} ferdig={ferdig} />)}</ul></section>) : <Tomt>Ingen forslag passer med filtrene.</Tomt>}
          {svar.flere && <button className="knapp knapp--sekundar vis-flere" disabled={lagrer} onClick={() => { const n = side + 1; setSide(n); hent(n); }}>Vis flere</button>}
        </>}
      {d.sektorer.includes('helse') && <p className="liten-tekst"><a href="/helse#kunder/salg">Salgsmuligheter fra legemiddeltilgang og studier i WA Helse</a></p>}
      <Metode tittel="Slik finnes forslagene">
        <p>Forslagene bygger på de politiske sakene i WA Public Affairs med et konkret rådgivningsbehov og en dokumentert eller sannsynlig kobling til virksomheten. Virksomheter som bare tilhører samme bransje, er ikke med. Eksisterende kunder vises i profilen og på oversikten.</p>
        <p>«Mulig behov» følger av sakstypen og er ikke vurdert for virksomheten. Kontroller kilden før saken brukes. «Følg opp» registrerer en salgsmulighet. Ingen blir kontaktet.</p>
      </Metode>
    </>
  );
}
function ForslagRad({ f, avvist, ferdig }: { f: Forslag; avvist: boolean; ferdig: () => void }) {
  const { d, lagre, lagrer } = useIntern();
  const meg = finnR(d.radgivere, useMeg());
  const [sektor, setSektor] = useState<InternSektor>(f.omrader.find((x) => x !== 'pa') || f.omrader[0]);
  const gjor = async (handling: string, x: Record<string, unknown> = {}) => { const r = await lagre({ type: 'forslag', id: f.id, handling, ...x }); if (r.ok) { if (handling === 'folg' && r.id) ga('kunder', 'profil', r.id); else ferdig(); } };
  return (
    <li>
      <a className="wi-navn" href={til('kunder', 'profil', f.orgnr)}><VLogo v={f} str={36} /><span><b>{f.navn}</b><span className="wi-merker">{f.omrader.map((s) => <SektorMerke key={s} s={s} />)}</span></span></a>
      <p className="dempet liten-tekst">{[!avvist && KOBLING[f.kobling], punktum(f.grunn)].filter(Boolean).join(': ')}</p>
      <div className="wi-forslag-handling">
        {avvist ? <button className="knapp knapp--sekundar" disabled={lagrer} onClick={() => gjor('tilbake')}>Hent tilbake</button> : <>
          <label className="wi-filter"><span>Ansvarlig</span><select disabled={lagrer} value={finnR(d.radgivere, f.ansvarlig)?.id || ''} onChange={(e) => gjor('tildel', { ansvarlig: e.target.value })}><option value="">Ikke tildelt</option>{d.radgivere.filter((r) => !r.egen).map((r) => <option key={r.id} value={r.id}>{r.fullt}</option>)}</select></label>
          {f.omrader.length > 1 && <label className="wi-filter"><span>Fagområde</span><select value={sektor} onChange={(e) => setSektor(e.target.value as InternSektor)}>{f.omrader.map((s) => <option key={s} value={s}>{sektorInfo(s)!.kort}</option>)}</select></label>}
          <span className="wi-merker"><button className="knapp" disabled={lagrer} onClick={() => gjor('folg', { sektor, ansvarlig: finnR(d.radgivere, f.ansvarlig)?.navn || meg?.navn })}>Følg opp</button><button className="knapp knapp--stille" disabled={lagrer} onClick={() => gjor('avvis')}>Avvis</button></span>
        </>}
      </div>
    </li>
  );
}

// ---------- Markedsregisteret ----------
interface RegRad { orgnr?: string; navn: string; logo?: string; bransje?: string; omrader: InternSektor[]; nokler: Partial<Record<InternSektor, string>>; id?: string; status?: Virksomhet['status']; fase?: PitchFase }
export function Markedsregister({ start }: { start: InternSektor | '' }) {
  const { d } = useIntern();
  const [omrade, setOmrade] = useState<InternSektor | ''>(start);
  const [bransje, setBransje] = useState(''), [sok, setSok] = useState(''), [q, setQ] = useState(''), [ny, setNy] = useState(false), [side, setSide] = useState(0);
  const [svar, setSvar] = useState<{ antall: number; flere: boolean; liste: RegRad[] } | null>(null), [bransjer, setBransjer] = useState<string[]>([]), [feil, setFeil] = useState(false);
  const nr = useRef(0);
  useEffect(() => { const t = setTimeout(() => { setQ(sok); setSide(0); }, 300); return () => clearTimeout(t); }, [sok]);
  useEffect(() => {
    const min = ++nr.current;
    fetch(`/api/intern/register?${new URLSearchParams({ side: String(side), ...(omrade && { omrade }), ...(bransje && { bransje }), ...(q && { q }), ...(ny && { ny: '1' }) })}`).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((x) => { if (min !== nr.current) return; setFeil(false); if (x.bransjer) setBransjer(x.bransjer); setSvar((f) => (side && f ? { ...x, liste: [...f.liste, ...x.liste] } : x)); }).catch(() => { if (min === nr.current) setFeil(true); });
  }, [omrade, bransje, q, ny, side]);
  return (
    <>
      <div className="wi-filtre">
        <Segment<InternSektor | ''> etikett="Fagområde" verdi={omrade} sett={(v) => { setOmrade(v); setSide(0); }} valg={[{ id: '', navn: 'Alle' }, ...d.sektorer.map((s) => ({ id: s, navn: sektorInfo(s)!.kort }))]} />
        <label className="wi-filter"><span>Sektor</span><select value={bransje} onChange={(e) => { setBransje(e.target.value); setSide(0); }}><option value="">Alle</option>{bransjer.map((x) => <option key={x}>{x}</option>)}</select></label>
        <label className="bryter"><input type="checkbox" checked={ny} onChange={(e) => { setNy(e.target.checked); setSide(0); }} />Bare dem ingen arbeider med</label>
        <input className="sokefelt" type="search" placeholder="Søk etter navn eller org.nr." aria-label="Søk i markedsregisteret" value={sok} onChange={(e) => setSok(e.target.value)} />
      </div>
      {feil ? <p className="feilmelding" role="alert">Kunne ikke hente markedsregisteret. Last siden på nytt.</p> : !svar ? <p className="dempet"><span className="spinner" /> Henter …</p> : <>
        <p className="dempet liten-tekst" role="status">{svar.antall.toLocaleString('nb-NO')} virksomheter</p>
        <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Virksomhet</th><th className="k-bred">Sektor</th><th className="k-omrade">Fagområde</th><th>Salgsarbeid</th></tr></thead>
          <tbody>{svar.liste.map((r) => <tr key={(r.orgnr || '') + r.navn}><td><span className="wi-navn"><VLogo v={r} />{r.orgnr || r.id ? <a href={til('kunder', 'profil', r.id || r.orgnr!)}>{r.navn}</a> : r.navn}</span></td><td className="k-bred">{r.bransje}</td><td className="k-omrade"><span className="wi-merker">{r.omrader.map((s) => <SektorMerke key={s} s={s} />)}</span></td><td>{r.id ? <StatusMerke v={r} /> : <span className="dempet">Ikke påbegynt</span>}</td></tr>)}</tbody></table></div>
        {svar.flere && <button className="knapp knapp--sekundar vis-flere" onClick={() => setSide(side + 1)}>Vis flere</button>}
      </>}
    </>
  );
}

// ---------- Kontroll av registrene ----------
export function Kontroll() {
  const { d, lagre, lagrer } = useIntern();
  const [k, setK] = useState<KontrollSvar | null>(null), [feil, setFeil] = useState(false);
  useEffect(() => { let av = false; fetch('/api/intern?kontroll=1', { cache: 'no-store' }).then((r) => { if (!r.ok) throw new Error(); return r.json(); }).then((x) => { if (!av) setK(x); }).catch(() => { if (!av) setFeil(true); }); return () => { av = true; }; }, [d]);
  if (!k) return <>{feil ? <p className="feilmelding" role="alert">Kunne ikke kontrollere registrene. Last siden på nytt.</p> : <p className="dempet"><span className="spinner" /> Kontrollerer registrene …</p>}</>;
  const v = (id: string, navn: string) => <a href={til('kunder', 'profil', id)}>{navn}</a>;
  return (
    <>
      <div className="wi-hode"><h1>Duplikater og konflikter</h1></div>
      <p>{k.registreringer} registreringer i fagområdene gjelder {k.virksomheter} virksomheter. {k.medOrgnr} har organisasjonsnummer, og {k.iFlere} står i flere fagområder.</p>
      <Seksjon tittel="Foreslåtte sammenslåinger" stil={{ ikon: 'lag', farge: '#5B4B8A' }}>
        {k.sammenslaing.length ? <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Registrert uten org.nr.</th><th>Trolig samme virksomhet</th><th></th></tr></thead><tbody>{k.sammenslaing.flatMap((x) => x.kandidater.map((y) => <tr key={x.id + y.orgnr}><td className="bryt">{v(x.id, x.navn)}<span className="dempet liten-tekst wi-linje">{x.rader.map((r) => sektorInfo(r.sektor)!.navn).join(', ')}</span></td><td className="bryt">{y.navn} <span className="dempet">{y.orgnr}</span><span className="dempet liten-tekst wi-linje">{[x.grunn, x.merknad].filter(Boolean).join('. ')}</span></td>
          <td><span className="wi-merker"><button className="knapp liten" disabled={lagrer} onClick={() => { if (confirm(`Knytte ${x.navn} til ${y.navn} (${y.orgnr})? Det tas sikkerhetskopi først.`)) lagre({ type: 'slaaSammen', id: x.id, orgnr: y.orgnr }); }}>Slå sammen</button><button className="knapp liten knapp--stille" disabled={lagrer} onClick={() => lagre({ type: 'ikkeSamme', id: x.id, orgnr: y.orgnr })}>Ikke samme</button></span></td></tr>))}</tbody></table></div> : <Tomt>Ingen forslag.</Tomt>}
      </Seksjon>
      <Seksjon tittel="Ulike opplysninger i fagområdene" stil={{ ikon: 'varsel', farge: '#C2410C' }}>
        {k.konflikter.length ? <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Virksomhet</th><th>Felt</th><th>Registrert</th></tr></thead><tbody>{k.konflikter.map((x) => <tr key={x.id + x.felt}><td>{v(x.id, x.navn)}</td><td>{x.felt}</td><td className="bryt">{x.verdier.map((y) => `${sektorInfo(y.sektor)!.kort}: ${y.verdi}`).join(' · ')}</td></tr>)}</tbody></table></div> : <Tomt>Ingen konflikter.</Tomt>}
      </Seksjon>
      {k.dobbelt.length > 0 && <Seksjon tittel="Doble registreringer" stil={{ ikon: 'liste', farge: '#A35714' }}><ul className="wi-liste">{k.dobbelt.map((x, i) => <li key={i}>{v(x.id, x.navn)}<span className="dempet liten-tekst">{x.tekst}</span></li>)}</ul></Seksjon>}
      {k.naerNavn.length > 0 && <Seksjon tittel="Nesten like navn med ulikt org.nr." stil={{ ikon: 'folk', farge: '#22709E' }}><ul className="wi-liste">{k.naerNavn.map((x, i) => <li key={i}>{v(x.a.id, x.a.navn)} og {v(x.b.id, x.b.navn)}</li>)}</ul></Seksjon>}
      {k.bekreftet.length > 0 && <Seksjon tittel="Knyttet til org.nr. manuelt" stil={{ ikon: 'dokument', farge: '#5E5B55' }}><ul className="wi-liste">{k.bekreftet.map((x) => <li key={x.rad}>{x.navn || x.orgnr} <button className="lenkeknapp" disabled={lagrer} onClick={() => { if (confirm(`Oppheve koblingen til ${x.navn || x.orgnr}?`)) lagre({ type: 'angreSammenslaing', rad: x.rad }); }}>Opphev</button><span className="dempet liten-tekst">Registreringen i {sektorInfo(x.rad.split(':')[0])?.navn}</span></li>)}</ul></Seksjon>}
      <Metode tittel="Hva sammenslåing gjør">
        <p>Virksomheten knyttes til organisasjonsnummeret, og registreringene vises i én profil. Notater, møter, kontaktpersoner og status blir stående urørt i fagområdene. Det tas sikkerhetskopi først, og koblingen kan oppheves.</p>
        <p>Virksomheter med ulikt organisasjonsnummer slås ikke sammen. De er som regel selskaper i samme konsern.</p>
      </Metode>
    </>
  );
}
