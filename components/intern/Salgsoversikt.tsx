// Kunder og salg › Salgsoversikt: salgsarbeidet i de fire fagdashbordene samlet. Tallene telles med de samme reglene som i
// fagdashbordene (lib/salgsregler.ts), og åpner den filtrerte listen der. Selve salgsarbeidet gjøres i fagdashbordet.
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Seksjon } from '../felles';
import { Metode } from '../Metode';
import { OPPGAVE_FARGE, OPPGAVE_NAVN } from '../visninger/ks/felles';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import type { Oppgave, Utvalg } from '@/lib/salgsregler';
import { ALLE_OMRADER, INTERN_SEKTORER, MULIGHET_STATUS, sektorInfo, type Del, type InternSektor, type Salgsmulighet, type Virksomhet } from '@/lib/intern/typer';
import { apneTilbud, datoKort, dobleTilbud, Dekning, finnR, kr, lenkeI, lenkeUtvalg, Merke, moterI, muligheterFor, PIPELINE, Person, SektorMerke, til, Tomt, useIntern, type Salgslinje } from './felles';
import { MulighetPanel, STATUSFARGE } from './Salg';
import { TilbudPanel, useFilter, VLogo } from './Kunder';

const MAKS = 10;
const Navn = ({ v, under }: { v: Virksomhet; under?: string }) => <span className="wi-navn"><VLogo v={v} str={24} /><span><a href={til('kunder', 'profil', v.id)}>{v.navn}</a>{under && <span className="dempet liten-tekst wi-linje">{under}</span>}</span></span>;
function Mer<T>({ alle, vis }: { alle: T[]; vis: (l: T[]) => ReactNode }) {
  const [apen, setApen] = useState(false);
  return <>{vis(apen ? alle : alle.slice(0, MAKS))}{alle.length > MAKS && <button className="lenkeknapp" onClick={() => setApen(!apen)}>{apen ? 'Vis færre' : `Vis alle ${alle.length}`}</button>}</>;
}

/** Adressen er «område~del». Delen er «tilbud», «moter», «oppfolging» eller «muligheter», og siden ruller dit. */
export function Salgsoversikt({ start }: { start: string }) {
  const { d } = useIntern();
  const [omrade, del = ''] = start.split('~');
  const f = useFilter(omrade);
  const [apen, setApen] = useState<Salgslinje | null>(null);
  const [avsluttede, setAvsluttede] = useState(false);
  useEffect(() => { if (del) document.getElementById(`salg-${del}`)?.scrollIntoView(); }, [del]);

  const omrader = ALLE_OMRADER.filter((s) => d.sektorer.includes(s.id) && !d.mangler.includes(s.id) && (!f.sektor || s.id === f.sektor));
  const min = (t?: string) => !f.ansvarlig || finnR(d.radgivere, t)?.id === f.ansvarlig;
  const navn = f.ansvarlig ? d.radgivere.find((r) => r.id === f.ansvarlig)?.navn : '';
  const deler = useMemo(() => d.virksomheter.flatMap((v) => v.deler.map((x) => ({ v, x }))), [d.virksomheter]);
  const valgte = deler.filter(({ x }) => omrader.some((s) => s.id === x.sektor) && min(x.ansvarlig));
  const antall = (s: InternSektor, u: Utvalg) => valgte.filter(({ x }) => x.sektor === s && x.utvalg.includes(u)).length;
  const Tall = ({ s, u, hva }: { s: InternSektor; u: Utvalg; hva: string }) => { const n = antall(s, u); return n ? <a href={lenkeUtvalg(s, u, navn)} aria-label={`${n} ${hva} i ${sektorInfo(s)!.navn}`}>{n}</a> : <span className="dempet">0</span>; };

  const faser = PIPELINE.map((fase) => ({ fase, per: omrader.map((s) => ({ s, n: antall(s.id, fase) })).filter((x) => x.n) })).map((x) => ({ ...x, sum: x.per.reduce((a, y) => a + y.n, 0) }));
  const maksFase = Math.max(1, ...faser.map((x) => x.sum)), kunder = omrader.map((s) => ({ s, n: antall(s.id, 'kunde') })), maksKunder = Math.max(1, ...kunder.map((x) => x.n));

  const tilbud = apneTilbud(d).filter(f.passerLinje).sort((a, b) => (a.frist || '9').localeCompare(b.frist || '9') || a.v.navn.localeCompare(b.v.navn, 'nb'));
  const sum = tilbud.reduce((a, x) => a + (x.verdi || 0), 0), uten = tilbud.filter((x) => x.verdi == null).length;
  const doble = dobleTilbud(d).filter(({ v }) => f.passer(v));
  // Salgsmøte: virksomheten er ikke kunde i fagområdet, eller den er i en salgsfase der
  const iSalg = (x: Del) => x.status !== 'kunde' || (!!x.fase && PIPELINE.includes(x.fase));
  const moter = moterI(d, d.idag, '9999-12-31').filter(({ v, m }) => f.passer(v) && v.deler.some((x) => (!m.sektor || x.sektor === m.sektor) && omrader.some((s) => s.id === x.sektor) && iSalg(x)));
  const apne = d.virksomheter.flatMap((v) => muligheterFor(d, v).map((m) => ({ v, m }))).filter(({ m }) => (!f.sektor || m.sektor === f.sektor) && min(m.ansvarlig));
  const oppfolging: { id: string; v: Virksomhet; s: InternSektor; o: Oppgave; ansvarlig?: string; href?: string; m?: Salgsmulighet }[] = [
    // Samme neste steg ført på både virksomheten og salgsmuligheten vises én gang
    ...valgte.filter(({ v, x }) => x.utvalg.includes('oppfolging') && x.oppgave && !(x.oppgave.type === 'frist' && x.nesteSteg && apne.some(({ v: y, m }) => y.id === v.id && m.status === 'apen' && m.sektor === x.sektor && m.nesteSteg === x.nesteSteg && m.nesteDato === x.nesteDato))).map(({ v, x }) => ({ id: v.id + x.sektor + x.nokkel, v, s: x.sektor, o: x.oppgave!, ansvarlig: x.ansvarlig, href: lenkeI(x.sektor, x.nokkel, v.orgnr) })),
    ...apne.filter(({ m }) => m.status === 'apen' && m.nesteDato && m.nesteDato <= d.idag).map(({ v, m }) => ({ id: m.id, v, s: m.sektor, m, ansvarlig: m.ansvarlig, o: { prio: 2, type: 'frist' as const, tekst: `${m.navn}: ${m.nesteSteg || 'følges opp'} (${datoKort(m.nesteDato)})` } })),
  ].sort((a, b) => a.o.prio - b.o.prio || a.v.navn.localeCompare(b.v.navn, 'nb'));
  const mul = apne.filter(({ m }) => avsluttede || m.status === 'apen'), antAvsluttet = apne.filter(({ m }) => m.status !== 'apen').length;
  const rediger = (v: Virksomhet, m: Salgsmulighet) => setApen({ id: m.id, v, m, tittel: m.navn, omrader: [m.sektor] });

  return (
    <>
      <div className="wi-filtre">{f.ui}</div>
      <Dekning hva="Tallene" bareDelvis />
      <div className="rutenett-2">
        <Seksjon tittel="Virksomheter per salgsfase">
          <ul className="wi-soyler">{faser.map(({ fase, per, sum: n }) => <li key={fase}><span>{FASE_NAVN[fase]}</span><span className="wi-stabel">{per.map((x) => <a key={x.s.id} href={lenkeUtvalg(x.s.id, fase, navn)} style={{ width: `${(x.n / maksFase) * 100}%`, background: x.s.farge }} title={`${x.s.navn}: ${x.n}`} aria-label={`${x.s.navn}: ${x.n} i fasen ${FASE_NAVN[fase]}`} />)}</span><b>{n}</b></li>)}</ul>
          {omrader.length > 1 && <p className="wi-tegn">{omrader.map((s) => <span key={s.id}><i style={{ background: s.farge }} />{s.kort}</span>)}</p>}
        </Seksjon>
        <Seksjon tittel="Aktive kunder per fagområde">
          <ul className="wi-soyler">{kunder.map(({ s, n }) => <li key={s.id}><span>{s.kort}</span><span className="wi-stabel">{n > 0 && <a href={lenkeUtvalg(s.id, 'kunde', navn)} style={{ width: `${(n / maksKunder) * 100}%`, background: s.farge }} title={`${s.navn}: ${n}`} aria-label={`${s.navn}: ${n} aktive kunder`} />}</span><b>{n}</b></li>)}</ul>
        </Seksjon>
      </div>
      <Seksjon tittel="Salgsarbeidet per fagområde">
        <div className="tabell-rull"><table className="pa-tabell wi-tabell wi-talltabell">
          <thead><tr><th>Fagområde</th><th>Aktive kunder</th>{PIPELINE.map((x) => <th key={x}>{FASE_NAVN[x]}</th>)}<th>Kommende møte</th><th>Trenger oppfølging</th></tr></thead>
          <tbody>{omrader.map((s) => <tr key={s.id}><th scope="row"><a href={s.id === 'annet' ? lenkeUtvalg(s.id, 'kunde') : s.sti}>{s.navn}</a></th><td><Tall s={s.id} u="kunde" hva="aktive kunder" /></td>{PIPELINE.map((x) => <td key={x}><Tall s={s.id} u={x} hva={`i fasen ${FASE_NAVN[x]}`} /></td>)}<td><Tall s={s.id} u="moter" hva="med kommende møte" /></td><td><Tall s={s.id} u="oppfolging" hva="som trenger oppfølging" /></td></tr>)}</tbody>
        </table></div>
        <p className="dempet liten-tekst">Tallene åpner listen i fagdashbordet. Kunder utenfor fagområdene åpnes i kunderegisteret.{INTERN_SEKTORER.some((s) => !d.sektorer.includes(s.id)) && ` ${INTERN_SEKTORER.filter((s) => !d.sektorer.includes(s.id)).map((s) => s.navn).join(', ')} vises når du er logget inn der.`}</p>
      </Seksjon>

      <div id="salg-oppfolging"><Seksjon tittel={`Oppfølginger som krever handling (${oppfolging.length})`}>
        {oppfolging.length ? <Mer alle={oppfolging} vis={(l) => <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Virksomhet</th><th>Oppfølging</th><th className="k-bred">Fagområde</th><th className="k-bred">Ansvarlig</th><th></th></tr></thead>
          <tbody>{l.map((x) => <tr key={x.id}><td className="bryt"><Navn v={x.v} /></td><td className="bryt"><span className="wi-type wi-linje" style={{ color: OPPGAVE_FARGE[x.o.type] }}>{OPPGAVE_NAVN[x.o.type]}</span>{x.o.tekst.replace(/\.$/, '') !== OPPGAVE_NAVN[x.o.type] && x.o.tekst}</td><td className="k-bred"><SektorMerke s={x.s} /></td><td className="k-bred"><Person t={x.ansvarlig} /></td><td>{x.m ? <button className="lenkeknapp" aria-label={`Åpne ${x.m.navn}`} onClick={() => rediger(x.v, x.m!)}>Åpne</button> : <a href={x.href} aria-label={`Følg opp ${x.v.navn} i ${sektorInfo(x.s)!.navn}`}>Følg opp</a>}</td></tr>)}</tbody></table></div>} /> : <Tomt>Ingen oppfølginger krever handling.</Tomt>}
      </Seksjon></div>

      <div className="rutenett-2">
        <div id="salg-tilbud"><Seksjon tittel={`Åpne tilbud (${tilbud.length})`} hoyre={sum > 0 && <span className="dempet">{kr(sum)}{uten ? `, ${uten} uten verdi` : ''}</span>}>
          {tilbud.length ? <Mer alle={tilbud} vis={(l) => <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Virksomhet</th><th className="k-bred">Fagområde</th><th>Verdi</th><th>Frist</th><th></th></tr></thead>
            <tbody>{l.map((x) => <tr key={x.id}><td className="bryt"><Navn v={x.v} under={x.m ? x.tittel : undefined} /></td><td className="k-bred"><span className="wi-merker">{x.omrader.map((s) => <SektorMerke key={s} s={s} />)}</span></td><td className="tall">{kr(x.verdi)}</td><td>{datoKort(x.frist)}</td><td><button className="lenkeknapp" aria-label={`Rediger ${x.m ? x.tittel : `tilbudet til ${x.v.navn}`}`} onClick={() => setApen(x)}>Rediger</button></td></tr>)}</tbody></table></div>} /> : <Tomt>Ingen åpne tilbud.</Tomt>}
          {doble.length > 0 && <p className="merknad">Tilbud står både på virksomheten og på en salgsmulighet for {doble.map(({ v }, i) => <span key={v.id}>{i > 0 && ', '}<a href={til('kunder', 'profil', v.id)}>{v.navn}</a></span>)}. Salgsmuligheten er brukt, og beløpet på virksomheten er ikke regnet med.</p>}
        </Seksjon></div>
        <div id="salg-moter"><Seksjon tittel={`Kommende salgsmøter (${moter.length})`} hoyre={<a href={til('kunder', 'moter')}>Alle møter</a>}>
          {moter.length ? <Mer alle={moter} vis={(l) => <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Dato</th><th>Virksomhet</th><th className="k-bred">Fra WA</th></tr></thead>
            <tbody>{l.map(({ v, m }, i) => <tr key={i}><td>{datoKort(m.dato)}{m.tid && <span className="dempet liten-tekst wi-linje">kl. {m.tid}</span>}</td><td className="bryt"><Navn v={v} under={m.tema} /></td><td className="k-bred bryt">{m.deltakere || <Person t={m.moteansvarlig || v.ansvarlige[0]} />}</td></tr>)}</tbody></table></div>} /> : <Tomt>Ingen kommende salgsmøter.</Tomt>}
        </Seksjon></div>
      </div>

      {apne.length > 0 && <div id="salg-muligheter"><Seksjon tittel="Salgsmuligheter registrert i WA Intern" hoyre={antAvsluttet > 0 && <button className="lenkeknapp" onClick={() => setAvsluttede(!avsluttede)}>{avsluttede ? 'Skjul avsluttede' : `Vis avsluttede (${antAvsluttet})`}</button>}>
        {mul.length ? <Mer alle={mul} vis={(l) => <div className="tabell-rull"><table className="pa-tabell wi-tabell"><thead><tr><th>Salgsmulighet</th><th className="k-bred">Fagområde</th><th>Fase</th><th className="k-bred">Ansvarlig</th><th className="k-bred">Neste steg</th><th></th></tr></thead>
          <tbody>{l.map(({ v, m }) => <tr key={m.id}><td className="bryt"><Navn v={v} under={m.navn} /></td><td className="k-bred"><SektorMerke s={m.sektor} /></td><td>{m.status === 'apen' ? <Merke tekst={FASE_NAVN[m.fase]} farge={FASE_FARGE[m.fase]} /> : <Merke tekst={MULIGHET_STATUS[m.status]} farge={STATUSFARGE[m.status]} />}</td><td className="k-bred"><Person t={m.ansvarlig} /></td><td className="k-bred bryt">{[m.nesteSteg, datoKort(m.nesteDato)].filter(Boolean).join(', ')}</td><td><button className="lenkeknapp" aria-label={`Åpne ${m.navn}`} onClick={() => rediger(v, m)}>Åpne</button></td></tr>)}</tbody></table></div>} /> : <Tomt>Ingen åpne salgsmuligheter.</Tomt>}
      </Seksjon></div>}

      {apen && (apen.m ? <MulighetPanel v={apen.v} m={apen.m} lukk={() => setApen(null)} /> : <TilbudPanel v={apen.v} lukk={() => setApen(null)} />)}
      <Metode tittel="Om tallene">
        <p>Tallene bygger på status, salgsfase og møter i de fire kunderegistrene. En virksomhet som følges opp i flere fagområder, telles i hvert av dem. Tidligere kunder og avslag er ikke med i salgsfasene.</p>
        <p>Kundestatus og salgsfase er uavhengige av hverandre. En kunde kan ha en salgsfase når det pågår nytt salg. Er møtet gjennomført, regnes «Møte avtalt» som «Møte avholdt». Et passert møte må være bekreftet, eller registrert etter møtedatoen.</p>
        <p>En salgsmulighet er styrende for fase, tilbud og neste steg i sitt eget salg. Fagområdets salgsfase gjelder virksomheten samlet og endres ikke av salgsmuligheten.</p>
        <p>Åpne tilbud er virksomheter og salgsmuligheter i fasen «Tilbud sendt» eller med kommende tilbudsfrist. Salgsmøter er møter med virksomheter som ikke er kunde i fagområdet, og med kunder i en salgsfase.</p>
        <p>Møter som ikke er bekreftet eller mangler neste steg, passerte oppfølgingsdatoer, tilbud uten kontakt på 14 dager, virksomheter som skal kontaktes, kunder uten kontakt på 90 dager og virksomheter uten ansvarlig krever handling.</p>
      </Metode>
    </>
  );
}
