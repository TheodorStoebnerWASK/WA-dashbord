'use client';
// Byrået denne uken: status på tvers av dashbordene.
import { useState } from 'react';
import { Seksjon, Segment, Stat } from '../felles';
import { Ikon, IkonFlis } from '../Ikon';
import { Metode } from '../Metode';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import { INTERN_SEKTORER } from '@/lib/intern/typer';
import { plussDager, samlet, ukenr } from '@/lib/intern/kapasitet';
import { dagerTil, datoKort, finnR, frister, FRIST_STIL, ga, kr, moterI, omDager, Person, PIPELINE, pst, Soyle, til, Tomt, useIntern, useMeg } from './felles';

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
  const [hvem, setHvem] = useState<'alle' | 'mine'>('alle');
  const [alle, setAlle] = useState(false);
  const kunder = d.virksomheter.filter((v) => v.status === 'kunde');
  const tilbud = d.virksomheter.filter((v) => v.fase === 'tilbud');
  const verdi = tilbud.reduce((a, v) => a + (v.tilbudsverdi || 0), 0), utenVerdi = tilbud.filter((v) => v.tilbudsverdi == null).length;
  const moter = moterI(d, d.uker[0], plussDager(d.uker[0], 6));
  const registrert = d.kapasitet.filter((k) => k.registrert).length;
  const na = samlet(d.kapasitet, 0);
  const min = finnR(d.radgivere, meg);
  const fr = frister(d).filter((f) => hvem === 'alle' || (min && finnR(d.radgivere, f.hvem)?.id === min.id));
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

      <Seksjon tittel="Satsingsområder" stil={{ ikon: 'mal', farge: '#5B4B8A' }}>
        <div className="wi-omrader">
          {INTERN_SEKTORER.map((s) => {
            const har = d.sektorer.includes(s.id);
            const l = d.virksomheter.flatMap((v) => v.deler.filter((x) => x.sektor === s.id));
            const n = l.filter((x) => x.status === 'kunde').length, p = l.filter((x) => x.fase && PIPELINE.includes(x.fase)).length;
            return (
              <a key={s.id} className="wi-omrade" style={{ borderTopColor: s.farge }} href={har ? s.sti : `/login?til=${s.id}`}>
                <IkonFlis ikon={s.ikon} farge={s.farge} str={40} />
                <span><b>{s.navn}</b><span className="dempet">{s.om}</span></span>
                <span className="wi-omrade-tall">{har ? `${n} ${n === 1 ? 'kunde' : 'kunder'} · ${p} i salgsprosess` : 'Logg inn'}</span>
              </a>);
          })}
        </div>
      </Seksjon>

      <div className="rutenett-2">
        <Seksjon tittel="Salg" stil={{ ikon: 'vekst', farge: '#1F7A52' }} hoyre={<a href={til('kunder', 'salg')}>Salgsprosessen</a>}>
          <ul className="wi-trinn">
            {PIPELINE.map((f) => { const l = d.virksomheter.filter((v) => v.fase === f); const maks = Math.max(1, ...PIPELINE.map((x) => d.virksomheter.filter((v) => v.fase === x).length)); return (
              <li key={f}><a href={til('kunder', 'salg')}><span>{FASE_NAVN[f]}</span><span className="wi-spor"><span className="wi-fyll" style={{ width: `${(l.length / maks) * 100}%`, background: FASE_FARGE[f] }} /></span><b>{l.length}</b></a></li>); })}
          </ul>
        </Seksjon>
        <Seksjon tittel="Kapasitet" stil={{ ikon: 'graf', farge: '#22709E' }} hoyre={<a href={til('kapasitet')}>Alle rådgivere</a>}>
          {registrert ? <ul className="wi-trinn">
            {d.uker.map((u, i) => <li key={u}><a href={til('kapasitet')}><span>{UKE[i]}</span><Soyle andel={samlet(d.kapasitet, i)} etikett={UKE[i]} /></a></li>)}
          </ul> : <Tomt>Kapasiteten vises når oppdrag med timer er lagt inn under <a href={til('prosjekter')}>Prosjekter</a>.</Tomt>}
        </Seksjon>
      </div>

      <Seksjon tittel="Kommende frister" stil={{ ikon: 'klokke', farge: '#B23A2A' }} hoyre={min && <Segment etikett="Hvem" verdi={hvem} sett={setHvem} valg={[{ id: 'alle', navn: 'Alle' }, { id: 'mine', navn: 'Mine' }]} />}>
        {fr.length ? <>
          <FristListe liste={alle ? fr : fr.slice(0, 8)} idag={d.idag} />
          {fr.length > 8 && <button className="lenkeknapp" onClick={() => setAlle(!alle)}>{alle ? 'Vis færre' : `Vis alle ${fr.length}`}</button>}
        </> : <Tomt>Ingen frister de neste tre ukene.</Tomt>}
      </Seksjon>
      <Metode tittel="Om tallene">
        <p>Kunder, salg og møter hentes fra kunderegistrene i dashbordene du er logget inn på. En virksomhet telles én gang, også når den står i flere dashbord. Under satsingsområdene telles den i hvert av dem.</p>
        <p>Åpne tilbud er virksomheter i fasen «Tilbud sendt». Kapasitet er planlagte timer på oppdragene delt på tilgjengelig arbeidstid, uten helligdager og fravær. Rådgivere uten registrert arbeidstid eller oppdrag er ikke med i prosenten.</p>
        <p>Frister gjelder de neste tre ukene. Leveranser og oppfølginger som er passert, blir stående i 30 dager.</p>
      </Metode>
    </>
  );
}
