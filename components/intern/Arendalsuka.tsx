'use client';
// Arendalsuka: dreieboken med tider på Lille Andevinge, muligheter, huset og budsjettet. Hentes inn fra Excel og redigeres her.
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Seksjon } from '../felles';
import { Metode } from '../Metode';
import { DAGER, lesDreiebok, MULIGHET_STATUSER, NETTER, PAKKER, riggSum, START, SLUTT, summer, TID_STATUS, tidstype, UTGIFT_STATUS, type AMulighet, type DListe, type Dreiebok, type Tid, type Tidstype } from '@/lib/intern/arendalsuka';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import { hoererTil, MULIGHET_STATUS, sektorInfo, type Ressurs, type Salgsmulighet, type Virksomhet } from '@/lib/intern/typer';
import { Ikon } from '../Ikon';
import { VLogo, type Treff } from './Kunder';
import { RessursPanel } from './Ressurser';
import { MulighetPanel, STATUSFARGE } from './Salg';
import { dagerTil, datoKort, Felt, Handling, kr, Merke, muligheterFor, Panel, Person, PersonValg, StatusMerke, til, Tomt, useIntern } from './felles';

const FARGE: Record<string, string> = { Ledig: '#8A6100', 'Tilbud sendt': '#22709E', Bekreftet: '#1F7A52', 'Kontrakt signert': '#14573A', Kontaktet: '#22709E', 'Ikke kontaktet': '#6F6B62', Nei: '#6F6B62', 'Venter bekreftelse': '#8A6100', Tidligfase: '#6F6B62' };
const Status = ({ s }: { s?: string }) => (s ? <Merke tekst={s} farge={FARGE[s] || '#6F6B62'} /> : <span className="dempet">Ikke satt</span>);
const klokke = (t: string) => t.replace(':', '.');
const belop = (n?: number) => (n == null ? <span className="dempet">Ikke ført</span> : kr(n));
const kortNavn = (n: string) => n.toLowerCase().replace(/\b(as|asa|norge|norway)\b/g, '').replace(/[^a-zæøå0-9]/g, '');

type Skjemafelt = { n: string; navn: string; type?: 'tall' | 'person' | 'dato' | 'url' | 'lang'; valg?: string[]; krav?: boolean; bred?: boolean };
const FELT: Record<Exclude<DListe, 'overnatting' | 'huset'>, Skjemafelt[]> = {
  tider: [{ n: 'hvem', navn: 'Hvem', bred: true }, { n: 'status', navn: 'Status', valg: TID_STATUS, krav: true }, { n: 'pakke', navn: 'Pakke', valg: PAKKER }, { n: 'ansvarlig', navn: 'Ansvarlig', type: 'person' }, { n: 'pris', navn: 'Pris i kroner', type: 'tall' }, { n: 'lenke', navn: 'Lenke', type: 'url', bred: true }, { n: 'notat', navn: 'Notat', type: 'lang', bred: true }],
  muligheter: [{ n: 'hvem', navn: 'Hvem', krav: true, bred: true }, { n: 'tema', navn: 'Forslag til tema', bred: true }, { n: 'status', navn: 'Status', valg: MULIGHET_STATUSER }, { n: 'ansvarlig', navn: 'Ansvarlig', type: 'person' }, { n: 'pakke', navn: 'Pakke', valg: PAKKER, bred: true }, { n: 'nesteSteg', navn: 'Neste steg', bred: true }],
  utgifter: [{ n: 'hva', navn: 'Hva', krav: true, bred: true }, { n: 'type', navn: 'Type' }, { n: 'belop', navn: 'Beløp i kroner', type: 'tall' }, { n: 'status', navn: 'Status', valg: UTGIFT_STATUS }, { n: 'dato', navn: 'Fakturadato', type: 'dato' }, { n: 'hvem', navn: 'Hvem' }, { n: 'ansvarlig', navn: 'Ansvarlig', type: 'person' }, { n: 'beskrivelse', navn: 'Beskrivelse', type: 'lang', bred: true }],
  inntekter: [{ n: 'hva', navn: 'Hva', krav: true, bred: true }, { n: 'hvem', navn: 'Hvem' }, { n: 'belop', navn: 'Beløp i kroner', type: 'tall' }, { n: 'status', navn: 'Status', valg: TID_STATUS.slice(1) }, { n: 'dato', navn: 'Fakturadato', type: 'dato' }, { n: 'ansvarlig', navn: 'Ansvarlig', type: 'person' }, { n: 'beskrivelse', navn: 'Beskrivelse', type: 'lang', bred: true }],
  rigg: [{ n: 'hva', navn: 'Hva', krav: true, bred: true }, { n: 'pris', navn: 'Pris per enhet', type: 'tall' }, { n: 'antall', navn: 'Antall', type: 'tall' }, { n: 'dager', navn: 'Dager eller timer', type: 'tall' }],
};
type Rediger = { liste: keyof typeof FELT; tittel: string; rad: Record<string, unknown> };

function RadPanel({ r, lukk }: { r: Rediger; lukk: () => void }) {
  const { d, lagre } = useIntern();
  const koblet = !!r.rad.mulighet || !!r.rad.annetOmrade, tid = r.liste === 'tider', pitch = tid && !koblet ? d.arendalsuka?.muligheter.filter((x) => !x.annetOmrade) || [] : [];
  // Er raden i salgsprosessen, registreres virksomhet, ansvarlig, status og neste steg på salgsmuligheten
  const felter = FELT[r.liste].filter((x) => !koblet || !(tid ? ['hvem', 'ansvarlig'] : ['hvem', 'ansvarlig', 'status', 'nesteSteg']).includes(x.n));
  const [fraPitch, setFraPitch] = useState('');
  const [f, setF] = useState<Record<string, string>>(() => Object.fromEntries(felter.map((x) => [x.n, r.rad[x.n] == null ? '' : String(r.rad[x.n])])));
  const id = r.rad.id as string | undefined;
  const send = async (e: FormEvent) => { e.preventDefault(); if ((await lagre({ type: 'dreiebokRad', liste: r.liste, id, rad: f, pitch: fraPitch || undefined })).ok) lukk(); };
  return (
    <Panel tittel={r.tittel} lukk={lukk}>
      <form className="reg-skjema" onSubmit={send}>
        {koblet && <p className="dempet liten-tekst">{r.rad.annetOmrade ? `Følges opp i ${r.rad.annetOmrade}.` : tid ? 'Status og pris oppdaterer salgsmuligheten.' : 'Ansvarlig, status og neste steg registreres på salgsmuligheten.'}</p>}
        <div className="wi-skjema">{pitch.length > 0 && <Felt etikett="Fra pitchlisten" bred><select value={fraPitch} onChange={(e) => { const x = pitch.find((y) => y.id === e.target.value); setFraPitch(e.target.value); if (x) setF({ ...f, hvem: x.hvem, pakke: f.pakke || x.pakke || '', ansvarlig: f.ansvarlig || x.ansvarlig || '', status: f.status === 'Ledig' ? 'Tilbud sendt' : f.status }); }}><option value="">Ikke valgt</option>{pitch.map((x) => <option key={x.id} value={x.id}>{x.hvem}</option>)}</select></Felt>}{felter.map((x) => { const p = { required: x.krav, value: f[x.n], onChange: (e: { target: { value: string } }) => { if (x.n === 'hvem') setFraPitch(''); setF({ ...f, [x.n]: e.target.value }); } }; return (
          <Felt key={x.n} etikett={x.navn} bred={x.bred}>
            {x.type === 'person' ? <PersonValg som="navn" verdi={f[x.n]} sett={(v) => setF({ ...f, [x.n]: v })} />
              : x.valg ? <select {...p}>{!x.krav && <option value="">Ikke satt</option>}{[...x.valg, ...(f[x.n] && !x.valg.includes(f[x.n]) ? [f[x.n]] : [])].map((v) => <option key={v}>{v}</option>)}</select>
              : x.type === 'lang' ? <textarea rows={3} {...p} />
              : <input {...p} type={x.type === 'dato' ? 'date' : x.type === 'url' ? 'url' : x.type === 'tall' ? 'number' : 'text'} min={x.type === 'tall' ? 0 : undefined} step={x.type === 'tall' ? 'any' : undefined} />}
          </Felt>); })}</div>
        <Handling>{!!r.rad.mulighet && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm('Fjerne koblingen til salgsprosessen? Kunden og salgsmuligheten blir liggende i Kunder og salg.') && (await lagre({ type: 'arendalKobling', liste: r.liste, id, fjern: true })).ok) lukk(); }}>Fjern koblingen</button>}{id && r.liste !== 'tider' && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm(`Slette «${r.rad.hvem && r.liste === 'muligheter' ? r.rad.hvem : r.rad.hva}»?`) && (await lagre({ type: 'dreiebokRad', liste: r.liste, id, slett: true })).ok) lukk(); }}>Slett</button>}</Handling>
      </form>
    </Panel>
  );
}

function HentInn({ finnes }: { finnes?: Dreiebok }) {
  const { lagre, settFeil, lagrer } = useIntern();
  const fil = useRef<HTMLInputElement>(null);
  const les = async (f?: File) => {
    if (!f) return;
    try {
      const { default: JSZip } = await import('jszip');
      const zip = await JSZip.loadAsync(f).catch(() => { throw new Error('Kunne ikke lese filen. Velg dreieboken som Excel-fil (.xlsx).'); });
      const dreiebok = await lesDreiebok(zip);
      if (finnes && !confirm('Erstatte dreieboken på siden med innholdet i filen? Endringer som er gjort i dreieboken her, blir borte. Koblinger til salgsprosessen beholdes for virksomheter som også står i filen.')) return;
      await lagre({ type: 'dreiebok', dreiebok });
    } catch (e) { settFeil((e as Error).message); }
    finally { if (fil.current) fil.current.value = ''; }
  };
  return <><input ref={fil} type="file" accept=".xlsx" hidden aria-label="Dreiebok som Excel-fil" onChange={(e) => les(e.target.files?.[0])} /><button className={finnes ? 'knapp knapp-lys' : 'knapp'} disabled={lagrer} onClick={() => fil.current?.click()}>{lagrer ? 'Lagrer …' : finnes ? 'Hent inn på nytt' : 'Hent inn dreiebok'}</button></>;
}

export function Arendalsuka({ under }: { under: string }) {
  const { d } = useIntern();
  const [r, setR] = useState<Rediger | null>(null);
  const a = d.arendalsuka, n = dagerTil(d.idag, START);
  return (
    <div className="wi-arendal">
      <div className="wi-hode"><div><h1>Arendalsuka 2027</h1><p className="dempet">16.–20. august 2027{n > 0 ? `, om ${n} ${n === 1 ? 'dag' : 'dager'}` : d.idag <= SLUTT ? ', pågår nå' : ''}</p></div>{a && <HentInn finnes={a} />}</div>
      {under !== 'huset' && under !== 'budsjett' && <Dokumenter />}
      {!a ? <div className="wi-tom-dreiebok"><p>Dreieboken er ikke hentet inn.</p><HentInn /></div>
        : under === 'huset' ? <Huset a={a} /> : under === 'budsjett' ? <Budsjett a={a} rediger={setR} /> : <Program a={a} rediger={setR} />}
      {a?.endret && <p className="dempet liten-tekst">Sist endret {datoKort(a.endret)}{a.endretAv && a.endretAv !== 'Ukjent' ? ` av ${a.endretAv}` : ''}</p>}
      {r && <RadPanel r={r} lukk={() => setR(null)} />}
    </div>
  );
}

const TYPE: Record<Tidstype, { navn: string; farge: string }> = { ledig: { navn: 'Ledig', farge: '#1F7A52' }, tilbud: { navn: 'Tilbud sendt', farge: '#22709E' }, booket: { navn: 'Bekreftet booking', farge: '#14573A' }, ikke: { navn: 'Ikke til salgs', farge: '#6F6B62' } };
/** Virksomheten og salgsmuligheten en rad i dreieboken er koblet til i det felles registeret. */
function useKobling() {
  const { d } = useIntern();
  return (r: { virksomhet?: string; mulighet?: string }) => { const m = r.mulighet ? d.muligheter.find((x) => x.id === r.mulighet) : undefined; return { m, v: m && d.virksomheter.find((x) => hoererTil(x, m.virksomhet)) }; };
}

function Program({ a, rediger }: { a: Dreiebok; rediger: (r: Rediger) => void }) {
  const s = summer(a), kobling = useKobling();
  const [koble, setKoble] = useState<{ liste: 'tider' | 'muligheter'; rad: Tid | AMulighet } | null>(null);
  const [salg, setSalg] = useState<{ v: Virksomhet; m: Salgsmulighet } | null>(null);
  const antall: Record<Tidstype, number> = { ledig: s.ledige, tilbud: s.tilbud, booket: s.booket, ikke: s.ikkeTilSalgs };
  const tall = [
    { navn: 'Ledige tider', tall: s.ledige, h: 'program' }, { navn: 'Verdi av ledige tider', tall: kr(s.ledigVerdi), h: 'program' },
    { navn: 'Bekreftet omsetning', tall: kr(s.bekreftet), h: 'budsjett' }, { navn: 'Booket, pris ikke avklart', tall: s.utenPris, h: 'budsjett' },
  ];
  return (
    <>
      <div className="wi-nokkel wi-nokkel-kr">{tall.map((x) => <a key={x.navn} href={til('arendalsuka', x.h)}><b>{x.tall}</b><span>{x.navn}</span></a>)}</div>
      <Seksjon tittel="Lille Andevinge" hoyre={<span className="dempet">Onsdag 18. august</span>}>
        <p className="wi-tegn wi-tidstegn">{(Object.keys(TYPE) as Tidstype[]).filter((t) => t !== 'tilbud' || antall.tilbud).map((t) => <span key={t}><i className={t} />{TYPE[t].navn} ({antall[t]})</span>)}</p>
        <ul className="wi-tider">{a.tider.map((t) => { const x = tidstype(t), { m, v } = kobling(t), kl = `${klokke(t.start)}–${klokke(t.slutt)}`; return (
          <li key={t.id} className={x}>
            <button className="flate" onClick={() => rediger({ liste: 'tider', tittel: `Kl. ${kl}`, rad: t as unknown as Record<string, unknown> })} aria-label={`Rediger kl. ${kl}`}>
              <span className="kl">{kl}</span>
              <span className="type">{x === 'booket' ? t.status : TYPE[x].navn}</span>
              {t.hvem ? <span className="hva">{v && <VLogo v={v} str={28} />}<b>{t.hvem}</b></span> : x === 'ledig' && <span className="hva"><b>{kr(t.pris)}</b></span>}
              {t.hvem && x !== 'ikke' && <span className="pris">{t.pris != null ? kr(t.pris) : 'Pris ikke avklart'}</span>}
              {t.pakke && <span className="om">{t.pakke}</span>}
              {t.notat && <span className="om">{t.notat}</span>}
              {(m?.ansvarlig || t.ansvarlig) && <span className="hvem"><Person t={m?.ansvarlig || t.ansvarlig} /></span>}
            </button>
            {(t.lenke || v || t.annetOmrade || (t.hvem && !m)) && <p className="mer">{v && <a href={til('kunder', 'profil', v.id)}>Profil</a>}{t.lenke && <a href={t.lenke} target="_blank" rel="noreferrer">Åpne lenken</a>}{t.annetOmrade ? <span>Følges opp i {t.annetOmrade}</span> : t.hvem && !m && <button className="lenkeknapp" aria-label={`Legg ${t.hvem} i salgsprosessen`} onClick={() => setKoble({ liste: 'tider', rad: t })}>Legg i salgsprosessen</button>}</p>}
          </li>); })}</ul>
      </Seksjon>
      <Seksjon tittel="Pitchliste Arendalsuka" hoyre={<button className="lenkeknapp" onClick={() => rediger({ liste: 'muligheter', tittel: 'Ny på pitchlisten', rad: {} })}>Legg til</button>}>
        {a.muligheter.length ? <div className="tabell-rull"><table className="pa-tabell wi-tabell wi-pitch"><thead><tr><th>Virksomhet</th><th className="k-bred">Forslag til tema</th><th className="k-bred">Ansvarlig</th><th>Status</th><th className="k-bred">Neste steg</th><th><span className="skjult-tekst">Handlinger</span></th></tr></thead>
          <tbody>{a.muligheter.map((r) => { const { m, v } = kobling(r), steg = m ? m.nesteSteg : r.nesteSteg; return <tr key={r.id}>
            <td className="bryt"><span className="wi-navn">{v && <VLogo v={v} />}{v ? <a href={til('kunder', 'profil', v.id)}><b>{r.hvem}</b></a> : <b>{r.hvem}</b>}</span></td>
            <td className="bryt k-bred">{r.tema}{r.pakke && <span className="dempet liten-tekst wi-linje">{r.pakke}</span>}</td>
            <td className="k-bred">{r.annetOmrade ? '' : <Person t={m ? m.ansvarlig : r.ansvarlig} />}</td>
            <td>{r.annetOmrade ? <span className="dempet">Følges opp i {r.annetOmrade}</span> : !m ? <Status s={r.status} /> : m.status === 'apen' ? <Merke tekst={FASE_NAVN[m.fase]} farge={FASE_FARGE[m.fase]} /> : <Merke tekst={MULIGHET_STATUS[m.status]} farge={STATUSFARGE[m.status]} />}</td>
            <td className="bryt k-bred">{steg}{m?.nesteDato && <span className="dempet liten-tekst wi-linje">{datoKort(m.nesteDato)}</span>}</td>
            <td><span className="wi-handlinger">{m && v ? <button className="lenkeknapp" aria-label={`Oppdater salget til ${r.hvem}`} onClick={() => setSalg({ v, m })}>Oppdater salg</button> : !r.annetOmrade && <button className="lenkeknapp" aria-label={`Legg ${r.hvem} i salgsprosessen`} onClick={() => setKoble({ liste: 'muligheter', rad: r })}>Legg i salgsprosessen</button>}<button className="lenkeknapp" aria-label={`Rediger ${r.hvem}`} onClick={() => rediger({ liste: 'muligheter', tittel: r.hvem, rad: r as unknown as Record<string, unknown> })}>Rediger</button></span></td></tr>; })}</tbody></table></div> : <Tomt>Ingen virksomheter på pitchlisten.</Tomt>}
      </Seksjon>
      {koble && <KoblePanel {...koble} a={a} lukk={() => setKoble(null)} />}
      {salg && <MulighetPanel v={salg.v} m={salg.m} lukk={() => setSalg(null)} />}
      <Metode tittel="Om tallene"><p>Tider med pris er lagt ut for salg. En tid uten pris og booking vises som «Ikke til salgs». Verdien av ledige tider er listeprisene for dem som ikke er booket eller har fått tilbud. Bekreftet omsetning er bookede tider og andre bekreftede oppdrag med avklart pris.</p>
        <p>Når en rad er lagt i salgsprosessen, hentes ansvarlig, status og neste steg fra salgsmuligheten i Kunder og salg. Status og pris på bookede tider oppdaterer salgsmuligheten.</p></Metode>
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
    setValgt(x); setSektor(omr.length === 1 ? omr[0] : d.sektorer.length === 1 ? d.sektorer[0] : ''); setMulighet(apne.find((m) => brukt.has(m.id))?.id || '');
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
          <p className="dempet liten-tekst">{valgt.v ? '' : 'Virksomheten legges til i Kunder og salg. '}{mulighet ? 'Raden kobles til salgsmuligheten.' : 'Ansvarlig, status og neste steg følger med til den nye salgsmuligheten.'}</p>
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
      {DOKUMENT.map((x) => { const treff = l.filter((y) => y.type === x.type); return treff.length ? treff.map((y) => <span key={y.id}><a href={y.url} target="_blank" rel="noreferrer"><Ikon navn="dokument" str={16} /> {y.tittel}</a><button className="lenkeknapp" aria-label={`Rediger lenken til ${y.tittel}`} onClick={() => setR(y)}>Rediger</button></span>)
        : <span key={x.type} className="tom"><Ikon navn="dokument" str={16} /> {x.navn}<button className="lenkeknapp" aria-label={`Legg til lenke til ${x.navn.toLowerCase()}`} onClick={() => setR({ kategori: 'arendalsuka', type: x.type, tittel: x.navn })}>Legg til lenke</button></span>; })}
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
      <Seksjon tittel="Overnatting" hoyre={a.avreise && <span className="dempet">Avreise kl. {klokke(a.avreise)}</span>}>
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
  return (
    <>
      <Seksjon tittel="Resultat">
        <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th></th><th className="tall">Bekreftet nå</th><th className="tall">Hvis alt blir solgt</th></tr></thead><tbody>
          <tr><td>Inntekter</td><td className="tall">{kr(s.bekreftet)}</td><td className="tall">{kr(s.altSolgt)}</td></tr>
          <tr><td>Utgifter{s.utenBelop > 0 && <span className="dempet liten-tekst"> ({s.utenBelop} av {a.utgifter.length} uten beløp)</span>}</td>{[0, 1].map((i) => <td key={i} className="tall">{harUtgifter ? kr(s.utgifter) : belop()}</td>)}</tr>
          <tr><td><b>Resultat</b></td><td className="tall"><b>{res(s.bekreftet - s.utgifter)}</b></td><td className="tall"><b>{res(s.altSolgt - s.utgifter)}</b></td></tr>
        </tbody></table></div>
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
