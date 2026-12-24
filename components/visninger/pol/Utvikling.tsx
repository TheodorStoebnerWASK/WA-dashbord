'use client';
// WA Helse › Politikk › Politikk under utvikling: overvåkingsområdene for 2027, med egen side per område.
import { flertall } from '@/lib/tekst';
import { useMemo } from 'react';
import { useData, Seksjon, PersonLenke, PartiMerke, useUnderside } from '../../felles';
import { Metode } from '../../Metode';
import { useLat } from '../Innspill';
import { horingsfrist } from '../pa/regjering/felles';
import { NyhetRad, useNyheter } from '../Nyheter';
import { useKunder } from '../kunder';
import { apneKundekort } from '../KundeOversikt';
import { api } from '@/lib/sektor';
import { datoKort } from '@/lib/analyse';
import { kalenderHendelser } from '@/lib/politikk';
import { HELSE_PROSESSER, prosessFrister, prosessStatus, type ProsessStatus } from '@/lib/helse/prosesser';
import type { AccessData, MarkedData } from '@/lib/types';
import { KortListe, PolRad, sakLenke } from './felles';
import { KalKortListe } from './Oversikt';
import { IkonFlis, PROSESS_STIL } from '../../Ikon';

const stil = (id: string) => PROSESS_STIL[id] || { ikon: 'dokument', farge: '#5E5B55' };

export function useProsesser() {
  const { data } = useData();
  return useMemo(() => HELSE_PROSESSER.map((p) => prosessStatus(data, p)), [data]);
}

export function PolitikkUnderUtvikling() {
  const [valgt, setValgt] = useUnderside();
  const alle = useProsesser();
  const s = alle.find((x) => x.p.id === valgt);
  if (s) return <ProsessSide s={s} tilbake={() => setValgt('')} />;
  return (
    <div className="pol-utvikling">
      <ul className="ms-prosesser">{alle.map((x) => <ProsessKort key={x.p.id} s={x} apne={() => setValgt(x.p.id)} />)}</ul>
      <Metode>
        Områdene er et forslag til hva WA Helse følger i 2027, ikke en liste over bekreftede beslutninger eller publiseringer.
        Status er siste dokumenterte steg fra Stortinget eller regjeringen.no (dokumenttypen slik kilden oppgir den), ikke en vurdering.
        Treffene finnes med søkeord i tittel og omtale, så enkelte saker kan høre til flere områder. «Mulige konsekvenser» er WAs vurdering.
      </Metode>
    </div>
  );
}

function ProsessKort({ s, apne }: { s: ProsessStatus; apne: () => void }) {
  return (
    <li className="ms-prosess" style={{ borderTop: `4px solid ${stil(s.p.id).farge}` }}>
      <h3 className="med-ikon"><IkonFlis {...stil(s.p.id)} str={36} /><a href={`#politikk/utvikling/${s.p.id}`} onClick={(e) => { e.preventDefault(); apne(); }}>{s.p.navn}</a></h3>
      <p className="dempet liten-tekst">{s.p.ansvarlig}{s.sist ? `. Siste aktivitet ${datoKort(s.sist.slice(0, 10))}` : ''}</p>
      <p className="liten-tekst">{s.p.hva}</p>
      <p className="liten-tekst">
        <b>Siste dokumenterte steg:</b>{' '}
        {s.status ? <>{datoKort(s.status.sist.slice(0, 10))}, {s.status.type.toLowerCase()}: {s.status.tittel}</> : 'ingen siste to år.'}
      </p>
      <p className="dempet liten-tekst">{s.aktivitet90} {flertall(s.aktivitet90, 'sak, høring eller dokument', 'saker, høringer og dokumenter')} siste 90 dager</p>
    </li>
  );
}

function ProsessSide({ s, tilbake }: { s: ProsessStatus; tilbake: () => void }) {
  const { data } = useData();
  const { data: acc } = useLat<AccessData>('/api/access');
  const { data: marked } = useLat<MarkedData>(api('marked'));
  const { data: kunder } = useKunder();
  const { liste: nyheter } = useNyheter();
  const kal = useMemo(() => kalenderHendelser(data, acc, horingsfrist), [data, acc]);
  const frister = useMemo(() => prosessFrister(kal, s).slice(0, 6), [kal, s]);
  const nyh = useMemo(() => nyheter.filter((n) => s.p.rx.test(`${n.t}. ${n.i || ''}`)).slice(0, 6), [nyheter, s]);
  // Kunder i sektorene området berører. Dette er ikke salgsmuligheter: en salgsmulighet krever en konkret kobling.
  const berorte = useMemo(() => (marked?.selskaper || []).filter((x) => s.p.sektorer.includes(x.sektor) && kunder?.kunder[x.nokkel]?.status === 'kunde').slice(0, 12), [marked, kunder, s]);
  const siste = s.elementer.slice(0, 40);
  return (
    <div className="pol-utvikling-side">
      <button className="lenkeknapp" onClick={tilbake}>← Alle områder</button>
      <h2 className="med-ikon"><IkonFlis {...stil(s.p.id)} str={44} />{s.p.navn}</h2>
      <p>{s.p.hva}</p>
      <dl className="fakta-liste">
        <dt>Ansvarlig</dt><dd>{s.p.ansvarlig}{s.p.etater.length ? `. Også: ${s.p.etater.join(', ')}` : ''}</dd>
        <dt>Siste dokumenterte steg</dt>
        <dd>{s.status ? <>{datoKort(s.status.sist.slice(0, 10))}, {s.status.type.toLowerCase()}: <a href={sakLenke(s.status.hoved.id)}>{s.status.tittel}</a></> : 'Ingen dokumentert utvikling siste to år.'}</dd>
        <dt>Neste kjente frist</dt>
        <dd>{frister[0] ? <>{frister[0].omtrentlig ? 'ca. ' : ''}{datoKort(frister[0].dato.slice(0, 10))}: {frister[0].tittel}{frister[0].omtrentlig ? ' (omtrentlig)' : ''}</> : 'Ingen kjent frist i kildene.'}</dd>
      </dl>

      <Seksjon tittel="Saksgang">
        {s.saksgang.length ? (
          <ol className="tidslinje">{s.saksgang.map((u) => (
            <li key={u.id}><time>{datoKort(u.forst.slice(0, 10))}</time><div><span className="eyebrow">{u.type}</span><br /><a href={sakLenke(u.hoved.id)}>{u.tittel}</a>{u.elementer.length > 1 && <span className="dempet liten-tekst"> ({u.elementer.length} dokumenter, siste {datoKort(u.sist.slice(0, 10))})</span>}</div></li>
          ))}</ol>
        ) : <p className="tomt">Ingen dokumenterte steg siste to år.</p>}
      </Seksjon>

      <Seksjon tittel="Kommende frister og muligheter for innspill">
        {frister.length ? <KalKortListe liste={frister} /> : <p className="tomt">Ingen kjente frister. Datoer vises bare når en kilde oppgir dem.</p>}
      </Seksjon>

      <Seksjon tittel="Beslutningstakere">
        <ul className="pol-personer">{s.beslutningstakere.map((b) => (
          <li key={b.id || b.navn}>{b.id ? <PersonLenke id={b.id} /> : <b>{b.navn}</b>} {b.parti && !b.id && <PartiMerke parti={b.parti} />} <span className="dempet liten-tekst">{b.rolle}</span></li>
        ))}</ul>
      </Seksjon>

      <Seksjon tittel="Mulige konsekvenser for næringen">
        <p>{s.p.konsekvenser}</p>
        <p className="liten-tekst"><a href="#kunder/salg">Se salgsmuligheter i Kunder og salg</a></p>
        {berorte.length > 0 && <>
          <p className="dempet liten-tekst">Kunder i sektorene området berører. Ikke en vurdering av salgsmulighet.</p>
          <ul className="lenkeliste">{berorte.map((x) => <li key={x.nokkel}><button className="lenkeknapp" onClick={() => apneKundekort(x.nokkel)}>{x.navn}</button></li>)}</ul>
        </>}
      </Seksjon>

      <Seksjon tittel="Siste saker, høringer og dokumenter">
        <KortListe liste={siste} start={8} tom="Ingen treff." render={(e) => <PolRad key={e.id} e={e} />} />
      </Seksjon>

      {nyh.length > 0 && <Seksjon tittel="Siste nytt"><ul className="nyhetsliste">{nyh.map((n) => <NyhetRad key={n.url} n={n} />)}</ul></Seksjon>}
      <Metode>
        Området er et forslag til hva vi følger, ikke en bekreftet beslutning eller publisering. Saksgangen viser dokumenter fra Stortinget og regjeringen.no
        med dokumenttypen kilden oppgir. Beslutningstakere er statsråden og representanter med en dokumentert rolle i områdets saker siste to år
        (saksordfører, forslagsstiller eller spørsmålsstiller); antall spørsmål er ikke et mål på innflytelse. «Mulige konsekvenser» er WAs vurdering.
      </Metode>
    </div>
  );
}
