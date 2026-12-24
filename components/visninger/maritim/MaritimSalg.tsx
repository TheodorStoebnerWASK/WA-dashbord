'use client';
// WA Maritim › Kunder og salg: Salgsmuligheter, politisk radar 2027 og ukentlig salgsbrief. Bygger på PA-radaren
// (samme saker, KI-analyser og saksprofil), avgrenset til maritime saker på serveren (/api/maritim/radar).
// Selskapsutvikling (kommersielle hendelser) og eksempler på virksomheter kommer fra vanlige regler (lib/maritim).
// Ingen virksomheter kontaktes eller overføres automatisk til aktiv salgsoppfølging.
import { IkonFlis, temaStil } from '../../Ikon';
import { useEffect, useMemo, useState } from 'react';
import { Metode } from '@/components/Metode';
import { Seksjon, Segment, useUnderside } from '../../felles';
import { useHusk } from '../../husk';
import { MedRadar, tilSak, type RSak, type RTilstand } from '../pa/overvaking/radar/felles';
import { Bokmerke, Frist, LogoRad, PaLogo, SaksProfil, forsteSetning, hvorforNaRegel, settProfilAdresse } from '../pa/kunder/KunderSalg';
import { dato } from '../pa/overvaking/felles';
import type { Eksponering } from '@/lib/maritim/segment';
import type { Utvikling } from '@/lib/maritim/utvikling';
import type { ProsessStatus } from '@/lib/maritim/prosesser';

type MSak = RSak & { maritim?: Eksponering & { prosess?: string } };
type MProsess = ProsessStatus & { maritim?: Eksponering };
type MTilstand = Omit<RTilstand, 'saker'> & { saker: MSak[]; utvikling?: Utvikling[]; prosesser?: MProsess[]; nokler?: Record<string, string> };
type Prio = 'høy' | 'middels' | 'følg' | 'ikke';
const PRIONAVN: Record<Prio, string> = { høy: 'Høy', middels: 'Middels', følg: 'Følg med', ikke: 'Ikke relevant' };
const PRIOREKKE: Prio[] = ['høy', 'middels', 'følg', 'ikke'];
const FASENAVN: Record<string, string> = { tidlig: 'Tidlig signal', forslag: 'Forslag', vedtatt: 'Vedtatt' };
const ROLLE: Record<string, string> = { kostnad: 'Får kostnaden', marked: 'Får et marked', berort: 'Berøres' };
/** Korte navn på avsendere i etikettlinjen */
const KORT: [RegExp, string][] = [[/nærings- og fiskeri/i, 'NFD'], [/klima- og miljø/i, 'KLD'], [/finansdep/i, 'FIN'], [/energidep/i, 'ED'], [/samferdsel/i, 'SD'], [/sjøfartsdirektoratet/i, 'Sjøfartsdirektoratet'], [/fiskeridirektoratet/i, 'Fiskeridirektoratet'], [/næringskomit/i, 'Næringskomiteen'], [/finanskomit/i, 'Finanskomiteen'], [/energi- og miljøkomit/i, 'Energi- og miljøkomiteen'], [/transport- og kommunikasjonskomit/i, 'Transportkomiteen']];
const kortAvsender = (a?: string) => (a ? KORT.find(([r]) => r.test(a))?.[1] || a : '');

/** Prioritet etter WA Maritims kriterier. Høy krever en vurdert, konkret konsekvens (KI-analyse eller rådgiver). */
export function prioSak(s: MSak): Prio {
  if (s.ki?.ingenFunn || s.ki?.salgsmulighet === false) return 'ikke';
  const harSelskap = s.selskaper.some((x) => !x.kunde && x.status !== 'uavklart') || !!s.maritim?.eksempler.some((e) => e.direkte);
  if (!harSelskap && !s.maritim?.prosess) return 'ikke';
  if (s.prioritet === 'høy') return s.ki || s.korrigert?.includes('prioritet') ? 'høy' : 'middels';
  if (s.prioritet === 'middels') return 'middels';
  return 'følg';
}
export const prioUtvikling = (u: Utvikling): Prio => (u.ikkeRelevant ? 'ikke' : u.prioritet === 'høy' ? 'høy' : u.prioritet === 'middels' ? 'middels' : 'følg');

/** «Hvorfor relevant?» uten KI: hvem som får kostnaden og hvem som får et marked */
function relevansRegel(s: MSak) {
  const seg = s.maritim?.segmenter || [];
  if (!seg.length) return '';
  const del = (r: string) => seg.filter((x) => x.rolle === r).map((x) => x.navn.toLowerCase());
  const k = del('kostnad'), m = del('marked'), b = del('berort');
  return [k.length && `Kostnad for ${k.join(' og ')}.`, m.length && `Marked for ${m.join(' og ')}.`, !k.length && !m.length && b.length && `Berører ${b.join(' og ')}.`].filter(Boolean).join(' ');
}

function Etikett({ deler }: { deler: string[] }) {
  return <p className="ms-etikett">{deler.filter(Boolean).join(' · ').replace(' · ', ' / ')}</p>;
}
function PrioMerke({ p }: { p: Prio }) {
  return <span className={`ms-prio ms-prio-${p === 'følg' ? 'folg' : p === 'høy' ? 'hoy' : p}`}>{PRIONAVN[p]}</span>;
}

/** Selskapene på kortet: koblede (ikke kunder) først, deretter eksemplene fra segmentreglene */
function eksempelSelskaper(s: MSak) {
  const koblet = s.selskaper.filter((x) => !x.kunde && x.status !== 'uavklart');
  const sett = new Set(koblet.map((x) => x.orgnr));
  return [...koblet, ...(s.maritim?.eksempler || []).filter((e) => !sett.has(e.orgnr)).map((e) => ({ orgnr: e.orgnr, navn: e.navn, logo: e.logo, status: e.direkte ? 'sannsynlig' : 'uavklart' }))];
}

function SakKortM({ s, r }: { s: MSak; r: MTilstand }) {
  const p = prioSak(s);
  const omrade = s.maritim?.mekanismer[0]?.navn || (s.sektorer.includes('sjomat') ? 'Havbruk og fiskeri' : 'Maritim politikk');
  const sel = eksempelSelskaper(s);
  return (
    <li className={`ks-sak ks-fase-${s.fase}`} onClick={() => tilSak(s.id, 'salg')}>
      <Etikett deler={[FASENAVN[s.fase], omrade, kortAvsender(s.avsender)]} />
      <div className="ks-sak-hode">
        <h3 className="ks-sak-tittel"><button className="lenkeknapp" onClick={(e) => { e.stopPropagation(); tilSak(s.id, 'salg'); }}>{s.tittel}</button></h3>
        <Bokmerke id={s.id} r={r} />
      </div>
      <dl className="ks-fire">
        <dt>Hva skjer?</dt><dd>{forsteSetning(s.hva)}</dd>
        <dt>Hvorfor relevant?</dt><dd>{s.betydning ? forsteSetning(s.betydning) : relevansRegel(s) || '—'}</dd>
        <dt>Hva kan vi bistå med?</dt><dd>{s.behov ? forsteSetning(s.behov) : '—'}{s.ki?.tjenester?.length ? <span className="tilbud">{s.ki.tjenester.map((t) => <span key={t} className="tilbud-merke">{t}</span>)}</span> : null}</dd>
        <dt>Hvorfor nå?</dt><dd>{s.ki?.hvorforNaa ? forsteSetning(s.ki.hvorforNaa) : hvorforNaRegel(s)}</dd>
      </dl>
      {sel.length > 0 && <p className="eyebrow ms-eks">Eksempler på virksomheter som bør vurderes</p>}
      <LogoRad selskaper={sel} />
      <p className="ks-sak-meta">
        <PrioMerke p={p} />
        <span>{s.type}</span>
        {s.dato && <span>{dato(s.dato)}</span>}
        <Frist s={s} />
        {s.maritim?.prosess && <span className="ks-ki-merke">Fast overvåking: {s.maritim.prosess}</span>}
        {s.ki?.varsle && <span className="ks-ki-merke ks-ki-varsel">Ny utvikling</span>}
        {s.kildegrunnlag?.status === 'begrenset' && <span className="ks-ki-merke ks-ki-usikker">Begrenset kildegrunnlag</span>}
      </p>
    </li>
  );
}

function UtviklingKort({ u }: { u: Utvikling }) {
  const p = prioUtvikling(u);
  return (
    <li className="ks-sak" onClick={() => tilSak(u.id, 'salg')}>
      <Etikett deler={['Selskapsutvikling', u.typeNavn, u.kilde]} />
      <h3 className="ks-sak-tittel"><button className="lenkeknapp" onClick={(e) => { e.stopPropagation(); tilSak(u.id, 'salg'); }}>{u.tittel}</button></h3>
      <dl className="ks-fire">
        <dt>Hva skjer?</dt><dd>{forsteSetning(u.hva)}</dd>
        <dt>Hvorfor relevant?</dt><dd>{forsteSetning(u.relevans)}</dd>
        <dt>Hva kan vi bistå med?</dt><dd>{forsteSetning(u.behov)}<span className="tilbud">{u.tjenester.map((t) => <span key={t} className="tilbud-merke">{t}</span>)}</span></dd>
        <dt>Hvorfor nå?</dt><dd>{forsteSetning(u.hvorforNaa)}</dd>
      </dl>
      <LogoRad selskaper={u.selskaper} />
      <p className="ks-sak-meta"><PrioMerke p={p} /><span>{dato(u.dato)}</span>{!u.ki && <span className="ks-ki-merke ks-ki-usikker">Ikke vurdert</span>}</p>
    </li>
  );
}

/** Individuell vurdering per virksomhet i saksprofilen: segment, side (kostnad eller marked) og hvorfor */
function Virksomheter({ s }: { s: MSak }) {
  const e = s.maritim?.eksempler || [];
  const ki = new Map((s.ki as { selskaper?: { orgnr: string; hvorfor: string }[] } | undefined)?.selskaper?.map((x) => [x.orgnr, x.hvorfor]) || []);
  if (!e.length && !s.maritim?.prosess) return null;
  return (
    <Seksjon tittel="Virksomheter som bør vurderes">
      {s.maritim?.prosess && <p className="liten-tekst">Saken hører til en prosess WA Maritim følger fast: <b>{s.maritim.prosess}</b>.</p>}
      {!!s.maritim?.segmenter.length && <p className="liten-tekst">{relevansRegel(s)}</p>}
      <ul className="ks-selskaper">{e.map((x) => (
        <li key={x.orgnr}><div className="ks-sel-rad">
          <PaLogo navn={x.navn} logo={x.logo} />
          <span className="ks-sel-navn"><b>{x.navn}</b><span className="ms-rolle">{x.segmentNavn} · {ROLLE[x.rolle]}</span><span className="dempet liten-tekst">{ki.get(x.orgnr) || x.grunn}</span></span>
        </div></li>
      ))}</ul>
      <Metode>Eksemplene er valgt med faste regler: saken må nevne både en mekanisme (for eksempel klimakrav eller avgift) og segmentet. Virksomheter der egen beskrivelse treffer saken, vises først. Segmenttilhørighet alene er ikke nok; vurder hver virksomhet før kontakt.</Metode>
    </Seksjon>
  );
}

function UtviklingProfil({ u }: { u: Utvikling }) {
  return (
    <div className="ks ks-profil">
      <p className="tilbake"><a className="lenkeknapp" href="#kunder/salg">← Tilbake</a></p>
      <Etikett deler={['Selskapsutvikling', u.typeNavn, u.kilde]} />
      <h2 className="sidetittel ks-profil-tittel">{u.tittel}</h2>
      <p className="ks-sak-meta"><PrioMerke p={prioUtvikling(u)} /><span>{dato(u.dato)}</span><a href={u.url} target="_blank" rel="noreferrer">Les saken hos {u.kilde}</a></p>
      <div className="ks-deler">
        <section><h3>Hva skjer?</h3><p>{u.hva}</p></section>
        <section><h3>Hvorfor relevant?</h3><p>{u.relevans}</p></section>
        <section><h3>Hva kan vi bistå med?</h3><p>{u.behov}</p><p className="tilbud">{u.tjenester.map((t) => <span key={t} className="tilbud-merke">{t}</span>)}</p></section>
        <section><h3>Hvorfor nå?</h3><p>{u.hvorforNaa}</p></section>
      </div>
      {u.ki && <p className="liten-tekst"><b>Vurdering:</b> {u.ki.prioritetGrunn}</p>}
      <Seksjon tittel="Virksomheter">
        <ul className="ks-selskaper">{u.selskaper.map((x) => (
          <li key={x.orgnr}><div className="ks-sel-rad"><PaLogo navn={x.navn} logo={x.logo} /><span className="ks-sel-navn"><b>{x.navn}</b>{x.kunde && <span className="status-merke" style={{ ['--sf' as string]: '#2E9E6E' }}>Kunde</span>}<span className="dempet liten-tekst">{x.segment || 'Maritim næring'}</span></span></div></li>
        ))}</ul>
      </Seksjon>
      <Metode>Hendelsen er funnet med faste regler i nyheter og fagmedier og nevner selskapet ved navn. Fagmedier er signaler som må undersøkes videre. Startprioriteten følger hendelsestypen; en stor kontrakt er ikke en salgsmulighet i seg selv. KI-agenten vurderer de viktigste hendelsene innenfor det felles budsjettet.</Metode>
    </div>
  );
}

/** «Hvorfor relevant?» for en fast prosess: hvem som får kostnaden og hvem som får et marked */
function relevansProsess(p: MProsess) {
  const seg = p.maritim?.segmenter || [];
  const del = (r: string) => seg.filter((x) => x.rolle === r).map((x) => x.navn.toLowerCase());
  const k = del('kostnad'), m = del('marked'), b = del('berort');
  const t = [k.length && `Kan gi kostnader for ${k.join(' og ')}.`, m.length && `Kan gi et marked for ${m.join(' og ')}.`, b.length && `Berører ${b.join(' og ')}.`].filter(Boolean).join(' ');
  return t || 'Kan endre rammevilkårene for maritim næring.';
}
const hvorforNaProsess = (p: MProsess) => (p.sist
  ? `Nytt treff ${dato(p.sist)}: ${p.treff[0]?.tittel || 'se treff'}. Prosessen pågår; avklar hvor selskapene kan bidra.`
  : 'Prosessen er varslet, men ingen dokumenter er funnet ennå. Avklar tidlig hvor selskapene kan bidra.');

function ProsessKort({ p }: { p: MProsess }) {
  const id = `p-${p.id}`;
  return (
    <li className="ks-sak ks-fase-tidlig" onClick={() => tilSak(id, 'salg')}>
      <Etikett deler={['Tidlig signal', 'Maritim politikk', kortAvsender(p.ansvarlig) || 'Fast overvåking']} />
      <h3 className="ks-sak-tittel"><button className="lenkeknapp" onClick={(e) => { e.stopPropagation(); tilSak(id, 'salg'); }}>{p.navn}</button></h3>
      <dl className="ks-fire">
        <dt>Hva skjer?</dt><dd>{p.bakgrunn}</dd>
        <dt>Hvorfor relevant?</dt><dd>{relevansProsess(p)}</dd>
        <dt>Hva kan vi bistå med?</dt><dd>{p.inngang}</dd>
        <dt>Hvorfor nå?</dt><dd>{hvorforNaProsess(p)}</dd>
      </dl>
      {!!p.maritim?.eksempler.length && <p className="eyebrow ms-eks">Eksempler på virksomheter som bør vurderes</p>}
      <LogoRad selskaper={p.maritim?.eksempler || []} />
      <p className="ks-sak-meta"><PrioMerke p={prioProsess(p)} /><span className="ks-ki-merke">Fast overvåking</span><span>{p.antall} treff</span></p>
    </li>
  );
}

function ProsessProfil({ p }: { p: MProsess }) {
  const e = p.maritim?.eksempler || [];
  return (
    <div className="ks ks-profil">
      <p className="tilbake"><a className="lenkeknapp" href="#kunder/salg">← Tilbake</a></p>
      <Etikett deler={['Tidlig signal', 'Maritim politikk', kortAvsender(p.ansvarlig) || 'Fast overvåking']} />
      <h2 className="sidetittel ks-profil-tittel">{p.navn}</h2>
      <p className="ks-sak-meta"><PrioMerke p={prioProsess(p)} />{p.sist ? <span>Siste treff {dato(p.sist)}</span> : <span>Ingen treff ennå</span>}</p>
      <div className="ks-deler">
        <section><h3>Hva skjer?</h3><p>{p.bakgrunn}</p></section>
        <section><h3>Hvorfor relevant?</h3><p>{relevansProsess(p)}</p></section>
        <section><h3>Hva kan vi bistå med?</h3><p>{p.inngang}</p></section>
        <section><h3>Hvorfor nå?</h3><p>{hvorforNaProsess(p)}</p></section>
      </div>
      {e.length > 0 && <Seksjon tittel="Virksomheter som bør vurderes">
        <ul className="ks-selskaper">{e.map((x) => (
          <li key={x.orgnr}><div className="ks-sel-rad">
            <PaLogo navn={x.navn} logo={x.logo} />
            <span className="ks-sel-navn"><b>{x.navn}</b><span className="ms-rolle">{x.segmentNavn} · {ROLLE[x.rolle]}</span><span className="dempet liten-tekst">{x.grunn}</span></span>
          </div></li>
        ))}</ul>
      </Seksjon>}
      <Seksjon tittel={`Treff (${p.antall})`}>{p.treff.length ? <ul className="ms-treff">{p.treff.map((t, i) => (
        <li key={i}>{t.sak ? <button className="lenkeknapp" onClick={() => tilSak(t.sak!, 'salg')}>{t.tittel}</button> : t.url ? <a href={t.url} target="_blank" rel="noreferrer">{t.tittel}</a> : t.tittel} <span className="dempet liten-tekst">{t.kilde}{t.dato ? ` · ${dato(t.dato)}` : ''}</span></li>
      ))}</ul> : <p className="tomt">Ingen dokumenter eller nyheter funnet ennå.</p>}</Seksjon>
      <Metode>Prosessen følges fast fra første dag, også før noe er publisert. Eksemplene er valgt med faste regler fra prosessbeskrivelsen og viser både hvem som får kostnaden og hvem som får et marked. Segmenttilhørighet alene er ikke nok; vurder hver virksomhet før kontakt. Ingen antatte frister.</Metode>
    </div>
  );
}

// ---------- Salgsmuligheter ----------
type Rad = { art: 'sak'; s: MSak; p: Prio; dato: string } | { art: 'utvikling'; u: Utvikling; p: Prio; dato: string } | { art: 'prosess'; pr: MProsess; p: Prio; dato: string };
const radId = (x: Rad) => (x.art === 'sak' ? x.s.id : x.art === 'utvikling' ? x.u.id : `p-${x.pr.id}`);
const radTittel = (x: Rad) => (x.art === 'sak' ? x.s.tittel : x.art === 'utvikling' ? x.u.tittel : x.pr.navn);
const radType = (x: Rad) => (x.art === 'sak' ? 'Politikk' : x.art === 'utvikling' ? x.u.typeNavn : 'Fast overvåking');
const radSelskaper = (x: Rad) => (x.art === 'sak' ? eksempelSelskaper(x.s) : x.art === 'utvikling' ? x.u.selskaper : x.pr.maritim?.eksempler || []);
/** Faste prosesser: Følg med til det kommer nytt; Middels når det er treff siste 30 dager */
const prioProsess = (p: MProsess): Prio => (p.sist && p.sist >= new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10) ? 'middels' : 'følg');
function useRader(r: MTilstand, medProsesser = false) {
  return useMemo(() => {
    const grense = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
    const saker: Rad[] = r.saker.filter((s) => (s.dato || '') >= grense || (s.frist?.dager ?? -1) >= 0 || s.maritim?.prosess).map((s) => ({ art: 'sak', s, p: prioSak(s), dato: s.dato || '' }));
    const utv: Rad[] = (r.utvikling || []).map((u) => ({ art: 'utvikling', u, p: prioUtvikling(u), dato: u.dato.slice(0, 10) }));
    const pro: Rad[] = medProsesser ? (r.prosesser || []).map((pr) => ({ art: 'prosess', pr, p: prioProsess(pr), dato: pr.sist || '' })) : [];
    // Innen samme prioritet kommer de faste prosessene først: de følges fra første dag
    return [...saker, ...pro, ...utv].sort((a, b) => PRIOREKKE.indexOf(a.p) - PRIOREKKE.indexOf(b.p) || +(b.art === 'prosess') - +(a.art === 'prosess') || b.dato.localeCompare(a.dato));
  }, [r, medProsesser]);
}
function useProfilAdresse(r: MTilstand) {
  // Settes før kortene tegnes. Satt i en effekt pekte de første lenkene til profilsiden i WA Public Affairs.
  settProfilAdresse((o) => (r.nokler?.[o] ? `#kunder/profil/${r.nokler[o]}` : undefined));
}

export function MaritimSalgsmuligheter() {
  return <MedRadar>{(r) => <Salg r={r as MTilstand} />}</MedRadar>;
}
function Salg({ r }: { r: MTilstand }) {
  useProfilAdresse(r);
  const [id] = useUnderside();
  const [type, setType] = useHusk<'alle' | 'politikk' | 'selskap'>('ms/salg:type', 'alle');
  const [visning, setVisning] = useHusk<'sak' | 'selskap'>('ms/salg:visning', 'sak');
  const [ikke, setIkke] = useHusk('ms/salg:ikke', false);
  const [vist, setVist] = useState(20);
  const alle = useRader(r, true);
  const liste = alle.filter((x) => (type === 'alle' || (type === 'politikk') === (x.art !== 'utvikling')) && (ikke || x.p !== 'ikke'));
  useEffect(() => { setVist(20); }, [type, ikke]);
  if (id) {
    const u = r.utvikling?.find((x) => x.id === id);
    if (u) return <UtviklingProfil u={u} />;
    const pr = id.startsWith('p-') && r.prosesser?.find((x) => `p-${x.id}` === id);
    if (pr) return <ProsessProfil p={pr} />;
    return <SaksProfil id={id} r={r} side="salg" foran={(s) => <Virksomheter s={s as MSak} />} />;
  }
  return (
    <div className="ks">
      <div className="lokale-filtre">
        <Segment verdi={type} sett={setType} valg={[{ id: 'alle', navn: 'Alle' }, { id: 'politikk', navn: 'Politikk og rammevilkår' }, { id: 'selskap', navn: 'Selskapsutvikling' }]} />
        <Segment etikett="Visning" verdi={visning} sett={setVisning} valg={[{ id: 'sak', navn: 'Per sak' }, { id: 'selskap', navn: 'Per selskap' }]} />
        <label className="liten-tekst ks-avkrysning"><input type="checkbox" checked={ikke} onChange={(e) => setIkke(e.target.checked)} /> Vis også ikke relevante</label>
      </div>
      <p className="dempet liten-tekst">{PRIOREKKE.filter((p) => ikke || p !== 'ikke').map((p) => `${PRIONAVN[p]}: ${liste.filter((x) => x.p === p).length}`).join(' · ')}. Ingen kontaktes automatisk.</p>
      {visning === 'selskap' ? <PerSelskap rader={liste} /> : <>
        {liste.length ? <ul className="ks-saker">{liste.slice(0, vist).map((x) => x.art === 'sak' ? <SakKortM key={x.s.id} s={x.s} r={r} /> : x.art === 'utvikling' ? <UtviklingKort key={x.u.id} u={x.u} /> : <ProsessKort key={x.pr.id} p={x.pr} />)}</ul> : <p className="tomt">Ingen salgsmuligheter med disse valgene.</p>}
        {vist < liste.length && <button className="knapp knapp--stille vis-flere" onClick={() => setVist(vist + 20)}>Vis flere ({liste.length - vist} til)</button>}
      </>}
      <Metode>
        Politikk og rammevilkår er saker fra den politiske radaren i WA Public Affairs som gjelder skipsfart, havner, havbruk og fiskeri, eller selskaper i WA Maritims register. Analysene deles med WA Public Affairs; samme dokument analyseres ikke to ganger. De åtte faste prosessene for 2027 vises som tidlige signaler fra første dag, også før noe er publisert.
        Selskapsutvikling er kommersielle hendelser i nyheter og fagmedier som nevner et selskap i registeret.
        Prioritet: Høy krever konkret konsekvens, aktuelt rådgivningsbehov og en grunn til å ta kontakt nå (vurdert av KI-agenten eller en rådgiver). Middels er relevant, men behovet må undersøkes. Følg med er tidlig utvikling. Ikke relevant er generell omtale eller saker uten kommersiell betydning.
      </Metode>
    </div>
  );
}

function PerSelskap({ rader }: { rader: Rad[] }) {
  const [vist, setVist] = useState(25);
  const per = useMemo(() => {
    const m = new Map<string, { orgnr: string; navn: string; logo?: string; kunde?: boolean; rader: Rad[]; beste: Prio }>();
    for (const x of rader) {
      const sel = radSelskaper(x);
      for (const y of sel) {
        const e = m.get(y.orgnr) || m.set(y.orgnr, { orgnr: y.orgnr, navn: y.navn, logo: y.logo, kunde: (y as { kunde?: boolean }).kunde, rader: [], beste: 'ikke' }).get(y.orgnr)!;
        e.rader.push(x); if (PRIOREKKE.indexOf(x.p) < PRIOREKKE.indexOf(e.beste)) e.beste = x.p;
      }
    }
    return [...m.values()].sort((a, b) => PRIOREKKE.indexOf(a.beste) - PRIOREKKE.indexOf(b.beste) || b.rader.length - a.rader.length);
  }, [rader]);
  if (!per.length) return <p className="tomt">Ingen selskaper med disse valgene.</p>;
  return <>
    <ul className="ms-selskaper">{per.slice(0, vist).map((x) => (
      <li key={x.orgnr}>
        <div className="ks-sel-rad"><PaLogo navn={x.navn} logo={x.logo} /><span className="ks-sel-navn"><b>{x.navn}</b>{x.kunde && <span className="status-merke" style={{ ['--sf' as string]: '#2E9E6E' }}>Kunde</span>}</span><PrioMerke p={x.beste} /></div>
        <ul className="ms-selskap-saker">{x.rader.slice(0, 4).map((y) => {
          const idx = radId(y);
          return <li key={idx}><button className="lenkeknapp" onClick={() => tilSak(idx, 'salg')}>{radTittel(y)}</button> <span className="dempet liten-tekst">{radType(y)} · {PRIONAVN[y.p]}</span></li>;
        })}{x.rader.length > 4 && <li className="dempet liten-tekst">+ {x.rader.length - 4} til</li>}</ul>
      </li>
    ))}</ul>
    {vist < per.length && <button className="knapp knapp--stille vis-flere" onClick={() => setVist(vist + 25)}>Vis flere ({per.length - vist} til)</button>}
  </>;
}

// ---------- Politisk radar 2027 (Tidlige signaler) ----------
export function MaritimRadar2027() {
  return <MedRadar>{(r) => <Radar2027 r={r as MTilstand} />}</MedRadar>;
}
function Radar2027({ r }: { r: MTilstand }) {
  const l = r.prosesser || [];
  return (
    <Seksjon tittel="Politisk radar 2027">
      <ul className="ms-prosesser">{l.map((p) => (
        <li key={p.id} className="ms-prosess" style={{ borderTop: `4px solid ${temaStil(p.navn).farge}` }}>
          <p className="ms-etikett">{p.ansvarlig || 'Fast overvåking'}{p.sist ? ` · siste treff ${dato(p.sist)}` : ' · ingen treff ennå'}</p>
          <h3 className="med-ikon"><IkonFlis {...temaStil(p.navn)} str={36} />{p.navn}</h3>
          <p className="liten-tekst">{p.bakgrunn}</p>
          <p className="liten-tekst"><b>Rådgivningsinngang:</b> {p.inngang}</p>
          {p.treff.length > 0 && <details className="ks-detaljer"><summary>Treff ({p.antall})</summary>
            <ul className="ms-treff">{p.treff.map((t, i) => (
              <li key={i}>{t.sak ? <button className="lenkeknapp" onClick={() => tilSak(t.sak!, 'salg')}>{t.tittel}</button> : t.url ? <a href={t.url} target="_blank" rel="noreferrer">{t.tittel}</a> : t.tittel} <span className="dempet liten-tekst">{t.kilde}{t.dato ? ` · ${dato(t.dato)}` : ''}</span></li>
            ))}</ul>
          </details>}
        </li>
      ))}</ul>
      <Metode>Prosessene følges fast, også før noe er publisert: PA-radarens saker, eInnsyn, direktoratene, EU, IMO og nyheter. Ingen antatte frister; en dato vises bare når kilden oppgir den.</Metode>
    </Seksjon>
  );
}

// ---------- Ukentlig salgsbrief og varsler (Sammendrag) ----------
export function MaritimBrief() {
  return <MedRadar>{(r) => <Brief r={r as MTilstand} />}</MedRadar>;
}
function Brief({ r }: { r: MTilstand }) {
  useProfilAdresse(r);
  const rader = useRader(r);
  const uke = new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10);
  const to = new Date(Date.now() - 2 * 864e5).toISOString().slice(0, 10);
  const nye = rader.filter((x) => x.dato >= uke && (x.p === 'høy' || x.p === 'middels')).slice(0, 5);
  const varsler = rader.filter((x) => x.p === 'høy' && x.dato >= to);
  const prosesser = (r.prosesser || []).filter((p) => p.sist && p.sist >= new Date(Date.now() - 14 * 864e5).toISOString().slice(0, 10));
  const kontakt = new Map<string, { navn: string; logo?: string; orgnr: string; grunn: string }>();
  for (const x of nye) for (const y of radSelskaper(x).filter((z) => !(z as { kunde?: boolean }).kunde).slice(0, 3)) if (!kontakt.has(y.orgnr)) kontakt.set(y.orgnr, { ...y, grunn: radTittel(x) });
  const kunder = rader.filter((x) => x.dato >= uke && x.p !== 'ikke' && (x.art === 'sak' ? x.s.selskaper.some((y) => y.kunde && y.status !== 'uavklart') : x.art === 'utvikling' && x.u.selskaper.some((y) => y.kunde)));
  const frister = r.saker.filter((s) => (s.frist?.dager ?? -1) >= 0 && (s.frist?.dager ?? 99) <= 45 && prioSak(s) !== 'ikke').sort((a, b) => (a.frist!.dager! - b.frist!.dager!)).slice(0, 8);
  const rad = (x: Rad) => <li key={radId(x)}><button className="lenkeknapp" onClick={() => tilSak(radId(x), 'salg')}>{radTittel(x)}</button> <span className="dempet liten-tekst">{radType(x)} · {PRIONAVN[x.p]} · {dato(x.dato)}</span></li>;
  return (
    <div className="ks">
      {varsler.length > 0 && <div className="ms-varsel"><p className="eyebrow">Viktige funn siste to døgn</p><ul>{varsler.map(rad)}</ul></div>}
      <Seksjon tittel="Ukens viktigste salgsmuligheter">{nye.length ? <ul className="ks-saker">{nye.map((x) => x.art === 'sak' ? <SakKortM key={x.s.id} s={x.s} r={r} /> : x.art === 'utvikling' ? <UtviklingKort key={x.u.id} u={x.u} /> : null)}</ul> : <p className="tomt">Ingen nye muligheter med høy eller middels prioritet siste uke.</p>}</Seksjon>
      <Seksjon tittel="Politiske prosesser å følge">{prosesser.length ? <ul className="ms-treff">{prosesser.map((p) => <li key={p.id}><b>{p.navn}</b> <span className="dempet liten-tekst">siste treff {dato(p.sist!)}: {p.treff[0]?.tittel}</span></li>)}</ul> : <p className="tomt">Ingen nye treff i de faste prosessene siste to uker.</p>}</Seksjon>
      <Seksjon tittel="Selskaper å vurdere kontakt med">{kontakt.size ? <ul className="ks-selskaper">{[...kontakt.values()].slice(0, 10).map((x) => <li key={x.orgnr}><div className="ks-sel-rad"><PaLogo navn={x.navn} logo={x.logo} /><span className="ks-sel-navn"><b>{x.navn}</b><span className="dempet liten-tekst">{x.grunn}</span></span></div></li>)}</ul> : <p className="tomt">Ingen selskaper denne uken.</p>}</Seksjon>
      <Seksjon tittel="Ny utvikling for eksisterende kunder">{kunder.length ? <ul className="ms-treff">{kunder.map(rad)}</ul> : <p className="tomt">Ingen ny utvikling for kundene siste uke.</p>}</Seksjon>
      <Seksjon tittel="Frister og innspillsmuligheter">{frister.length ? <ul className="ms-treff">{frister.map((s) => <li key={s.id}><button className="lenkeknapp" onClick={() => tilSak(s.id, 'salg')}>{s.tittel}</button> <Frist s={s} /></li>)}</ul> : <p className="tomt">Ingen kjente frister de neste 45 dagene.</p>}</Seksjon>
      <p className="dempet liten-tekst">Ingen virksomheter kontaktes eller overføres automatisk til aktiv salgsoppfølging.</p>
      <Metode>Briefen lages av de samme dataene som Salgsmuligheter og oppdateres når radaren og nyhetene kjøres. Varsler vises bare i dashbordet; ingen e-post sendes.</Metode>
    </div>
  );
}
