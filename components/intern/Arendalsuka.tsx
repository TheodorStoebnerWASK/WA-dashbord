'use client';
// Arendalsuka: dreieboken med tider på Lille Andevinge, muligheter, huset og budsjettet. Hentes inn fra Excel og redigeres her.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Seksjon } from '../felles';
import { Metode } from '../Metode';
import { type Forslagsrad, DAGER, iMaalet, KVELD, lesDreiebok, MULIGHET_STATUSER, NETTER, PAKKER, riggSum, START, SLUTT, summer, TID_VALG, tidstype, UTGIFT_STATUS, type AMulighet, type DListe, type Dreiebok, type Tid, type Tidstype } from '@/lib/intern/arendalsuka';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import { hoererTil, MULIGHET_STATUS, sektorInfo, type Ressurs, type Salgsmulighet, type Virksomhet } from '@/lib/intern/typer';
import { Ikon } from '../Ikon';
import { erFil } from '@/lib/intern/fil';
import { Dokumentvalg } from './Dokumentvalg';
import { VLogo, type Treff } from './Kunder';
import { RessursPanel } from './Ressurser';
import { MulighetPanel, STATUSFARGE } from './Salg';
import { dagerTil, datoKort, Felt, Handling, hvem, kr, Merke, muligheterFor, Panel, Person, PersonValg, StatusMerke, til, Tomt, useIntern } from './felles';

const FARGE: Record<string, string> = { Ledig: '#8A6100', 'Tilbud sendt': '#22709E', Bekreftet: '#1F7A52', 'Kontrakt signert': '#14573A', Kontaktet: '#22709E', 'Ikke kontaktet': '#6F6B62', Nei: '#6F6B62', 'Venter bekreftelse': '#8A6100', Tidligfase: '#6F6B62' };
const Status = ({ s }: { s?: string }) => (s ? <Merke tekst={s} farge={FARGE[s] || '#6F6B62'} /> : <span className="dempet">Ikke satt</span>);
const klokke = (t: string) => t.replace(':', '.');
const belop = (n?: number) => (n == null ? <span className="dempet">Ikke ført</span> : kr(n));
const kortNavn = (n: string) => n.toLowerCase().replace(/\b(as|asa|norge|norway)\b/g, '').replace(/[^a-zæøå0-9]/g, '');

type Skjemafelt = { n: string; navn: string; type?: 'tall' | 'person' | 'dato' | 'url' | 'lang'; valg?: string[]; navnPa?: Record<string, string>; krav?: boolean; bred?: boolean };
const FELT: Record<Exclude<DListe, 'overnatting' | 'huset'>, Skjemafelt[]> = {
  tider: [{ n: 'hvem', navn: 'Hvem', bred: true }, { n: 'status', navn: 'Status', valg: TID_VALG.map(([v]) => v), navnPa: Object.fromEntries(TID_VALG), krav: true }, { n: 'pakke', navn: 'Pakke', valg: PAKKER }, { n: 'ansvarlig', navn: 'Ansvarlig', type: 'person' }, { n: 'pris', navn: 'Pris i kroner', type: 'tall' }, { n: 'salgsmaal', navn: 'Inngår i salgsmålet', valg: ['ja', 'nei'], navnPa: { ja: 'Ja', nei: 'Nei' }, krav: true }, { n: 'lenke', navn: 'Lenke eller fil', type: 'url', bred: true }, { n: 'notat', navn: 'Notat', type: 'lang', bred: true }],
  muligheter: [{ n: 'hvem', navn: 'Hvem', krav: true, bred: true }, { n: 'tema', navn: 'Forslag til tema', bred: true }, { n: 'status', navn: 'Status', valg: MULIGHET_STATUSER }, { n: 'ansvarlig', navn: 'Ansvarlig', type: 'person' }, { n: 'pakke', navn: 'Pakke', valg: PAKKER, bred: true }, { n: 'nesteSteg', navn: 'Neste steg', bred: true }, { n: 'nesteDato', navn: 'Oppfølgingsdato', type: 'dato' }],
  utgifter: [{ n: 'hva', navn: 'Hva', krav: true, bred: true }, { n: 'type', navn: 'Type' }, { n: 'belop', navn: 'Beløp i kroner', type: 'tall' }, { n: 'status', navn: 'Status', valg: UTGIFT_STATUS }, { n: 'dato', navn: 'Fakturadato', type: 'dato' }, { n: 'hvem', navn: 'Hvem' }, { n: 'ansvarlig', navn: 'Ansvarlig', type: 'person' }, { n: 'beskrivelse', navn: 'Beskrivelse', type: 'lang', bred: true }],
  inntekter: [{ n: 'hva', navn: 'Hva', krav: true, bred: true }, { n: 'hvem', navn: 'Hvem' }, { n: 'belop', navn: 'Beløp i kroner', type: 'tall' }, { n: 'status', navn: 'Status', valg: ['Tilbud sendt', 'Bekreftet', 'Kontrakt signert'] }, { n: 'dato', navn: 'Fakturadato', type: 'dato' }, { n: 'ansvarlig', navn: 'Ansvarlig', type: 'person' }, { n: 'beskrivelse', navn: 'Beskrivelse', type: 'lang', bred: true }],
  rigg: [{ n: 'hva', navn: 'Hva', krav: true, bred: true }, { n: 'pris', navn: 'Pris per enhet', type: 'tall' }, { n: 'antall', navn: 'Antall', type: 'tall' }, { n: 'dager', navn: 'Dager eller timer', type: 'tall' }],
};
type Rediger = { liste: keyof typeof FELT; tittel: string; rad: Record<string, unknown> };

function RadPanel({ r, lukk, koble, salg }: { r: Rediger; lukk: () => void; koble: (k: Kobles) => void; salg: (s: { v: Virksomhet; m: Salgsmulighet }) => void }) {
  const { d, lagre } = useIntern();
  const koblet = !!r.rad.mulighet || !!r.rad.annetOmrade, tid = r.liste === 'tider', pitch = tid && !koblet ? d.arendalsuka?.muligheter.filter((x) => !x.annetOmrade) || [] : [];
  // Er raden i salgsprosessen, registreres virksomhet, ansvarlig, status og neste steg på salgsmuligheten
  const felter = FELT[r.liste].filter((x) => !koblet || !(tid ? ['hvem', 'ansvarlig'] : ['hvem', 'ansvarlig', 'status', 'nesteSteg', 'nesteDato']).includes(x.n));
  const [fraPitch, setFraPitch] = useState('');
  const [f, setF] = useState<Record<string, string>>(() => ({ ...Object.fromEntries(felter.map((x) => [x.n, r.rad[x.n] == null ? '' : String(r.rad[x.n])])), ...(tid && r.rad.status === 'Ledig' && r.rad.pris == null ? { status: 'Ikke til salgs' } : {}), ...(tid ? { salgsmaal: (r.rad.salgsmaal ?? String(r.rad.start) < KVELD) ? 'ja' : 'nei' } : {}) }));
  const id = r.rad.id as string | undefined, { m, v } = useKobling()(r.rad), fjernes = tid && (f.status === 'Ledig' || f.status === 'Ikke til salgs');
  const send = async (e: FormEvent) => { e.preventDefault(); if ((await lagre({ type: 'dreiebokRad', liste: r.liste, id, rad: tid && f.status === 'Ikke til salgs' ? { ...f, salgsmaal: r.rad.salgsmaal } : f, pitch: fraPitch || undefined })).ok) lukk(); };
  return (
    <Panel tittel={r.tittel} lukk={lukk}>
      <form className="reg-skjema" onSubmit={send}>
        {koblet && <p className="dempet liten-tekst">{r.rad.annetOmrade ? `Følges opp i ${r.rad.annetOmrade}.` : tid ? 'Status og pris oppdaterer salgsmuligheten.' : 'Ansvarlig, status, neste steg og oppfølgingsdato registreres på salgsmuligheten.'}</p>}
        <div className="wi-skjema">{pitch.length > 0 && <Felt etikett="Fra pitchlisten" bred><select value={fraPitch} onChange={(e) => { const x = pitch.find((y) => y.id === e.target.value); setFraPitch(e.target.value); if (x) setF({ ...f, hvem: x.hvem, pakke: f.pakke || x.pakke || '', ansvarlig: f.ansvarlig || x.ansvarlig || '', status: fjernes ? 'Tilbud sendt' : f.status }); }}><option value="">Ikke valgt</option>{pitch.map((x) => <option key={x.id} value={x.id}>{x.hvem}</option>)}</select></Felt>}{felter.filter((x) => x.n !== 'salgsmaal' || f.status !== 'Ikke til salgs').map((x) => { const p = { required: x.krav || (tid && x.n === 'pris' && f.status === 'Ledig') || (tid && x.n === 'hvem' && !fjernes), value: f[x.n], onChange: (e: { target: { value: string } }) => { if (x.n === 'hvem') setFraPitch(''); setF({ ...f, [x.n]: e.target.value }); } }; return (
          x.type === 'url' ? <Dokumentvalg key={x.n} etikett={x.navn} navn="Lenke" verdi={f[x.n]} sett={(v) => setF((y) => ({ ...y, [x.n]: v }))} /> : <Felt key={x.n} etikett={x.navn} bred={x.bred}>
            {x.type === 'person' ? <PersonValg som="navn" verdi={f[x.n]} sett={(v) => setF({ ...f, [x.n]: v })} />
              : x.valg ? <select {...p}>{!x.krav && <option value="">Ikke satt</option>}{[...x.valg, ...(f[x.n] && !x.valg.includes(f[x.n]) ? [f[x.n]] : [])].map((v) => <option key={v} value={v}>{x.navnPa?.[v] || v}</option>)}</select>
              : x.type === 'lang' ? <textarea rows={3} {...p} />
              : <input {...p} type={x.type === 'dato' ? 'date' : x.type === 'tall' ? 'number' : 'text'} min={x.type === 'tall' ? 0 : undefined} step={x.type === 'tall' ? 'any' : undefined} />}
          </Felt>); })}</div>
        {!!id && !!r.rad.hvem && !r.rad.annetOmrade && (r.liste === 'tider' || r.liste === 'muligheter') && <p className="wi-radlenker">{m && v ? <><button type="button" className="lenkeknapp" onClick={() => { lukk(); salg({ v, m }); }}>Oppdater salget</button><a href={til('kunder', 'profil', v.id)}>Profil</a></> : !fjernes && <button type="button" className="lenkeknapp" onClick={() => { lukk(); koble({ liste: r.liste as 'tider' | 'muligheter', rad: r.rad as unknown as Tid }); }}>Legg i salgsprosessen</button>}{typeof r.rad.lenke === 'string' && <a href={r.rad.lenke} target="_blank" rel="noreferrer">{erFil(r.rad.lenke) ? 'Åpne filen' : 'Åpne lenken'}</a>}</p>}
        <Handling>{!!r.rad.mulighet && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm('Fjerne koblingen til salgsprosessen? Kunden og salgsmuligheten blir liggende i Kunder og salg.') && (await lagre({ type: 'arendalKobling', liste: r.liste, id, fjern: true })).ok) lukk(); }}>Fjern koblingen</button>}{id && r.liste !== 'tider' && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm(`Slette «${r.rad.hvem && r.liste === 'muligheter' ? r.rad.hvem : r.rad.hva}»?`) && (await lagre({ type: 'dreiebokRad', liste: r.liste, id, slett: true })).ok) lukk(); }}>Slett</button>}</Handling>
      </form>
    </Panel>
  );
}

const DEL: Record<Forslagsrad['liste'], string> = { om: 'Generelt', tider: 'Program', muligheter: 'Virksomheter', utgifter: 'Utgifter', inntekter: 'Inntekter', rigg: 'Teknisk rigg', overnatting: 'Overnatting', huset: 'Huset' };
/** Leser dreieboken. Finnes den fra før, vises forskjellene, og bare valgte endringer lagres. */
function HentInn({ finnes }: { finnes?: Dreiebok }) {
  const { lagre, settFeil, lagrer } = useIntern();
  const fil = useRef<HTMLInputElement>(null);
  const [svar, setSvar] = useState<{ bok: Dreiebok; endringer: Forslagsrad[]; beholdes: number } | null>(null), [valgt, setValgt] = useState<string[]>([]), [melding, setMelding] = useState('');
  const les = async (f?: File) => {
    if (!f) return;
    setMelding('');
    try {
      const { default: JSZip } = await import('jszip');
      const zip = await JSZip.loadAsync(f).catch(() => { throw new Error('Kunne ikke lese filen. Velg dreieboken som Excel-fil (.xlsx).'); });
      const dreiebok = await lesDreiebok(zip);
      if (!finnes) { await lagre({ type: 'dreiebok', dreiebok }); return; }
      const r = await lagre({ type: 'dreiebok', dreiebok, sjekk: true });
      if (!r.ok || !r.forslag) return;
      if (!r.forslag.endringer.length) { setMelding('Filen har ingen nye opplysninger.'); return; }
      setSvar({ bok: dreiebok, ...r.forslag });
      setValgt(r.forslag.endringer.filter((x) => x.type !== 'endre').map((x) => x.id)); // registrerte verdier erstattes bare når de velges
    } catch (e) { settFeil((e as Error).message); }
    finally { if (fil.current) fil.current.value = ''; }
  };
  const bytt = (ids: string[], pa: boolean) => setValgt(pa ? [...new Set([...valgt, ...ids])] : valgt.filter((x) => !ids.includes(x)));
  const Gruppe = ({ tittel, l }: { tittel: string; l: Forslagsrad[] }) => {
    const ids = l.map((x) => x.id), alle = ids.every((x) => valgt.includes(x));
    return l.length ? <section className="wi-forslag"><h3>{tittel} ({l.length}) <button type="button" className="lenkeknapp" aria-label={`${alle ? 'Velg ingen' : 'Velg alle'}: ${tittel}`} onClick={() => bytt(ids, !alle)}>{alle ? 'Velg ingen' : 'Velg alle'}</button></h3>
      <ul>{l.map((x) => <li key={x.id}><label><input type="checkbox" checked={valgt.includes(x.id)} onChange={(e) => bytt([x.id], e.target.checked)} /><span><span className="dempet liten-tekst">{DEL[x.liste]}</span><b>{x.navn}</b>{x.felt ? <span>{x.felt}: {x.fra && <><s>{x.fra}</s> <span aria-hidden>→</span> </>}{x.til}</span> : x.til && <span className="dempet">{x.til}</span>}{x.merknad && <span className="dempet liten-tekst">{x.merknad}</span>}</span></label></li>)}</ul></section> : null;
  };
  return <>
    <input ref={fil} type="file" accept=".xlsx" hidden aria-label="Dreiebok som Excel-fil" onChange={(e) => les(e.target.files?.[0])} /><span><button className={finnes ? 'knapp knapp-lys' : 'knapp'} disabled={lagrer} onClick={() => fil.current?.click()}>{lagrer ? 'Leser …' : finnes ? 'Hent inn på nytt' : 'Hent inn dreiebok'}</button>{melding && <span className="dempet liten-tekst wi-linje" role="status">{melding}</span>}</span>
    {svar && <Panel tittel="Endringer fra filen" lukk={() => setSvar(null)}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'dreiebok', dreiebok: svar.bok, valgt })).ok) setSvar(null); }}>
        {Gruppe({ tittel: 'Erstatter registrerte opplysninger', l: svar.endringer.filter((x) => x.type === 'endre') })}
        {Gruppe({ tittel: 'Fyller ut tomme felt', l: svar.endringer.filter((x) => x.type === 'fyll') })}
        {Gruppe({ tittel: 'Nye rader', l: svar.endringer.filter((x) => x.type === 'ny') })}
        {svar.beholdes > 0 && <p className="dempet liten-tekst">{svar.beholdes === 1 ? 'Én registrert rad står ikke i filen og beholdes.' : `${svar.beholdes} registrerte rader står ikke i filen og beholdes.`}</p>}
        <Handling tekst={valgt.length === 1 ? 'Lagre én endring' : `Lagre ${valgt.length} endringer`} sperret={!valgt.length} />
        <Metode tittel="Om innhentingen"><p>Tidspunkter sammenlignes på starttid, virksomheter på navn og andre rader på hva de gjelder. Tomme felt i filen endrer ingenting. Er en virksomhet koblet til en salgsmulighet, hentes ikke status, ansvarlig og neste steg fra filen. Det tas en sikkerhetskopi før endringene lagres.</p></Metode>
      </form>
    </Panel>}
  </>;
}

const TALLORD = ['', 'Én', 'To', 'Tre', 'Fire', 'Fem', 'Seks', 'Syv', 'Åtte', 'Ni', 'Ti'];
export function Arendalsuka({ under }: { under: string }) {
  const { d } = useIntern();
  const [r, setR] = useState<Rediger | null>(null);
  const [koble, setKoble] = useState<Kobles | null>(null);
  const [salg, setSalg] = useState<{ v: Virksomhet; m: Salgsmulighet } | null>(null);
  const a = d.arendalsuka, n = dagerTil(d.idag, START), program = under !== 'huset' && under !== 'budsjett', mal = a ? summer(a).mal : 0;
  return (
    <div className="wi-arendal">
      <div className="wi-hode"><div><h1>Arendalsuka 2027</h1><p className="dempet">16.–20. august 2027{n > 0 ? `, om ${n} ${n === 1 ? 'dag' : 'dager'}` : d.idag <= SLUTT ? ', pågår nå' : ''}</p></div>{a && d.administrator && <HentInn finnes={a} />}</div>
      {program && <section className="wi-onsdag"><div><h2>Onsdag 18. august – Lille Andevinge</h2><p>WA leier lokalet denne onsdagen.{mal > 0 && ` ${TALLORD[mal] || mal} ${mal === 1 ? 'arrangementstid' : 'arrangementstider'} skal selges.`}</p></div><Dokumenter /></section>}
      {!a ? <div className="wi-tom-dreiebok"><p>Dreieboken er ikke hentet inn.</p>{d.administrator && <HentInn />}</div>
        : under === 'huset' ? <Huset a={a} /> : under === 'budsjett' ? <Budsjett a={a} rediger={setR} /> : <Program a={a} rediger={setR} koble={setKoble} salg={setSalg} />}
      {a?.endret && <p className="dempet liten-tekst">Sist endret {datoKort(a.endret)}{a.endretAv && a.endretAv !== 'Ukjent' ? ` av ${hvem(a.endretAv, a.endretInnlogget)}` : ''}</p>}
      {r && <RadPanel r={r} lukk={() => setR(null)} koble={setKoble} salg={setSalg} />}
      {koble && a && <KoblePanel {...koble} a={a} lukk={() => setKoble(null)} />}
      {salg && <MulighetPanel v={salg.v} m={salg.m} lukk={() => setSalg(null)} />}
    </div>
  );
}

const TYPE: Record<Tidstype, { navn: string; farge: string }> = { ledig: { navn: 'Til salgs', farge: '#1F7A52' }, tilbud: { navn: 'Reservert', farge: '#8A6100' }, booket: { navn: 'Booket', farge: '#14573A' }, ikke: { navn: 'Ikke til salgs', farge: '#6F6B62' } };
/** Virksomheten og salgsmuligheten en rad i dreieboken er koblet til i det felles registeret. */
function useKobling() {
  const { d } = useIntern();
  return (r: { virksomhet?: string; mulighet?: string }) => { const m = r.mulighet ? d.muligheter.find((x) => x.id === r.mulighet) : undefined; return { m, v: m && d.virksomheter.find((x) => hoererTil(x, m.virksomhet)) }; };
}

/** Velg hvilke arrangementstider som inngår i salgsmålet. Bare tider som endres, lagres. */
function MaalPanel({ a, lukk }: { a: Dreiebok; lukk: () => void }) {
  const { lagre } = useIntern();
  const tider = a.tider.filter((t) => t.status !== 'Ikke til salgs' && !(tidstype(t) === 'ikke' && t.salgsmaal === undefined));
  const [valgt, setValgt] = useState(() => tider.filter(iMaalet).map((t) => t.id));
  return (
    <Panel tittel="Tider i salgsmålet" lukk={lukk}>
      <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'salgsmaal', tider: Object.fromEntries(tider.map((t) => [t.id, valgt.includes(t.id)])) })).ok) lukk(); }}>
        <fieldset className="wi-maalvalg"><legend className="skjult-tekst">Arrangementstider</legend>{tider.map((t) => <label key={t.id} className="bryter"><input type="checkbox" checked={valgt.includes(t.id)} onChange={(e) => setValgt(e.target.checked ? [...valgt, t.id] : valgt.filter((x) => x !== t.id))} /> Kl. {klokke(t.start)}–{klokke(t.slutt)}<span className="dempet">{tidstype(t) !== 'ledig' && t.hvem ? t.hvem : TYPE[tidstype(t)].navn}</span></label>)}</fieldset>
        <Handling />
      </form>
    </Panel>
  );
}
/** Salgsmålet for onsdagen: én del per arrangementstid, og beløpene ved siden av. */
function Salgsstatus({ a }: { a: Dreiebok }) {
  const [velg, setVelg] = useState(false), uregistrert = a.tider.some((t) => t.salgsmaal === undefined && iMaalet(t));
  const s = summer(a), igjen = s.mal - s.malSolgt - s.malReservert;
  const kobling = useKobling(), uavklart = a.tider.filter((t) => tidstype(t) === 'booket' && t.pris == null);
  const hvem = [...new Set(uavklart.map((t) => (t.annetOmrade ? t.annetOmrade : kobling(t).m?.ansvarlig || t.ansvarlig || 'mangler ansvarlig')))], avklarer = `Avklares av: ${hvem.join(', ')}`;
  const deler = [...Array(s.malSolgt).fill('booket'), ...Array(s.malReservert).fill('tilbud'), ...Array(igjen).fill('ledig')];
  return (
    <section className="wi-salgsstatus" aria-label="Salgsstatus">
      <div className="maal"><p><b>{s.malSolgt} av {s.mal}</b> tider solgt{s.malReservert > 0 && `, ${s.malReservert} reservert`}</p>
        <div className="bar" role="progressbar" aria-label="Solgte arrangementstider" aria-valuemin={0} aria-valuemax={s.mal} aria-valuenow={s.malSolgt}>{deler.map((x, i) => <i key={i} className={`t-${x}`} />)}</div>
        <p className="maal-info">{uregistrert && <span className="wi-uavklart">Salgsmålet er ikke bekreftet for alle tidene. </span>}<button type="button" className="lenkeknapp" onClick={() => setVelg(true)}>Velg tider i salgsmålet</button></p></div>
      <dl><div><dt>Verdi av tider til salgs</dt><dd>{kr(s.ledigVerdi)}</dd></div><div><dt>Bekreftet omsetning</dt><dd>{kr(s.bekreftet)}</dd></div><div><dt>Booket uten avklart pris</dt><dd>{s.tiderUtenPris}{s.tiderUtenPris > 0 && <small>{avklarer}</small>}</dd></div></dl>
      {velg && <MaalPanel a={a} lukk={() => setVelg(false)} />}
    </section>
  );
}

const RedigerKnapp = ({ navn, onClick }: { navn: string; onClick: () => void }) => <button type="button" className="wi-rediger" aria-label={navn} title="Rediger" onClick={onClick}><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden><path d="M4 20l1-4L16.5 4.5l3 3L8 19l-4 1zM14 7l3 3" /></svg></button>;
type Kobles = { liste: 'tider' | 'muligheter'; rad: Tid | AMulighet };

function Program({ a, rediger, koble, salg }: { a: Dreiebok; rediger: (r: Rediger) => void; koble: (k: Kobles) => void; salg: (s: { v: Virksomhet; m: Salgsmulighet }) => void }) {
  const { d } = useIntern(), kobling = useKobling();
  return (
    <>
      <Salgsstatus a={a} />
      <div className="wi-salgsdag">
        <Seksjon tittel="Dagsprogram">
          <table className="pa-tabell wi-tabell wi-dagsplan"><thead><tr><th>Klokkeslett</th><th>Virksomhet/status</th><th>Ansvarlig</th><th className="tall">Pris</th><th><span className="skjult-tekst">Rediger</span></th></tr></thead>
            <tbody>{a.tider.map((t) => { const x = tidstype(t), utenfor = x !== 'ikke' && !iMaalet(t) && <span className="dempet liten-tekst wi-linje">Utenfor målet</span>, { m, v } = kobling(t), kl = `${klokke(t.start)}–${klokke(t.slutt)}`, hvem = x === 'ledig' ? undefined : t.hvem, ansvarlig = m?.ansvarlig || t.ansvarlig, apne = () => rediger({ liste: 'tider', tittel: `Kl. ${kl}`, rad: t as unknown as Record<string, unknown> }); return (
              <tr key={t.id} className={`t-${x}`} onClick={(e) => { if (!(e.target as HTMLElement).closest('a, button')) apne(); }}>
                <td className="kl">{kl}</td>
                <td className="bryt">{hvem ? <span className="wi-navn"><VLogo v={v || { navn: hvem, logo: t.logo }} str={26} /><span><b>{v ? <a href={til('kunder', 'profil', v.id)}>{hvem}</a> : hvem}</b><span className="wi-linje liten-tekst">{TYPE[x].navn}{(x === 'booket' || x === 'tilbud') && !t.annetOmrade && <span className="kun-smal">{ansvarlig ? `, ${ansvarlig}` : ', mangler ansvarlig'}</span>}</span>{utenfor}</span></span> : <><span className="status">{TYPE[x].navn}</span>{utenfor}</>}</td>
                <td className="ansv">{(x === 'booket' || x === 'tilbud') && !t.annetOmrade && (ansvarlig ? <Person t={ansvarlig} /> : <span className="uavklart">Mangler</span>)}</td>
                <td className="tall">{t.pris != null && x !== 'ikke' ? kr(t.pris) : x === 'booket' || x === 'tilbud' ? <span className="uavklart">Ikke avklart</span> : ''}</td>
                <td><RedigerKnapp navn={`Rediger kl. ${kl}`} onClick={apne} /></td>
              </tr>); })}</tbody></table>
        </Seksjon>
        <Seksjon tittel="Pitchliste" hoyre={<button className="lenkeknapp" onClick={() => rediger({ liste: 'muligheter', tittel: 'Ny på pitchlisten', rad: {} })}>Legg til</button>}>
          {a.muligheter.length ? <table className="pa-tabell wi-tabell wi-pitch"><thead><tr><th>Virksomhet og tema</th><th>Ansvarlig</th><th>Salgsfase</th><th>Neste steg</th><th>Oppfølging</th><th><span className="skjult-tekst">Rediger</span></th></tr></thead>
            <tbody>{a.muligheter.map((r) => { const { m, v } = kobling(r), steg = m ? m.nesteSteg : r.nesteSteg, folges = m ? m.nesteDato : r.nesteDato, ansvarlig = m ? m.ansvarlig : r.ansvarlig;
              const fase = !m ? <Status s={r.status} /> : m.status === 'apen' ? <Merke tekst={FASE_NAVN[m.fase]} farge={FASE_FARGE[m.fase]} /> : <Merke tekst={MULIGHET_STATUS[m.status]} farge={STATUSFARGE[m.status]} />; return <tr key={r.id}>
              <td className="bryt virk"><span className="wi-navn"><VLogo v={v || { navn: r.hvem, logo: r.logo }} str={30} /><span><b>{v ? <a href={til('kunder', 'profil', v.id)}>{r.hvem}</a> : r.hvem}</b>{r.tema && <span className="wi-linje liten-tekst">{r.tema}</span>}</span></span></td>
              <td className="ansv">{!r.annetOmrade && ansvarlig && <Person t={ansvarlig} />}</td>
              <td className="fase">{r.annetOmrade ? <span className="dempet">Følges opp i {r.annetOmrade}</span> : <button type="button" className="wi-fase" aria-label={m && v ? `Oppdater salget til ${r.hvem}` : `Legg ${r.hvem} i salgsprosessen`} title={m && v ? 'Oppdater salget' : 'Legg i salgsprosessen'} onClick={() => (m && v ? salg({ v, m }) : koble({ liste: 'muligheter', rad: r }))}>{fase}</button>}</td>
              <td className="bryt steg">{steg}</td>
              <td className={`dato${folges && folges < d.idag ? ' wi-rod' : ''}`}>{folges && datoKort(folges)}</td>
              <td className="red"><RedigerKnapp navn={`Rediger ${r.hvem}`} onClick={() => rediger({ liste: 'muligheter', tittel: r.hvem, rad: r as unknown as Record<string, unknown> })} /></td></tr>; })}</tbody></table> : <Tomt>Ingen virksomheter på pitchlisten.</Tomt>}
        </Seksjon>
      </div>
      <Metode tittel="Om tallene"><p>Salgsmålet er arrangementstidene som er valgt. Er det ikke registrert på en tid, teller den når den starter før kl. {klokke(KVELD)} og er lagt ut med pris, reservert eller booket. Reservert betyr at tilbud er sendt. En tid uten pris og booking vises som «Ikke til salgs».</p>
        <p>Verdien av tider til salgs er listeprisene for tider som verken er reservert eller booket. Bekreftet omsetning er bookede tider og andre bekreftede oppdrag med avklart pris. Bookinger uten avklart pris er ikke med i omsetningen.</p>
        <p>Når en virksomhet er lagt i salgsprosessen, hentes ansvarlig, salgsfase, neste steg og oppfølgingsdato fra Kunder og salg. Status og pris på bookede tider oppdaterer salgsmuligheten.</p></Metode>
    </>
  );
}

/** Finner virksomheten i det felles registeret og oppretter eller velger salgsmuligheten. Finnes virksomheten fra før, brukes den. */
function KoblePanel({ liste, rad, a, lukk }: { liste: 'tider' | 'muligheter'; rad: Tid | AMulighet; a: Dreiebok; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const [q, setQ] = useState(rad.hvem || '');
  const [treff, setTreff] = useState<Treff[] | null>(null);
  const [valgt, setValgt] = useState<{ v?: Virksomhet; t?: Treff } | null>(null);
  const [sektor, setSektor] = useState<string>(''), [mulighet, setMulighet] = useState('');
  const s = q.trim().toLowerCase();
  const kjente = s.length < 2 ? [] : d.virksomheter.filter((v) => v.navn.toLowerCase().includes(s) || (kortNavn(v.navn) && kortNavn(v.navn) === kortNavn(s))).slice(0, 6);
  useEffect(() => {
    if (s.length < 2) { setTreff([]); return; }
    let av = false;
    const t = setTimeout(() => fetch(`/api/intern?sok=${encodeURIComponent(s)}`).then((r) => r.json()).then((x) => { if (!av) setTreff(x.treff || []); }).catch(() => { if (!av) setTreff([]); }), 250);
    return () => { av = true; clearTimeout(t); };
  }, [s]);
  const andre = (treff || []).filter((t) => !d.virksomheter.some((v) => (t.orgnr ? v.orgnr === t.orgnr : v.navn.toLowerCase() === t.navn.toLowerCase())));
  const velg = (x: { v?: Virksomhet; t?: Treff }) => {
    const omr = x.v ? x.v.deler.map((y) => y.sektor as string) : Object.keys(x.t!.nokler).filter((y) => y !== 'pa');
    const apne = x.v ? muligheterFor(d, x.v).filter((m) => m.status === 'apen') : [];
    const brukt = new Set([...a.tider, ...a.muligheter].map((r) => r.mulighet));
    setValgt(x); setSektor(omr.length === 1 ? omr[0] : !omr.length && d.sektorer.includes('annet') ? 'annet' : d.sektorer.length === 1 ? d.sektorer[0] : ''); setMulighet(apne.find((m) => brukt.has(m.id))?.id || '');
  };
  const apne = valgt?.v ? muligheterFor(d, valgt.v).filter((m) => m.status === 'apen') : [];
  const navn = valgt?.v?.navn || valgt?.t?.navn;
  return (
    <Panel tittel={`Legg ${rad.hvem} i salgsprosessen`} lukk={lukk}>
      {!valgt ? <>
        <Felt etikett="Virksomhet i det felles registeret"><input autoFocus value={q} onChange={(e) => setQ(e.target.value)} /></Felt>
        {!treff ? <p className="dempet"><span className="spinner" /> Søker …</p> : <ul className="reg-treff">
          {kjente.map((v) => <li key={v.id}><button type="button" onClick={() => velg({ v })}><span className="wi-navn"><VLogo v={v} str={24} />{v.navn}</span><span className="wi-merker"><StatusMerke v={v} /></span></button></li>)}
          {andre.map((t) => <li key={(t.orgnr || '') + t.navn}><button type="button" onClick={() => velg({ t })}><span className="wi-navn"><VLogo v={t} str={24} />{t.navn}</span><span className="dempet liten-tekst">{t.orgnr}</span></button></li>)}
          {s.length > 1 && !kjente.some((v) => v.navn.toLowerCase() === s) && <li><button type="button" onClick={() => velg({ t: { navn: q.trim(), nokler: {} } })}><span>Opprett «{q.trim()}» uten org.nr.</span></button></li>}
        </ul>}
      </> : (
        <form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'arendalKobling', liste, id: rad.id, virksomhet: valgt.v?.id, orgnr: valgt.t?.orgnr, navn: valgt.t?.navn, sektor, mulighet: mulighet || undefined })).ok) lukk(); }}>
          <div className="reg-valgt"><span className="wi-navn"><VLogo v={valgt.v || valgt.t!} str={24} /><b>{navn}</b> <span className="dempet liten-tekst">{valgt.v ? 'Registrert fra før' : valgt.t?.orgnr}</span></span><button type="button" className="lenkeknapp" onClick={() => setValgt(null)}>Bytt</button></div>
          <div className="wi-skjema">
            <Felt etikett="Fagområde"><select required value={sektor} onChange={(e) => setSektor(e.target.value)}><option value="">Velg</option>{d.sektorer.map((x) => <option key={x} value={x}>{sektorInfo(x)!.navn}</option>)}</select></Felt>
            {apne.length > 0 && <Felt etikett="Salgsmulighet"><select value={mulighet} onChange={(e) => setMulighet(e.target.value)}><option value="">Opprett ny</option>{apne.map((m) => <option key={m.id} value={m.id}>{m.navn}</option>)}</select></Felt>}
          </div>
          <p className="dempet liten-tekst">{valgt.v ? '' : 'Virksomheten legges til i Kunder og salg. '}{mulighet ? 'Raden kobles til salgsmuligheten.' : 'Ansvarlig, status, neste steg og oppfølgingsdato følger med til den nye salgsmuligheten.'}</p>
          <Handling tekst="Legg i salgsprosessen" />
        </form>)}
    </Panel>
  );
}

const DOKUMENT = [{ type: 'presentasjon', navn: 'Salgspresentasjon' }, { type: 'plan', navn: 'Intern plan' }] as const;
/** Lenkene ligger i Ressurser. De to faste dokumentene står alltid øverst, også når lenken mangler. */
function Dokumenter() {
  const { d } = useIntern();
  const [r, setR] = useState<Partial<Ressurs> | null>(null);
  const l = d.ressurser.filter((x) => x.kategori === 'arendalsuka'), andre = l.filter((x) => !x.type);
  return (
    <nav className="wi-dokumenter" aria-label="Dokumenter">
      {DOKUMENT.map((x) => { const treff = l.filter((y) => y.type === x.type); return treff.length ? treff.map((y) => <span key={y.id}><a href={y.url} target="_blank" rel="noreferrer"><Ikon navn="dokument" str={16} /> {y.tittel}</a><button className="lenkeknapp" aria-label={`Rediger ${y.tittel}`} onClick={() => setR(y)}>Rediger</button></span>)
        : <span key={x.type} className="tom"><Ikon navn="dokument" str={16} /> {x.navn}<button className="lenkeknapp" aria-label={`Legg til ${x.navn.toLowerCase()}`} onClick={() => setR({ kategori: 'arendalsuka', type: x.type, tittel: x.navn })}>Legg til</button></span>; })}
      {andre.map((y) => <span key={y.id}><a href={y.url} target="_blank" rel="noreferrer"><Ikon navn={y.mappe ? 'koffert' : 'dokument'} str={16} /> {y.tittel}</a></span>)}
      <a href={til('ressurser', 'arendalsuka')}>Alle dokumenter</a>
      {r && <RessursPanel r={r} lukk={() => setR(null)} />}
    </nav>
  );
}

function Huset({ a }: { a: Dreiebok }) {
  const { lagre, lagrer } = useIntern();
  const [r, setR] = useState<{ id: string; hva: string; dager: string[] } | null>(null);
  return (
    <>
      <Seksjon tittel="Deltakelse og overnatting" hoyre={a.avreise && <span className="dempet">Avreise kl. {klokke(a.avreise)}</span>}>
        <div className="tabell-rull"><table className="pa-tabell wi-tabell wi-netter"><thead><tr><th>Hvem</th>{NETTER.map((n) => <th key={n}>{n}</th>)}</tr></thead>
          <tbody>{a.overnatting.map((o) => <tr key={o.id}><td><Person t={o.hvem} /></td>{NETTER.map((n) => <td key={n}><input type="checkbox" disabled={lagrer} aria-label={`${o.hvem}, ${n.toLowerCase()}`} checked={o.netter.includes(n)} onChange={(e) => lagre({ type: 'dreiebokRad', liste: 'overnatting', id: o.id, rad: { netter: e.target.checked ? [...o.netter, n] : o.netter.filter((x) => x !== n) } })} /></td>)}</tr>)}
            <tr><td><b>Antall</b></td>{NETTER.map((n) => <td key={n}><b>{a.overnatting.filter((o) => o.netter.includes(n)).length}</b></td>)}</tr></tbody></table></div>
      </Seksjon>
      {a.rom.length > 0 && <Seksjon tittel="Soverom"><ul className="wi-liste">{a.rom.map((x) => <li key={x}>{x}</li>)}</ul></Seksjon>}
      <Seksjon tittel="Program i huset">
        <div className="tabell-rull"><table className="pa-tabell wi-tabell wi-husprogram"><thead><tr><th>Når</th>{DAGER.map((x) => <th key={x}>{x}</th>)}<th><span className="skjult-tekst">Rediger</span></th></tr></thead>
          <tbody>{a.huset.map((h) => <tr key={h.id}><td><b>{h.hva}</b></td>{DAGER.map((x, i) => <td key={x} className="bryt">{h.dager[i] || <span className="dempet">–</span>}</td>)}<td><button className="lenkeknapp" aria-label={`Rediger ${h.hva}`} onClick={() => setR({ ...h })}>Rediger</button></td></tr>)}</tbody></table></div>
      </Seksjon>
      {r && <Panel tittel={r.hva} lukk={() => setR(null)}><form className="reg-skjema" onSubmit={async (e) => { e.preventDefault(); if ((await lagre({ type: 'dreiebokRad', liste: 'huset', id: r.id, rad: { dager: r.dager } })).ok) setR(null); }}>
        <div className="wi-skjema">{DAGER.map((x, i) => <Felt key={x} etikett={x} bred><input value={r.dager[i]} onChange={(e) => setR({ ...r, dager: r.dager.map((y, j) => (j === i ? e.target.value : y)) })} /></Felt>)}</div><Handling /></form></Panel>}
    </>
  );
}

function Budsjett({ a, rediger }: { a: Dreiebok; rediger: (r: Rediger) => void }) {
  const s = summer(a), harUtgifter = s.utenBelop < a.utgifter.length;
  const rad = (liste: Rediger['liste'], x: { hva: string }) => <button className="lenkeknapp" aria-label={`Rediger ${x.hva}`} onClick={() => rediger({ liste, tittel: x.hva, rad: x as unknown as Record<string, unknown> })}>Rediger</button>;
  const res = (n: number) => (harUtgifter ? kr(n).replace(/^-/, '−') : <span className="dempet">Mangler utgifter</span>);
  const merk = (mangler: boolean) => mangler && <span className="wi-uavklart liten-tekst wi-linje">Ufullstendig</span>;
  const n = (antall: number, en: string, flere: string) => antall > 0 && `${antall} ${antall === 1 ? en : flere}`;
  const hull = [n(s.utenPris, 'booking uten pris', 'bookinger uten pris'), n(s.altUtenPris - s.utenPris, 'annen inntekt uten pris', 'andre inntekter uten pris'), n(s.utenBelop, 'utgift uten beløp', 'utgifter uten beløp'), !a.utgifter.length && 'ingen utgifter er registrert', n(s.riggUten, 'linje i teknisk rigg uten pris eller antall', 'linjer i teknisk rigg uten pris eller antall')].filter(Boolean);
  return (
    <>
      <Seksjon tittel="Resultat">
        <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th></th><th className="tall">Bekreftet nå</th><th className="tall">Hvis alt blir solgt</th></tr></thead><tbody>
          <tr><td>Inntekter</td><td className="tall">{kr(s.bekreftet)}{merk(s.utenPris > 0)}</td><td className="tall">{kr(s.altSolgt)}{merk(s.altUtenPris > 0)}</td></tr>
          <tr><td>Utgifter{s.utenBelop > 0 && <span className="dempet liten-tekst"> ({s.utenBelop} av {a.utgifter.length} uten beløp)</span>}</td>{[0, 1].map((i) => <td key={i} className="tall">{harUtgifter ? kr(s.utgifter) : belop()}{merk(harUtgifter && s.utenBelop > 0)}</td>)}</tr>
          <tr><td><b>Resultat</b></td><td className="tall"><b>{res(s.bekreftet - s.utgifter)}</b>{merk(harUtgifter && s.utenPris + s.utenBelop > 0)}</td><td className="tall"><b>{res(s.altSolgt - s.utgifter)}</b>{merk(harUtgifter && s.altUtenPris + s.utenBelop > 0)}</td></tr>
        </tbody></table></div>
        {hull.length > 0 && <p className="merknad">Beregningen er ufullstendig: {hull.join(', ')}.</p>}
        {s.rigg > 0 && <p className="dempet liten-tekst">Teknisk rigg på {kr(s.rigg)}{s.riggUten > 0 && ' så langt'} er ikke med i utgiftene.</p>}
      </Seksjon>
      <Seksjon tittel="Utgifter" hoyre={<button className="lenkeknapp" onClick={() => rediger({ liste: 'utgifter', tittel: 'Ny utgift', rad: {} })}>Legg til</button>}>
        <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Hva</th><th className="k-bred">Type</th><th>Status</th><th className="k-bred">Fakturadato</th><th className="tall">Beløp</th><th><span className="skjult-tekst">Rediger</span></th></tr></thead>
          <tbody>{a.utgifter.map((x) => <tr key={x.id}><td><b>{x.hva}</b></td><td className="k-bred">{x.type}</td><td><Status s={x.status} /></td><td className="k-bred">{datoKort(x.dato)}</td><td className="tall">{belop(x.belop)}</td><td>{rad('utgifter', x)}</td></tr>)}</tbody></table></div>
      </Seksjon>
      <Seksjon tittel="Inntekter" hoyre={<button className="lenkeknapp" onClick={() => rediger({ liste: 'inntekter', tittel: 'Nytt oppdrag', rad: {} })}>Legg til oppdrag</button>}>
        <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Hva</th><th>Hvem</th><th>Status</th><th className="tall">Beløp</th><th><span className="skjult-tekst">Rediger</span></th></tr></thead>
          <tbody>{a.tider.filter((t) => t.pris != null || t.hvem).map((t) => <tr key={t.id}><td>Lille Andevinge kl. {klokke(t.start)}–{klokke(t.slutt)}</td><td>{t.hvem}</td><td><Status s={t.status} /></td><td className="tall">{belop(t.pris)}</td><td>{rad('tider', { ...t, hva: `Kl. ${klokke(t.start)}–${klokke(t.slutt)}` })}</td></tr>)}
            {a.inntekter.map((x) => <tr key={x.id}><td>{x.hva}</td><td>{x.hvem}</td><td><Status s={x.status} /></td><td className="tall">{belop(x.belop)}</td><td>{rad('inntekter', x)}</td></tr>)}</tbody></table></div>
      </Seksjon>
      <Seksjon tittel="Teknisk rigg" hoyre={<button className="lenkeknapp" onClick={() => rediger({ liste: 'rigg', tittel: 'Nytt utstyr', rad: {} })}>Legg til</button>}>
        <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Hva</th><th className="tall">Pris per enhet</th><th className="tall">Antall</th><th className="tall k-bred">Dager eller timer</th><th className="tall">Totalt</th><th><span className="skjult-tekst">Rediger</span></th></tr></thead>
          <tbody>{a.rigg.map((x) => <tr key={x.id}><td><b>{x.hva}</b></td><td className="tall">{belop(x.pris)}</td><td className="tall">{x.antall}</td><td className="tall k-bred">{x.dager}</td><td className="tall">{belop(riggSum(x))}</td><td>{rad('rigg', x)}</td></tr>)}</tbody></table></div>
      </Seksjon>
      <Metode tittel="Om tallene"><p>Bekreftet inntekt er tider og oppdrag med status «Bekreftet» eller «Kontrakt signert». Tider uten pris er ikke med i summene. Teknisk rigg regnes ut for seg og legges ikke automatisk til utgiftene.</p></Metode>
    </>
  );
}
