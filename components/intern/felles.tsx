'use client';
// Plattformen: felles data, navigasjon og små byggeklosser.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { finnTeam } from '@/lib/team';
import { FASE_FARGE, FASE_NAVN } from '@/lib/salgsfaser';
import type { KundeInfo, KundeStatus, PitchFase } from '@/lib/types';
import type { Utvalg } from '@/lib/salgsregler';
import { niva, NIVA_NAVN, plussDager } from '@/lib/intern/kapasitet';
import { hoererTil, INTERN_SEKTORER, sektorInfo, type InternMote, type InternSektor, type Salgsmulighet, type InternSvar, type Radgiver, type Virksomhet } from '@/lib/intern/typer';
import { motestatus, slaSammen } from '@/lib/intern/moter';
import { oppgave } from '../visninger/ks/felles';
import type { Forslagsrad } from '@/lib/intern/arendalsuka';
import { mittNavn, useValgtNavn } from '../plattform/meg';

export { mittNavn, settMittNavn, useValgtNavn } from '../plattform/meg';
/** Rådgiveren som arbeider: den innloggede når identiteten er kjent, ellers navnet valgt i «Du er». */
export function useMeg() {
  const bruker = useContext(InternCtx)?.d.bruker;
  const valgt = useValgtNavn();
  return bruker?.navn || valgt;
}
export type Lagre = (b: Record<string, unknown>) => Promise<{ ok: boolean; id?: string; fantes?: boolean; mulighet?: string; melding?: string; forslag?: { endringer: Forslagsrad[]; beholdes: number } | null }>;
interface Ctx { d: InternSvar; lagre: Lagre; feil: string; settFeil: (t: string) => void; lagrer: boolean }
const InternCtx = createContext<Ctx | null>(null);
export const useIntern = () => useContext(InternCtx)!;

/** «topp» tegnes med en gang, også før dataene er hentet. */
export function InternProvider({ topp, children }: { topp: (d: InternSvar | null) => ReactNode; children: ReactNode }) {
  const [d, setD] = useState<InternSvar | null>(null);
  const [feil, settFeil] = useState('');
  const [lagrer, setLagrer] = useState(false);
  const hent = useCallback(async () => {
    const r = await fetch('/api/intern', { cache: 'no-store' });
    if (r.status === 401) { location.href = '/login'; return; }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) throw new Error(j?.feil);
    setD(j);
  }, []);
  useEffect(() => {
    hent().catch((e) => settFeil(e.message || 'Kunne ikke hente dataene.'));
    // Flere jobber samtidig: hent på nytt når man kommer tilbake til fanen
    const f = () => { if (document.visibilityState === 'visible') hent().catch(() => {}); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, [hent]);
  const lagre: Lagre = useCallback(async (b) => {
    setLagrer(true);
    try {
      const r = await fetch('/api/intern', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ av: mittNavn(), ...b }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { settFeil(j.feil || `Kunne ikke lagre (feil ${r.status}).`); return { ok: false }; }
      settFeil(''); setD(j.data);
      return { ok: true, id: j.id, fantes: j.fantes, mulighet: j.mulighet, melding: j.melding, forslag: j.forslag };
    } catch { settFeil('Fikk ikke kontakt med serveren. Sjekk nettet og prøv igjen.'); return { ok: false }; }
    finally { setLagrer(false); }
  }, []);
  const melding = !d
    ? feil ? <div className="laster lastefeil under-topp">{feil}<button className="knapp knapp-lys" onClick={() => location.reload()}>Prøv igjen</button></div> : <div className="laster under-topp"><span className="spinner" /> Laster …</div>
    : !d.aktivert ? <div className="laster lastefeil under-topp">Lagringen i Vercel er ikke koblet til. Kundedata, kapasitet og oppdrag vises når den er på plass.</div> : null;
  return <>{topp(d?.aktivert ? d : null)}{melding || <InternCtx.Provider value={{ d: d!, lagre, feil, settFeil, lagrer }}>{children}</InternCtx.Provider>}</>;
}

// ---------- Adresser ----------
export const lesHash = () => (typeof location === 'undefined' ? [] : location.hash.slice(1).split('/').map((x) => { try { return decodeURIComponent(x); } catch { return x; } }));
export const til = (...ledd: string[]) => '#' + ledd.map(encodeURIComponent).join('/');
export const ga = (...ledd: string[]) => { location.hash = til(...ledd).slice(1); window.scrollTo({ top: 0 }); };

/** Virksomhetsprofilen i et fagområde. */
export const lenkeI = (s: InternSektor, nokkel: string, orgnr?: string) => (s === 'annet' ? `/intern#kunder/profil/${encodeURIComponent(orgnr || `annet:${nokkel}`)}` : s === 'pa' ? (orgnr || /^\d{9}$/.test(nokkel) ? `/pa#marked/pprofil/${orgnr || nokkel}` : `/pa#marked/pselskaper/${encodeURIComponent(nokkel)}`) : `${sektorInfo(s)!.sti}#kunder/profil/${encodeURIComponent(nokkel)}`);
/** Listen i fagdashbordet, filtrert på samme måte som tallet i Salgsoversikten. */
export const lenkeUtvalg = (s: InternSektor, u: Utvalg, ansvarlig = '') => {
  if (s === 'annet') return `/intern#kunder/register/${s}~${['prospekt', 'tidligere', 'kunde'].includes(u) ? u : 'alle'}`;
  const side = s === 'pa' ? 'marked/pselskaper' : ['kunde', 'prospekt', 'tidligere'].includes(u) ? 'kunder/kontakter' : 'kunder/pitch';
  return `${sektorInfo(s)!.sti}#${side}/${u}${ansvarlig ? `~${encodeURIComponent(ansvarlig)}` : ''}`;
};

// ---------- Tekst og tall ----------
export const datoKort = (s?: string) => (s ? new Date(s.slice(0, 10) + 'T12:00').toLocaleDateString('nb-NO', { day: 'numeric', month: 'short', ...(s.slice(0, 4) !== String(new Date().getFullYear()) ? { year: 'numeric' } : {}) }) : '');
export const kr = (n?: number) => (n == null ? '' : `${Math.round(n).toLocaleString('nb-NO')} kr`);
export const pst = (n: number | null) => (n == null ? '–' : `${Math.round(n * 100)} %`);
export const timer = (n: number) => `${n.toLocaleString('nb-NO', { maximumFractionDigits: 1 })} t`;
export const dagerTil = (fra: string, dato: string) => Math.round((Date.parse(dato) - Date.parse(fra)) / 864e5);
export const omDager = (n: number) => (n === 0 ? 'I dag' : n === 1 ? 'I morgen' : n > 1 ? `${n} dager` : n === -1 ? '1 dag siden' : `${-n} dager siden`);
export const STATUS_NAVN: Record<KundeStatus, string> = { kunde: 'Kunde', prospekt: 'Prospekt', tidligere: 'Tidligere kunde' };
export const STATUS_FARGE: Record<KundeStatus, string> = { kunde: '#1F7A52', prospekt: '#22709E', tidligere: '#6F6B62' };
/** Fasene i salgsprosessen, i rekkefølge. */
export const PIPELINE: PitchFase[] = ['aktuell', 'kontaktet', 'mote', 'avholdt', 'tilbud'];

/** Salgsoppgaven for virksomheten, med samme regler som i dashbordene. */
export const oppgaveFor = (v: Virksomhet, idag: string) => oppgave({ status: v.status, fase: v.fase, ansvarlig: v.ansvarlige[0], moter: slaSammen(v.moter) as unknown as KundeInfo['moter'], sistKontakt: v.sistKontakt, avtaltMote: v.avtaltMote, nesteSteg: v.nesteSteg, nesteDato: v.nesteDato, endret: v.endret, notater: [] }, idag);

// ---------- Byggeklosser ----------
/** Kontaktpersonen hos virksomheten: den første som er registrert, og hvor mange det er ellers. */
export const Kontakt = ({ v }: { v: Virksomhet }) => (v.kontakt ? <span>{v.kontakt.navn}{v.kontakt.rolle && <span className="dempet liten-tekst wi-linje">{v.kontakt.rolle}</span>}{v.kontakt.antall > 1 && <span className="dempet liten-tekst"> +{v.kontakt.antall - 1}</span>}</span> : <span className="dempet">Ikke registrert</span>);
/** Sjeldnere brukte filtre. Åpnes av brukeren, eller når et av filtrene er i bruk. */
export function FlereFiltre({ aktive, children }: { aktive: number; children: ReactNode }) {
  return <details className="wi-flere" open={aktive > 0 || undefined}><summary>Flere filtre{aktive > 0 && ` (${aktive})`}</summary><div className="wi-filtre">{children}</div></details>;
}
export const Merke = ({ tekst, farge }: { tekst: string; farge: string }) => <span className="wi-merke" style={{ color: farge, borderColor: farge }}>{tekst}</span>;
export function StatusMerke({ v }: { v: Pick<Virksomhet, 'status' | 'fase'> }) {
  const vis = v.fase && v.fase !== 'vunnet';
  return <span className="wi-merker">{v.status && <Merke tekst={STATUS_NAVN[v.status]} farge={STATUS_FARGE[v.status]} />}{vis && <Merke tekst={FASE_NAVN[v.fase!]} farge={FASE_FARGE[v.fase!]} />}{!v.status && !vis && <span className="dempet">Ikke satt</span>}</span>;
}
export const SektorMerke = ({ s }: { s: InternSektor }) => { const x = sektorInfo(s)!; return <span className="wi-sektor" style={{ color: x.farge, background: `${x.farge}14` }}>{x.kort}</span>; };

/** Rådgiver ut fra id eller fritt navn fra kunderegistrene. */
export function finnR(liste: Radgiver[], t?: string) {
  if (!t) return undefined;
  const x = finnTeam(t)?.id;
  return liste.find((r) => r.id === t || r.id === x || r.fullt.toLowerCase() === t.toLowerCase() || r.navn.toLowerCase() === t.toLowerCase());
}
export function Person({ t, str = 24, navn = true, lenke = false }: { t?: string; str?: number; navn?: boolean; lenke?: boolean }) {
  const { d } = useIntern();
  if (!t) return <span className="dempet">Ingen</span>;
  const r = finnR(d.radgivere, t);
  const vis = r?.navn || finnTeam(t)?.navn || t;
  const inn = <>
    {r?.bilde ? <img className="avatar" src={`/team/${r.id}.jpg`} alt={navn ? '' : vis} title={r.fullt} width={str} height={str} />
      : <span className="avatar tom" style={{ width: str, height: str, fontSize: str * 0.4 }} title={r?.fullt || t} aria-hidden={navn}>{vis.slice(0, 2)}</span>}
    {navn && <span>{vis}</span>}
  </>;
  return lenke && r ? <a className="wi-person" href={til('kapasitet', 'radgivere', r.id)}>{inn}</a> : <span className="wi-person">{inn}</span>;
}
/** Velg rådgiver. «som» styrer om id eller navn lagres (kunderegistrene bruker navn). */
export function PersonValg({ verdi, sett, som = 'id', tom = 'Ingen' }: { verdi?: string; sett: (v: string) => void; som?: 'id' | 'navn'; tom?: string }) {
  const { d } = useIntern();
  const r = finnR(d.radgivere, verdi);
  return (
    <select value={r ? r[som] : verdi || ''} onChange={(e) => sett(e.target.value)}>
      <option value="">{tom}</option>
      {verdi && !r && <option value={verdi}>{verdi}</option>}
      {d.radgivere.map((x) => <option key={x.id} value={x[som]}>{x.fullt}</option>)}
    </select>
  );
}
export const Felt = ({ etikett, children, bred }: { etikett: string; children: ReactNode; bred?: boolean }) => <label className={`wi-felt${bred ? ' bred' : ''}`}><span>{etikett}</span>{children}</label>;

export function Panel({ tittel, lukk, children }: { tittel: string; lukk: () => void; children: ReactNode }) {
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === 'Escape') lukk(); };
    document.addEventListener('keydown', f);
    return () => document.removeEventListener('keydown', f);
  }, [lukk]);
  return (
    <div className="panel-bakgrunn" onMouseDown={(e) => { if (e.target === e.currentTarget) lukk(); }}>
      <aside className="panel wi-panel" role="dialog" aria-modal="true" aria-label={tittel}>
        <button className="panel-lukk" onClick={lukk} aria-label="Lukk">×</button>
        <h2 className="reg-tittel">{tittel}</h2>
        {children}
      </aside>
    </div>
  );
}
/** Lagre-rad nederst i et skjema, med feilmelding fra serveren. */
export function Handling({ tekst = 'Lagre', sperret, children }: { tekst?: string; sperret?: boolean; children?: ReactNode }) {
  const { lagrer, feil } = useIntern();
  return <><div className="reg-handling"><button className="knapp" disabled={lagrer || sperret}>{lagrer ? 'Lagrer …' : tekst}</button>{children}</div>{feil && <p className="feilmelding" role="alert">{feil}</p>}</>;
}
export const Tomt = ({ children }: { children: ReactNode }) => <p className="wi-tomt">{children}</p>;

/** Belastning som søyle. 100 prosent er streken; det over vises i rødt. */
export function Soyle({ andel, etikett, mangler }: { andel: number | null; etikett?: string; mangler?: number }) {
  if (andel == null) return <span className="dempet liten-tekst">Borte</span>;
  // Uten timer på alle oppdragene er belastningen et minstetall, og ledig tid er ikke bekreftet
  const kjent = niva(andel), n = mangler && kjent === 'ledig' ? 'usikker' : kjent;
  return (
    <span className="wi-soyle" title={`${etikett ? etikett + ': ' : ''}${mangler ? 'minst ' : ''}${pst(andel)}, ${mangler ? `timer mangler på ${mangler === 1 ? 'et oppdrag' : `${mangler} oppdrag`}` : NIVA_NAVN[kjent].toLowerCase()}`}>
      <span className="wi-spor"><span className={`wi-fyll ${n}`} style={{ width: `${Math.min(andel, 1) * 100}%` }} /></span>
      <b className={n}>{pst(andel)}</b>
    </span>
  );
}

// ---------- Salg ----------
/** Én linje i salgsprosessen: en salgsmulighet, eller virksomheten selv når ingen mulighet er skilt ut. */
export interface Salgslinje { id: string; v: Virksomhet; m?: Salgsmulighet; tittel: string; fase?: PitchFase; ansvarlig?: string; verdi?: number; frist?: string; nesteSteg?: string; nesteDato?: string; omrader: InternSektor[] }
export const muligheterFor = (d: InternSvar, v: Virksomhet) => d.muligheter.filter((m) => hoererTil(v, m.virksomhet));
/** Salgsprosess, tilbud og frister bygger på de samme linjene, så et tilbud aldri telles to ganger. */
const harTilbud = (m: Salgsmulighet) => m.fase === 'tilbud' || m.verdi != null || !!m.frist;
export function salgslinjer(d: InternSvar): Salgslinje[] {
  return d.virksomheter.flatMap((v) => {
    const apne = muligheterFor(d, v).filter((m) => m.status === 'apen');
    const linjer: Salgslinje[] = apne.map((m) => ({ id: m.id, v, m, tittel: m.navn, fase: m.fase, ansvarlig: m.ansvarlig, verdi: m.verdi, frist: m.frist, nesteSteg: m.nesteSteg, nesteDato: m.nesteDato, omrader: [m.sektor] }));
    // Salgsmuligheten er styrende: står tilbudet begge steder, telles det bare der
    if (!apne.length || ((v.tilbudsverdi != null || v.tilbudsfrist) && !apne.some(harTilbud))) linjer.push({ id: v.id, v, tittel: v.navn, fase: v.fase, ansvarlig: v.ansvarlige[0], verdi: v.tilbudsverdi, frist: v.tilbudsfrist, nesteSteg: v.nesteSteg, nesteDato: v.nesteDato, omrader: [...new Set(v.deler.map((x) => x.sektor))] });
    return linjer;
  });
}
export const apneTilbud = (d: InternSvar) => salgslinjer(d).filter((l) => l.fase === 'tilbud' || (l.frist && l.frist >= d.idag));

/** Tilbud som står både på virksomheten og på en åpen salgsmulighet */
export const dobleTilbud = (d: InternSvar) => d.virksomheter.flatMap((v) => { const m = v.tilbudsverdi != null || v.tilbudsfrist ? muligheterFor(d, v).filter((x) => x.status === 'apen' && harTilbud(x)) : []; return m.length ? [{ v, m }] : []; });

/** Neste steg for virksomheten: det som skal skje først, enten det står på virksomheten eller på en åpen salgsmulighet. */
export function nesteFor(d: InternSvar, v: Virksomhet): { steg?: string; dato?: string; m?: Salgsmulighet } | undefined {
  const alle = [{ steg: v.nesteSteg, dato: v.nesteDato, m: undefined as Salgsmulighet | undefined }, ...muligheterFor(d, v).filter((m) => m.status === 'apen').map((m) => ({ steg: m.nesteSteg, dato: m.nesteDato, m }))];
  return alle.filter((x) => x.steg || x.dato).sort((a, b) => (a.dato || '9').localeCompare(b.dato || '9'))[0];
}

// ---------- Frister ----------
/** «v» og «m» er virksomheten og salgsmuligheten fristen gjelder, slik at neste steg kan registreres der fristen vises. */
export interface Frist { dato: string; type: 'Tilbudsfrist' | 'Kundemøte' | 'Leveranse' | 'Oppfølging'; hvem?: string; hva: string; kunde?: string; href: string; v?: Virksomhet; m?: Salgsmulighet }
export const FRIST_STIL: Record<Frist['type'], { ikon: string; farge: string }> = { Tilbudsfrist: { ikon: 'dokument', farge: '#7A4FB0' }, Kundemøte: { ikon: 'kalender', farge: '#A35714' }, Leveranse: { ikon: 'mal', farge: '#1F7A52' }, Oppfølging: { ikon: 'samtale', farge: '#22709E' } };
/** Alt med dato på tvers av kunder og oppdrag. Passerte leveranser og oppfølginger blir stående til noen registrerer dem som ferdig eller setter ny dato. */
export function frister(d: InternSvar, dager = 21): Frist[] {
  const slutt = plussDager(d.idag, dager);
  const ut: Frist[] = [];
  for (const v of d.virksomheter) {
    const href = til('kunder', 'profil', v.id);
    for (const m of muligheterFor(d, v)) if (m.status === 'apen') {
      if (m.frist && m.frist >= d.idag) ut.push({ dato: m.frist, type: 'Tilbudsfrist', hvem: m.ansvarlig || v.ansvarlige[0], hva: m.navn, kunde: v.navn, href, v, m });
      if (m.nesteDato) ut.push({ dato: m.nesteDato, type: 'Oppfølging', hvem: m.ansvarlig || v.ansvarlige[0], hva: m.navn, kunde: [v.navn, m.nesteSteg].filter(Boolean).join(' · '), href, v, m });
    }
    if (v.tilbudsfrist && v.tilbudsfrist >= d.idag) ut.push({ dato: v.tilbudsfrist, type: 'Tilbudsfrist', hvem: v.ansvarlige[0], hva: v.navn, href, v });
    const moter = slaSammen(v.moter).filter((x) => motestatus(x, d.idag) === 'kommende');
    for (const x of moter) ut.push({ dato: x.dato, type: 'Kundemøte', hvem: x.moteansvarlig || x.deltakere?.split(',')[0] || x.booketAv || v.ansvarlige[0], hva: v.navn, kunde: x.tema !== 'Møte' ? x.tema : undefined, href, v });
    if (v.nesteMote && !moter.some((x) => x.dato === v.nesteMote)) ut.push({ dato: v.nesteMote, type: 'Kundemøte', hvem: v.ansvarlige[0], hva: v.navn, href, v });
    if (v.nesteDato && v.status !== 'tidligere' && v.fase !== 'ikke-na') ut.push({ dato: v.nesteDato, type: 'Oppfølging', hvem: v.ansvarlige[0], hva: v.navn, kunde: v.nesteSteg, href, v });
  }
  // Virksomheter i salgsprosessen følges opp på salgsmuligheten
  for (const x of d.arendalsuka?.muligheter || []) if (x.nesteDato && !x.mulighet && !x.annetOmrade && x.status !== 'Nei') ut.push({ dato: x.nesteDato, type: 'Oppfølging', hvem: x.ansvarlig, hva: x.hvem, kunde: ['Arendalsuka', x.nesteSteg].filter(Boolean).join(' · '), href: til('arendalsuka', 'program') });
  for (const p of d.prosjekter) if (p.status !== 'ferdig' && p.status !== 'pause') for (const l of p.leveranser) if (!l.ferdig && l.dato) ut.push({ dato: l.dato, type: 'Leveranse', hvem: l.ansvarlig || p.ansvarlig, hva: l.tittel, kunde: [p.navn, p.kundeNavn].filter(Boolean).join(' · '), href: til('prosjekter', 'oppdrag', p.id) });
  return ut.filter((x) => x.dato <= slutt).sort((a, b) => a.dato.localeCompare(b.dato));
}
/** Fagområdene tallene ikke dekker, fordi brukeren ikke er logget inn der eller registeret ikke lot seg lese. */
export function dekning(d: InternSvar) {
  const med = INTERN_SEKTORER.filter((s) => d.sektorer.includes(s.id) && !d.mangler.includes(s.id));
  return { med, uten: INTERN_SEKTORER.filter((s) => !d.sektorer.includes(s.id)), alle: med.length === INTERN_SEKTORER.length && !d.mangler.length };
}
const ramse = (l: ReactNode[]) => l.map((x, i) => <span key={i}>{i > 0 && (i === l.length - 1 ? ' og ' : ', ')}{x}</span>);
/** Sier hvilke fagområder tallene dekker. «bareDelvis» viser linjen bare når noe mangler. */
export function Dekning({ hva, bareDelvis }: { hva: string; bareDelvis?: boolean }) {
  const { d } = useIntern(), { med, uten, alle } = dekning(d);
  if (alle) return bareDelvis ? null : <p className="dempet liten-tekst wi-dekker">{hva} dekker alle fire fagområdene og kundene utenfor dem.</p>;
  return <p className="wi-dekker delvis">{hva} dekker {med.length ? <>bare {ramse(med.map((s) => s.navn))}</> : 'ingen av fagområdene'}, ikke hele byrået.{uten.length > 0 && <> Logg inn på {ramse(uten.map((s) => <a key={s.id} href={`/login?til=${s.id}`}>{s.navn}</a>))} for å få med resten.</>}</p>;
}
/** Kundemøter i en periode, også avtalte møter uten egen møteregistrering. */
type Motelinje = { id?: string; sektor?: InternSektor; dato: string; tid?: string; tema: string; deltakere?: string; eksterne?: string; ansvarlig?: string; sted?: string; nokkel?: string; sektorer?: InternSektor[]; nesteSteg?: string; booketAv?: string; booketDato?: string; gjennomfort?: boolean; moteansvarlig?: string; foringer?: InternMote[] };
export const moterI = (d: InternSvar, fra: string, tilOgMed: string) => d.virksomheter.flatMap((v) => {
  const m = slaSammen(v.moter).filter((x) => x.dato >= fra && x.dato <= tilOgMed).map((x) => ({ v, m: x as Motelinje }));
  return v.avtaltMote && v.avtaltMote >= fra && v.avtaltMote <= tilOgMed && !m.some((x) => x.m.dato === v.avtaltMote) ? [...m, { v, m: { dato: v.avtaltMote, tema: 'Avtalt møte', ansvarlig: v.ansvarlige[0] } }] : m;
}).sort((a, b) => (a.m.dato + (a.m.tid || '')).localeCompare(b.m.dato + (b.m.tid || '')));

/** Navnet på en endring. Merket viser at det kommer fra personlig innlogging, ikke fra «Du er». */
export const hvem = (av?: string, innlogget?: true) => (av && innlogget ? `${av} (innlogget)` : av);
