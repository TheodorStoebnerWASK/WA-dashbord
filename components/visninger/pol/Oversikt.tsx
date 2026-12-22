'use client';
// Politikk › Oversikt: politikken akkurat nå (WA Helse, WA Maritim, WA Kritisk infrastruktur).
import { useMemo, useState } from 'react';
import { useData, Seksjon, Segment, Portrett } from '../../felles';
import { Ikon, IkonFlis, PROSESS_STIL, typeStil } from './Ikon';
import { Metode } from '../../Metode';
import { useLat } from '../Innspill';
import { horingsfrist } from '../pa/regjering/felles';
import { S, api } from '@/lib/sektor';
import { datoKort } from '@/lib/analyse';
import { erViktig, gaTil, grupperUtviklinger, iDag, kalenderHendelser, KAL_NAVN, sakStatus, skjultHoring, type KalHendelse } from '@/lib/politikk';
import { HELSE_PROSESSER, prosessStatus } from '@/lib/helse/prosesser';
import type { AccessData, Element } from '@/lib/types';
import { SPORSMAL_TYPER } from '@/lib/types';
import { MerkKnapp, PolRad, sakLenke, KortListe, type PolType } from './felles';

const dag = (x?: string) => (x ? String(x).slice(0, 10) : '');
export const TYPE_FARGE: Record<PolType, string> = { sak: '#2E9E6E', horing: '#DDA21A', sporsmal: '#2F86B8', debatt: '#8A5AB0', regjering: '#E5402A' };

/** Hva som har skjedd i saken, i én setning, ut fra dataene. */
function hvaSkjedde(e: Element) {
  const d = e.dato ? datoKort(dag(e.dato)) : '';
  if (e.type === 'sak') {
    const st = sakStatus(e);
    const hva = e.dokType === 'Representantforslag' ? 'Representantforslaget' : e.dokType === 'Proposisjon' ? 'Proposisjonen' : e.dokType === 'Melding' ? 'Stortingsmeldingen' : 'Saken';
    return st === 'behandlet' ? `${hva} er ferdigbehandlet i Stortinget.` : st === 'trukket' ? `${hva} er trukket eller bortfalt.` : `${hva} er til behandling i ${e.komite === S().komiteId ? S().komite.toLowerCase() : 'Stortinget'}${d ? ` (sist oppdatert ${d})` : ''}.`;
  }
  if (e.type === 'horing') return `Komiteen holder høring${e.frist ? `, frist for innspill ${datoKort(dag(e.frist))}` : ''}.`;
  if (e.type === 'regjering') return `${e.dokType && e.dokType !== 'Nyhet' && e.dokType !== 'Dokument' ? e.dokType : 'Publisert'} fra departementet ${d}.`;
  if (SPORSMAL_TYPER.includes(e.type)) return `Spørsmål til ${e.til || 'statsråden'} ${d}.`;
  return '';
}

export function PolOversikt() {
  const { data } = useData();
  const { data: acc } = useLat<AccessData>(S().id === 'helse' ? '/api/access' : '');
  const na = iDag();
  const kal = useMemo(() => kalenderHendelser(data, acc, horingsfrist), [data, acc]);

  // ---------- Nøkkeltall ----------
  const tall = useMemo(() => {
    // Viktige: politiske utviklinger (gruppert per prosess) med dokumenttype som veier tungt
    const viktige = grupperUtviklinger(data.elementer, 30).filter((u) => erViktig(u.hoved));
    const horinger = data.elementer.filter((e) => e.type === 'horing' && e.komite === data.komite.id && !skjultHoring(data, e) && ((e.frist && dag(e.frist) >= na) || e.tider?.some((t) => dag(t.tid) >= na)));
    const tilBeh = data.elementer.filter((e) => sakStatus(e) === 'til' && e.komite === data.komite.id);
    const om30 = new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);
    const frister = kal.filter((h) => ['horingsfrist', 'regfrist', 'innstilling', 'varslet'].includes(h.type) && dag(h.dato) >= na && dag(h.dato) <= om30);
    return { viktige, horinger: horinger.length, tilBeh, frister };
  }, [data, kal, na]);

  // ---------- Viktigste politiske utvikling ----------
  const utvikling = useMemo(() => grupperUtviklinger(data.elementer, 60).filter((u) => u.vekt >= 40).slice(0, 5), [data]);

  // ---------- Siste nytt ----------
  const [strom, setStrom] = useState<'alle' | 'storting' | 'regjering' | 'sporsmal' | 'horing'>('alle');
  const siste = useMemo(() => data.elementer
    .filter((e) => e.dato && dag(e.dato) <= na && !skjultHoring(data, e))
    .filter((e) => strom === 'alle' || (strom === 'storting' ? e.type === 'sak' : strom === 'sporsmal' ? SPORSMAL_TYPER.includes(e.type) : e.type === strom))
    .sort((a, b) => String(b.dato).localeCompare(String(a.dato))), [data, strom, na]);

  const kommende = kal.filter((h) => dag(h.dato) >= na && h.type !== 'budsjett').slice(0, 6);
  const nesteBudsjett = kal.find((h) => h.type === 'budsjett' && dag(h.dato) >= na);

  return (
    <div className="pol-oversikt">
      <h2 className="side-tittel">{S().politikken} akkurat nå</h2>

      <div className="pol-tall">
        <TallFlis ikon="stjerne" farge={TYPE_FARGE.regjering} tall={tall.viktige.length} etikett="viktige saker siste 30 dager" hint="Strategier, utredninger, meldinger, lovforslag og høringer" onClick={() => gaTil('polalle', { type: 'viktige' })} />
        <TallFlis ikon="mikrofon" farge={TYPE_FARGE.horing} tall={tall.horinger} etikett="pågående stortingshøringer" hint={`I ${S().komite.toLowerCase()}`} onClick={() => gaTil('kalender', { vis: 'horinger' })} />
        <TallFlis ikon="storting" farge={TYPE_FARGE.sak} tall={tall.tilBeh.length} etikett="saker til behandling" hint={`I ${S().komite.toLowerCase()}`} onClick={() => gaTil('polalle', { type: 'sak', status: 'til' })} />
        <TallFlis ikon="klokke" farge={TYPE_FARGE.sporsmal} tall={tall.frister.length} etikett="frister neste 30 dager" hint="Innspill, høringer og innstillinger" onClick={() => gaTil('kalender', { vis: 'frister' })} />
      </div>

      <div className="rutenett-sidepanel">
        <div>
          <Seksjon tittel="Viktigste politiske utvikling">
            {utvikling.length === 0 ? <p className="tomt">Ingen strategier, utredninger, meldinger, lovforslag eller høringer siste 60 dager.</p> : (
              <ul className="viktig-liste">
                {utvikling.map((u) => (
                  <li key={u.id} className="viktig-kort viktig-kort--bilde" style={{ borderLeftColor: typeStil(u.type).farge }}>
                    <Saksbilde e={u.hoved} type={u.type} />
                    <div>
                    <div className="viktig-topp"><span className="viktig-type" style={{ background: typeStil(u.type).farge }}>{u.type}</span> <span className="dempet liten-tekst">{datoKort(dag(u.sist))}</span></div>
                    <a className="viktig-tittel" href={sakLenke(u.hoved.id)}>{u.tittel}</a>
                    <p className="viktig-fakta">Publisert {datoKort(dag(u.forst))}{dag(u.sist) !== dag(u.forst) ? `, siste utvikling ${datoKort(dag(u.sist))}` : ''}.{u.elementer.length > 1 ? ` ${u.elementer.length} dokumenter i samme prosess.` : ''}{u.hoved.type === 'sak' ? ` ${hvaSkjedde(u.hoved)}` : ''}</p>
                    <div className="viktig-bunn">
                      <a href={sakLenke(u.hoved.id)}>Se saken</a>
                      {u.hoved.url && <a className="dempet liten-tekst" href={u.hoved.url} target="_blank" rel="noreferrer">{u.hoved.type === 'regjering' && <img className="kilde-logo" src="/ledelse/regjeringen-logo.png" alt="" width={16} height={18} />}{u.hoved.type === 'regjering' ? 'regjeringen.no' : 'stortinget.no'} ↗</a>}
                      <MerkKnapp id={u.hoved.id} />
                    </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Seksjon>
          {S().id === 'helse' && <ProsesserViFolger />}
        </div>
        <aside>
          <Seksjon tittel="Kommende frister og beslutninger">
            <KalKortListe liste={kommende} />
            {nesteBudsjett && <p className="dempet liten-tekst">Budsjettåret: {nesteBudsjett.tittel}, ca. {new Date(nesteBudsjett.dato).toLocaleDateString('nb-NO', { month: 'long' })} (omtrentlig).</p>}
            <button className="lenkeknapp" onClick={() => gaTil('kalender')}>Se hele kalenderen →</button>
          </Seksjon>
        </aside>
      </div>

      <Seksjon tittel="Siste nytt fra Stortinget og regjeringen" hoyre={
        <Segment etikett="Vis" verdi={strom} sett={setStrom} valg={[{ id: 'alle', navn: 'Alle' }, { id: 'storting', navn: 'Stortingssaker' }, { id: 'horing', navn: 'Høringer' }, { id: 'sporsmal', navn: 'Spørsmål' }, { id: 'regjering', navn: 'Regjeringen' }]} />
      }>
        <KortListe liste={siste} start={8} render={(e) => <PolRad key={e.id} e={e} />} />
      </Seksjon>
      <p><button className="lenkeknapp dempet" onClick={() => gaTil('polstat')}>Statistikk: aktivitet over tid og saker per tema →</button></p>
      <Metode>
        «Viktigste politiske utvikling» rangeres med vanlig kode ut fra dokumenttypen (strategi, utredning, melding, lovforslag, høring) og hvor ny den er.
        Pressemeldinger, rapporter og høringer om samme prosess slås sammen. Rutinemeldinger og presseinvitasjoner teller ikke.
      </Metode>
    </div>
  );
}

function TallFlis({ ikon, farge, tall, etikett, hint, onClick }: { ikon: string; farge: string; tall: number; etikett: string; hint: string; onClick: () => void }) {
  return (
    <button className="pol-tallflis" style={{ borderTopColor: farge }} onClick={onClick}>
      <IkonFlis ikon={ikon} farge={farge} str={36} />
      <span className="pol-tallflis-tall">{tall}</span>
      <span className="pol-tallflis-etikett">{etikett}</span>
      <span className="pol-tallflis-hint">{hint}</span>
    </button>
  );
}

/** Kvadratiske ansiktsutsnitt av portretter som ellers beskjæres dårlig i en sirkel. */
const ANSIKT: Record<string, string> = { 'vestre.jpg': '/hod/vestre-ansikt.jpg' };

/**
 * Representanten bak saken når den er kjent. WA Helse: statsråden for saker fra departementet, med ikonet for området
 * (treff i tittelen) eller dokumenttypen som merke. Ellers bare ikonet.
 */
function Saksbilde({ e, type }: { e: Element; type: string }) {
  const { data } = useData();
  const hvem = e.type === 'regjering' ? undefined : e.fra || e.forslagstillere?.[0] || e.saksordforere?.[0];
  if (hvem && data.personer[hvem]) return <span className="avsender-bilde" title={data.personer[hvem].navn}><Portrett id={hvem} str={56} /></span>;
  const omrade = S().id === 'helse' ? HELSE_PROSESSER.find((p) => p.rx.test(e.tittel)) : undefined;
  const st = (omrade && PROSESS_STIL[omrade.id]) || typeStil(type);
  const sr = S().id === 'helse' && e.type === 'regjering' ? data.hod?.personer.find((p) => p.statsraad && p.bilde) : undefined;
  if (!sr) return <IkonFlis ikon={st.ikon} farge={st.farge} str={56} />;
  return (
    <span className="avsender-bilde" title={`${sr.navn}, ${sr.rolle.toLowerCase()}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ANSIKT[sr.bilde!] || `/hod/${sr.bilde}`} alt="" width={56} height={56} />
      <span className="avsender-ikon" style={{ background: st.farge }}><Ikon navn={st.ikon} str={14} /></span>
    </span>
  );
}

/** WA Helse: fem av områdene i Politikk under utvikling, de med nyeste dokumenterte steg først */
function ProsesserViFolger() {
  const { data } = useData();
  const l = useMemo(() => HELSE_PROSESSER.map((p) => prosessStatus(data, p)).filter((x) => x.status).sort((a, b) => b.status!.sist.localeCompare(a.status!.sist)).slice(0, 5), [data]);
  return (
    <Seksjon tittel="Prosesser vi følger">
      <ul className="prosess-fliser">{l.map((x) => {
        const st = PROSESS_STIL[x.p.id] || { ikon: 'dokument', farge: '#7D7A74' };
        return (
          <li key={x.p.id} style={{ borderLeftColor: st.farge }}>
            <IkonFlis ikon={st.ikon} farge={st.farge} str={40} />
            <div>
              <a className="prosess-flis-navn" href={`#politikk/utvikling/${x.p.id}`}>{x.p.navn}</a>
              <span className="prosess-flis-steg"><span className="viktig-type" style={{ background: st.farge }}>{x.status!.type}</span> <span className="dempet">{datoKort(dag(x.status!.sist))}</span></span>
              <span className="prosess-flis-tittel">{x.status!.tittel}</span>
            </div>
          </li>
        );
      })}</ul>
      <button className="lenkeknapp" onClick={() => gaTil('utvikling')}>Alle områder i Politikk under utvikling →</button>
    </Seksjon>
  );
}

/** Sakene bak et tall i en graf. */
export function Utvalg({ tittel, liste, lukk }: { tittel: string; liste: Element[]; lukk: () => void }) {
  return (
    <div className="utvalg-panel" role="region" aria-label={tittel}>
      <div className="utvalg-hode"><h3>{tittel} ({liste.length})</h3><button className="lenkeknapp" onClick={lukk}>Lukk</button></div>
      <KortListe liste={liste} start={10} render={(e) => <PolRad key={e.id} e={e} />} />
    </div>
  );
}

/** Kompakt kalenderliste (brukes på Oversikt og temasidene). */
export function KalKortListe({ liste }: { liste: KalHendelse[] }) {
  if (!liste.length) return <p className="tomt">Ingen kommende frister.</p>;
  return (
    <ul className="kal-kort">
      {liste.map((h) => (
        <li key={h.id} className={`kal-kort-rad kal-omrade-${h.omrade}`}>
          <span className={`kal-kort-dato${h.omtrentlig ? ' omtrentlig' : ''}`} title={h.omtrentlig ? 'Omtrentlig dato' : undefined}>
            {h.omtrentlig && <small>ca.</small>}
            {!h.omtrentlig && <b>{new Date(h.dato).toLocaleDateString('nb-NO', { day: 'numeric', timeZone: 'Europe/Oslo' }).replace('.', '')}</b>}
            <small>{new Date(h.dato).toLocaleDateString('nb-NO', { month: 'short', timeZone: 'Europe/Oslo' }).replace('.', '')}</small>
          </span>
          <span>
            <span className="eyebrow">{h.etikett || KAL_NAVN[h.type]}</span>
            {h.element ? <a href={sakLenke(h.element)}>{h.tittel}</a> : h.url ? <a href={h.url} target="_blank" rel="noreferrer">{h.tittel}</a> : h.tittel}
          </span>
        </li>
      ))}
    </ul>
  );
}
