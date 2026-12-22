'use client';
// Byrået denne uken: status på tvers av fagområdene. Alle sammendrag lenker til visningen de bygger på.
import { useEffect, useState } from 'react';
import { Seksjon, Stat } from '../felles';
import { Ikon, IkonFlis } from '../Ikon';
import { Metode } from '../Metode';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import { INTERN_SEKTORER, type Radgiver } from '@/lib/intern/typer';
import type { Forslag, SakKort } from '@/lib/intern/politikk';
import { OPPGAVE_FARGE, OPPGAVE_NAVN } from '../visninger/ks/felles';
import { VLogo } from './Kunder';
import { sakSti, useForslag } from './Salg';
import { plussDager, samlet, ukenr } from '@/lib/intern/kapasitet';
import { apneTilbud, dagerTil, datoKort, finnR, frister, FRIST_STIL, ga, kr, moterI, muligheterFor, oppgaveFor, omDager, Person, PIPELINE, salgslinjer, pst, Soyle, til, Tomt, useIntern, useMeg } from './felles';

export function FristListe({ liste, idag }: { liste: ReturnType<typeof frister>; idag: string }) {
  return (
    <ul className="wi-frister">
      {liste.map((f, i) => { const n = dagerTil(idag, f.dato); const s = FRIST_STIL[f.type]; return (
        <li key={i}><a href={f.href}>
          <IkonFlis ikon={s.ikon} farge={s.farge} str={32} />
          <span className="wi-frist-tekst"><span className="wi-type" style={{ color: s.farge }}>{f.type}</span><b>{f.hva}</b>{f.kunde && <span className="dempet liten-tekst">{f.kunde}</span>}</span>
          <span className="wi-frist-hvem">{f.hvem && <Person t={f.hvem} />}</span>
          <span className={`wi-frist-dato${n < 0 ? ' over' : ''}`}><b>{omDager(n)}</b><span className="dempet liten-tekst">{datoKort(f.dato)}</span></span>
        </a></li>); })}
    </ul>
  );
}

export function Oversikt() {
  const { d } = useIntern();
  const meg = useMeg();
  const [alle, setAlle] = useState(false);
  const kunder = d.virksomheter.filter((v) => v.status === 'kunde');
  const linjer = salgslinjer(d), tilbud = apneTilbud(d);
  const verdi = tilbud.reduce((a, x) => a + (x.verdi || 0), 0), utenVerdi = tilbud.filter((x) => x.verdi == null).length;
  const moter = moterI(d, d.uker[0], plussDager(d.uker[0], 6));
  const registrert = d.kapasitet.filter((k) => k.registrert).length;
  const na = samlet(d.kapasitet, 0);
  const min = finnR(d.radgivere, meg);
  const fr = frister(d);
  const UKE = ['Denne uken', 'Neste uke', 'Om to uker', 'Om tre uker'];
  return (
    <>
      <div className="wi-hode"><div><p className="eyebrow">Uke {ukenr(d.idag)}</p><h1>Byrået denne uken</h1></div></div>
      <div className="stats kompakt">
        <Stat tall={kunder.length} etikett="Aktive kunder" stil={{ ikon: 'koffert', farge: '#1F7A52' }} onClick={() => ga('kunder', 'register', 'kunde')} />
        <Stat tall={tilbud.length} etikett="Åpne tilbud" hint={verdi ? `${kr(verdi)}${utenVerdi ? `, ${utenVerdi} uten verdi` : ''}` : undefined} stil={{ ikon: 'dokument', farge: '#7A4FB0' }} onClick={() => ga('prosjekter', 'tilbud')} />
        <Stat tall={moter.length} etikett="Kundemøter denne uken" stil={{ ikon: 'kalender', farge: '#A35714' }} onClick={() => ga('kunder', 'moter')} />
        <Stat tall={pst(na)} etikett="Planlagt kapasitet" hint={registrert ? `${registrert} av ${d.radgivere.length} rådgivere registrert` : 'Ikke registrert'} stil={{ ikon: 'graf', farge: '#22709E' }} onClick={() => ga('kapasitet')} />
      </div>

      <Seksjon tittel="Fagområder" stil={{ ikon: 'mal', farge: '#5B4B8A' }}>
        <div className="wi-omrader">
          {INTERN_SEKTORER.map((s) => {
            const har = d.sektorer.includes(s.id);
            const l = d.virksomheter.flatMap((v) => v.deler.filter((x) => x.sektor === s.id));
            const n = l.filter((x) => x.status === 'kunde').length, p = l.filter((x) => x.fase && PIPELINE.includes(x.fase)).length;
            return (
              <a key={s.id} className="wi-omrade" style={{ borderTopColor: s.farge }} href={har ? s.sti : `/login?til=${s.id}`}>
                <IkonFlis ikon={s.ikon} farge={s.farge} str={40} />
                <span><b>{s.navn}</b><span className="dempet">{s.om}</span></span>
                <span className="wi-omrade-tall">{har ? `${n} ${n === 1 ? 'kunde' : 'kunder'} · ${p} i salgsprosess` : 'Krever innlogging'}</span>
                <span className="wi-apne" style={{ background: har ? s.farge : undefined }}>{har ? `Åpne ${s.navn}` : 'Logg inn'}<span aria-hidden="true">→</span></span>
              </a>);
          })}
        </div>
      </Seksjon>

      <div className="rutenett-2">
        <Seksjon tittel="Salg" stil={{ ikon: 'vekst', farge: '#1F7A52' }} hoyre={<a href={til('kunder', 'salg')}>Salgsprosessen</a>}>
          <ul className="wi-trinn">
            {PIPELINE.map((f) => { const l = linjer.filter((v) => v.fase === f); const maks = Math.max(1, ...PIPELINE.map((x) => linjer.filter((v) => v.fase === x).length)); return (
              <li key={f}><a href={til('kunder', 'salg')}><span>{FASE_NAVN[f]}</span><span className="wi-spor"><span className="wi-fyll" style={{ width: `${(l.length / maks) * 100}%`, background: FASE_FARGE[f] }} /></span><b>{l.length}</b></a></li>); })}
          </ul>
        </Seksjon>
        <Seksjon tittel="Kapasitet" stil={{ ikon: 'graf', farge: '#22709E' }} hoyre={<a href={til('kapasitet')}>Alle rådgivere</a>}>
          {registrert ? <ul className="wi-trinn">
            {d.uker.map((u, i) => <li key={u}><a href={til('kapasitet')}><span>{UKE[i]}</span><Soyle andel={samlet(d.kapasitet, i)} etikett={UKE[i]} /></a></li>)}
          </ul> : <Tomt>Kapasiteten vises når oppdrag med timer er lagt inn under <a href={til('prosjekter')}>Prosjekter</a>.</Tomt>}
        </Seksjon>
      </div>

      {min && <MineOppgaver r={min} fr={fr} />}
      <div className="rutenett-2">
        <NyeMuligheter />
        <KundeNytt />
      </div>

      <Seksjon tittel="Frister, møter og leveranser" stil={{ ikon: 'klokke', farge: '#B23A2A' }}>
        {fr.length ? <>
          <FristListe liste={alle ? fr : fr.slice(0, 6)} idag={d.idag} />
          {fr.length > 6 && <button className="lenkeknapp" onClick={() => setAlle(!alle)}>{alle ? 'Vis færre' : `Vis alle ${fr.length}`}</button>}
        </> : <Tomt>Ingen frister de neste tre ukene.</Tomt>}
      </Seksjon>
      <Metode tittel="Om tallene">
        <p>Kunder, salg og møter hentes fra kunderegistrene i fagområdene du er logget inn på. En virksomhet telles én gang, også når den står i flere fagområder. Under fagområdene telles den i hvert av dem.</p>
        <p>Åpne tilbud er salgsmuligheter og virksomheter i fasen «Tilbud sendt» eller med kommende tilbudsfrist. Kapasitet er planlagte timer på oppdragene delt på tilgjengelig arbeidstid, uten helligdager og fravær. Rådgivere uten registrert arbeidstid eller oppdrag er ikke med i prosenten.</p>
        <p>Frister gjelder de neste tre ukene. Leveranser og oppfølginger som er passert, blir stående i 30 dager.</p>
      </Metode>
    </>
  );
}

/** Det rådgiveren selv skal gjøre: egne frister, og egne virksomheter som trenger oppfølging uten at det er satt dato. */
function MineOppgaver({ r, fr }: { r: Radgiver; fr: ReturnType<typeof frister> }) {
  const { d } = useIntern();
  const [alle, setAlle] = useState(false);
  const erMin = (t?: string) => finnR(d.radgivere, t)?.id === r.id;
  const egne = fr.filter((f) => erMin(f.hvem));
  const uten = d.virksomheter.filter((v) => v.ansvarlige.some(erMin) && !egne.some((f) => f.href === til('kunder', 'profil', v.id)))
    .map((v) => ({ v, o: oppgaveFor(v, d.idag) })).filter((x) => x.o).sort((a, b) => a.o!.prio - b.o!.prio);
  const n = egne.length + uten.length, vis = alle ? 99 : 3;
  const apne = d.virksomheter.flatMap((v) => muligheterFor(d, v)).filter((m) => m.status === 'apen' && erMin(m.ansvarlig)).length;
  return (
    <Seksjon tittel="Mine oppgaver" stil={{ ikon: 'person', farge: '#22709E' }} hoyre={<span className="seksjon-handlinger">{apne > 0 && <a href={til('kunder', 'muligheter')}>{apne} {apne === 1 ? 'åpen salgsmulighet' : 'åpne salgsmuligheter'}</a>}<a href={til('kapasitet', 'radgivere', r.id)}>Min profil</a></span>}>
      {n ? <>
        {egne.length > 0 && <FristListe liste={egne.slice(0, vis)} idag={d.idag} />}
        {uten.length > 0 && <ul className="wi-frister">{uten.slice(0, vis).map(({ v, o }) => <li key={v.id}><a href={til('kunder', 'profil', v.id)}><VLogo v={v} str={32} /><span className="wi-frist-tekst"><span className="wi-type" style={{ color: OPPGAVE_FARGE[o!.type] }}>{OPPGAVE_NAVN[o!.type]}</span><b>{v.navn}</b><span className="dempet liten-tekst">{o!.tekst}</span></span></a></li>)}</ul>}
        {(egne.length > 3 || uten.length > 3) && <button className="lenkeknapp" onClick={() => setAlle(!alle)}>{alle ? 'Vis færre' : `Vis alle ${n}`}</button>}
      </> : <Tomt>Ingen oppgaver nå.</Tomt>}
    </Seksjon>
  );
}

const venter = <p className="dempet"><span className="spinner" /> Henter …</p>, feilet = <p className="dempet">Kunne ikke hente opplysningene. Last siden på nytt.</p>;
const utenTilgang = <Tomt>Vises når du er logget inn på WA Public Affairs eller WA Maritim.</Tomt>;
function NyeMuligheter() {
  const { svar, feil } = useForslag('');
  return (
    <Seksjon tittel="Nye salgsmuligheter" stil={{ ikon: 'mal', farge: '#7A4FB0' }} hoyre={<a href={til('kunder', 'muligheter', 'nye')}>{svar?.antall ? `Alle ${svar.antall}` : 'Alle'}</a>}>
      {feil ? feilet : !svar ? venter : !svar.tilgang ? utenTilgang : svar.liste.length ? <ul className="wi-liste">{enPerSak(svar.liste).slice(0, 4).map(({ f, flere }) => <li key={f.id}><a className="wi-navn" href={til('kunder', 'profil', f.orgnr)}><VLogo v={f} str={24} /><b>{f.navn}</b></a><span className="dempet liten-tekst">{f.sak.tittel}{flere > 0 && `. Gjelder også ${flere} ${flere === 1 ? 'annen virksomhet' : 'andre virksomheter'}.`}</span></li>)}</ul> : <Tomt>Ingen nye forslag.</Tomt>}
    </Seksjon>
  );
}
/** Samme sak gir ofte flere forslag. Forsiden viser den første virksomheten og hvor mange saken ellers gjelder. */
function enPerSak(l: Forslag[]) {
  const per = new Map<string, { f: Forslag; flere: number }>();
  for (const f of l) { const x = per.get(f.sak.id); if (x) x.flere++; else per.set(f.sak.id, { f, flere: 0 }); }
  return [...per.values()];
}
function KundeNytt() {
  const { d } = useIntern();
  const [s, setS] = useState<{ tilgang: boolean; liste: { sak: SakKort; kunder: { id: string; navn: string; logo?: string }[] }[] } | null | undefined>(undefined);
  useEffect(() => { let av = false; fetch('/api/intern/forslag?del=kunder').then((r) => (r.ok ? r.json() : null)).then((x) => { if (!av) setS(x); }).catch(() => { if (!av) setS(null); }); return () => { av = true; }; }, []);
  return (
    <Seksjon tittel="Nytt for kundene" stil={{ ikon: 'varsel', farge: '#C2410C' }} hoyre={<span className="dempet liten-tekst">Siste 30 dager</span>}>
      {s === undefined ? venter : s === null ? feilet : !s.tilgang ? utenTilgang : s.liste.length ? <ul className="wi-liste">{s.liste.slice(0, 4).map((x) => <li key={x.sak.id}><a href={sakSti(d.sektorer, x.sak.id)}><b>{x.sak.tittel}</b></a><span className="wi-merker liten-tekst">{x.kunder.slice(0, 3).map((k) => <a key={k.id} className="wi-navn" href={til('kunder', 'profil', k.id)}><VLogo v={k} str={18} />{k.navn}</a>)}{x.kunder.length > 3 && <span className="dempet">og {x.kunder.length - 3} til</span>}</span></li>)}</ul> : <Tomt>Ingen politiske saker for kundene i perioden.</Tomt>}
    </Seksjon>
  );
}
