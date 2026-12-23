'use client';
// Arendalsuka: dreieboken med tider på Lille Andevinge, muligheter, huset og budsjettet. Hentes inn fra Excel og redigeres her.
import { useRef, useState, type FormEvent } from 'react';
import { Seksjon } from '../felles';
import { Metode } from '../Metode';
import { DAGER, erSolgt, lesDreiebok, MULIGHET_STATUSER, NETTER, PAKKER, riggSum, START, SLUTT, summer, TID_STATUS, UTGIFT_STATUS, type DListe, type Dreiebok } from '@/lib/intern/arendalsuka';
import { dagerTil, datoKort, Felt, Handling, kr, Merke, Panel, Person, PersonValg, til, Tomt, useIntern } from './felles';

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
  const { lagre } = useIntern();
  const [f, setF] = useState<Record<string, string>>(() => Object.fromEntries(FELT[r.liste].map((x) => [x.n, r.rad[x.n] == null ? '' : String(r.rad[x.n])])));
  const id = r.rad.id as string | undefined;
  const send = async (e: FormEvent) => { e.preventDefault(); if ((await lagre({ type: 'dreiebokRad', liste: r.liste, id, rad: f })).ok) lukk(); };
  return (
    <Panel tittel={r.tittel} lukk={lukk}>
      <form className="reg-skjema" onSubmit={send}>
        <div className="wi-skjema">{FELT[r.liste].map((x) => { const p = { required: x.krav, value: f[x.n], onChange: (e: { target: { value: string } }) => setF({ ...f, [x.n]: e.target.value }) }; return (
          <Felt key={x.n} etikett={x.navn} bred={x.bred}>
            {x.type === 'person' ? <PersonValg som="navn" verdi={f[x.n]} sett={(v) => setF({ ...f, [x.n]: v })} />
              : x.valg ? <select {...p}>{!x.krav && <option value="">Ikke satt</option>}{[...x.valg, ...(f[x.n] && !x.valg.includes(f[x.n]) ? [f[x.n]] : [])].map((v) => <option key={v}>{v}</option>)}</select>
              : x.type === 'lang' ? <textarea rows={3} {...p} />
              : <input {...p} type={x.type === 'dato' ? 'date' : x.type === 'url' ? 'url' : x.type === 'tall' ? 'number' : 'text'} min={x.type === 'tall' ? 0 : undefined} step={x.type === 'tall' ? 'any' : undefined} />}
          </Felt>); })}</div>
        <Handling>{id && r.liste !== 'tider' && <button type="button" className="lenkeknapp" onClick={async () => { if (confirm(`Slette «${r.rad.hvem && r.liste === 'muligheter' ? r.rad.hvem : r.rad.hva}»?`) && (await lagre({ type: 'dreiebokRad', liste: r.liste, id, slett: true })).ok) lukk(); }}>Slett</button>}</Handling>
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
      if (finnes && !confirm('Erstatte dreieboken på siden med innholdet i filen? Endringer som er gjort her, blir borte.')) return;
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
      {!a ? <div className="wi-tom-dreiebok"><p>Dreieboken er ikke hentet inn.</p><HentInn /></div>
        : under === 'huset' ? <Huset a={a} /> : under === 'budsjett' ? <Budsjett a={a} rediger={setR} /> : <Program a={a} rediger={setR} />}
      {under !== 'huset' && under !== 'budsjett' && <Dokumenter />}
      {a?.endret && <p className="dempet liten-tekst">Sist endret {datoKort(a.endret)}{a.endretAv && a.endretAv !== 'Ukjent' ? ` av ${a.endretAv}` : ''}</p>}
      {r && <RadPanel r={r} lukk={() => setR(null)} />}
    </div>
  );
}

function Program({ a, rediger }: { a: Dreiebok; rediger: (r: Rediger) => void }) {
  const { d } = useIntern();
  const s = summer(a);
  const profil = (navn: string) => d.virksomheter.find((v) => kortNavn(v.navn) === kortNavn(navn))?.id;
  const tall = [{ navn: 'Ledige tider', hint: `av ${s.tilSalgs} til salgs`, tall: s.ledige, h: 'program' }, { navn: 'Tilbud sendt', tall: s.tilbud, h: 'program' }, { navn: 'Solgt', tall: kr(s.solgt), h: 'budsjett', hint: s.solgtUtenPris ? `${s.solgtUtenPris} booket uten avklart pris` : undefined }, { navn: 'Gjenstår å selge', tall: kr(s.gjenstar), h: 'budsjett' }];
  return (
    <>
      <div className="wi-nokkel wi-nokkel-kr">{tall.map((x) => <a key={x.navn} href={til('arendalsuka', x.h)}><b>{x.tall}</b><span>{x.navn}{x.hint && <small>{x.hint}</small>}</span></a>)}</div>
      <Seksjon tittel="Lille Andevinge" hoyre={<span className="dempet">Onsdag 18. august</span>}>
        <ul className="wi-tider">{a.tider.map((t) => (
          <li key={t.id} className={t.status === 'Ledig' ? 'ledig' : erSolgt(t.status) ? 'solgt' : 'tilbud'} style={{ '--st': FARGE[t.status] } as React.CSSProperties}>
            <button onClick={() => rediger({ liste: 'tider', tittel: `Kl. ${klokke(t.start)}–${klokke(t.slutt)}`, rad: t as unknown as Record<string, unknown> })} aria-label={`Rediger kl. ${klokke(t.start)}–${klokke(t.slutt)}`}>
              <span className="kl">{klokke(t.start)}–{klokke(t.slutt)}</span>
              <span className="hva">{t.hvem && <b>{t.hvem}</b>}{t.pakke && <span className="dempet liten-tekst">{t.pakke}</span>}{t.notat && <span className="dempet liten-tekst">{t.notat}</span>}</span>
              <span className="hvem">{t.ansvarlig && <Person t={t.ansvarlig} />}</span>
              <span className="pris">{t.pris != null && kr(t.pris)}</span>
              <Status s={t.status} />
            </button>
            {t.lenke && <a className="liten-tekst" href={t.lenke} target="_blank" rel="noreferrer">Åpne lenken</a>}
          </li>))}</ul>
      </Seksjon>
      <Seksjon tittel="Muligheter" hoyre={<button className="lenkeknapp" onClick={() => rediger({ liste: 'muligheter', tittel: 'Ny mulighet', rad: {} })}>Legg til</button>}>
        {a.muligheter.length ? <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Hvem</th><th>Forslag til tema</th><th className="k-bred">Ansvarlig</th><th className="k-bred">Pakke</th><th>Status</th><th className="k-bred">Neste steg</th><th><span className="skjult-tekst">Rediger</span></th></tr></thead>
          <tbody>{a.muligheter.map((m) => { const p = profil(m.hvem); return <tr key={m.id}><td>{p ? <a href={til('kunder', 'profil', p)}><b>{m.hvem}</b></a> : <b>{m.hvem}</b>}</td><td className="bryt">{m.tema}</td><td className="k-bred"><Person t={m.ansvarlig} /></td><td className="k-bred">{m.pakke || ''}</td><td><Status s={m.status} /></td><td className="bryt k-bred">{m.nesteSteg}</td><td><button className="lenkeknapp" aria-label={`Rediger ${m.hvem}`} onClick={() => rediger({ liste: 'muligheter', tittel: m.hvem, rad: m as unknown as Record<string, unknown> })}>Rediger</button></td></tr>; })}</tbody></table></div> : <Tomt>Ingen muligheter er lagt inn.</Tomt>}
      </Seksjon>
    </>
  );
}

function Dokumenter() {
  const { d } = useIntern();
  const l = d.ressurser.filter((r) => r.kategori === 'arendalsuka');
  return <Seksjon tittel="Dokumenter" hoyre={<a href={til('ressurser', 'arendalsuka')}>Legg til lenke</a>}>{l.length ? <ul className="wi-liste">{l.map((r) => <li key={r.id}><a href={r.url} target="_blank" rel="noreferrer">{r.tittel}</a></li>)}</ul> : <Tomt>Ingen lenker ennå.</Tomt>}</Seksjon>;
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
