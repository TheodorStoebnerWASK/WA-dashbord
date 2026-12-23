// Erfaring og teamvalg: hvem har jobbet med hva, og hvem passer til en kunde. Faste regler, ingen KI. Hvert treff har en grunn
// som vises for brukeren. Alt regnes ut i nettleseren fra det brukeren allerede har tilgang til.
import type { KundeStatus } from '../types';
import { finnNavn, motestatus, slaSammen } from './moter';
import { hoererTil, PROSJEKT_STATUS, sektorInfo, type InternSektor, type InternSvar, type KapasitetRad, type Niva, type Radgiver, type Virksomhet } from './typer';

export const NIVAER: Record<Niva, string> = { 1: 'Grunnleggende', 2: 'God', 3: 'Svært god' };

/** Det rådgiveren har gjort for én virksomhet. «id» finnes bare på det som er ført i erfaringsregisteret, og kan endres. */
export interface Erfaring { r: string; type: 'oppdrag' | 'planlagt' | 'erfaring' | 'ansvarlig' | 'cv' | 'salg' | 'mote'; v?: string; navn: string; hva: string; periode?: string; sektor?: InternSektor; naa?: boolean; tjenester?: string[]; id?: string; prosjekt?: string }
/** Oppdrag som er i gang eller gjennomført, og arbeid som er ført på rådgiveren */
export const erOppdrag = (e: Erfaring) => e.type === 'oppdrag' || e.type === 'erfaring';
/** Oppdrag og kundeansvar er arbeid for kunden. Planlagte oppdrag, salgsarbeid og møter er kjennskap. */
export const erArbeid = (e: Erfaring) => erOppdrag(e) || e.type === 'ansvarlig';
/** Slik erfaringen deles opp i visningene */
export const ERFARINGSART: { id: string; navn: string; typer: Erfaring['type'][] }[] = [{ id: 'oppdrag', navn: 'Kundeoppdrag', typer: ['oppdrag', 'erfaring'] }, { id: 'ansvar', navn: 'Kundeansvar', typer: ['ansvarlig'] }, { id: 'cv', navn: 'Fra CV-en', typer: ['cv'] }, { id: 'salg', navn: 'Møter og salg', typer: ['planlagt', 'salg', 'mote'] }];
export const perArt = (l: Erfaring[]) => ERFARINGSART.map((a) => ({ ...a, rader: l.filter((e) => a.typer.includes(e.type)) })).filter((a) => a.rader.length);

const VEKT: Record<string, number> = { '': 0, prospekt: 1, tidligere: 2, kunde: 3 };
export type FinnR = (t?: string) => Radgiver | undefined;
const aar = (fra?: string, til?: string) => { const a = fra?.slice(0, 4), b = til?.slice(0, 4); return a && b && a !== b ? `${a}–${b}` : a && !b ? `fra ${a}` : a || (b ? `til ${b}` : undefined); };
type Data = Pick<InternSvar, 'virksomheter' | 'prosjekter' | 'radgivere' | 'idag'>;

export function erfaringer(d: Data, finn: FinnR): Erfaring[] {
  const ut: Erfaring[] = [];
  const kunde = new Map<string, Virksomhet>(); for (const v of d.virksomheter) for (const id of [v.id, ...(v.tidligere || [])]) kunde.set(id, v);
  for (const p of d.prosjekter) {
    if (!p.kundeNavn && !p.kunde) continue;
    const v = kunde.get(p.kunde || '');
    const med = new Set([finn(p.ansvarlig)?.id, ...p.team.map((t) => t.r)].filter((x): x is string => !!x));
    for (const r of med) ut.push({ r, type: p.status === 'planlagt' ? 'planlagt' : 'oppdrag', v: v?.id, navn: v?.navn || p.kundeNavn!, hva: p.status === 'ferdig' ? p.navn : `${p.navn} (${PROSJEKT_STATUS[p.status].toLowerCase()})`, periode: aar(p.start, p.slutt), sektor: p.sektor, naa: p.status !== 'ferdig', tjenester: p.tjenester, prosjekt: p.id });
  }
  for (const r of d.radgivere) for (const j of r.jobbet || []) {
    const v = kunde.get(j.kunde || '');
    ut.push({ r: r.id, type: 'erfaring', v: v?.id, navn: v?.navn || j.kundeNavn, hva: j.rolle ? `${j.hva} (${j.rolle.toLowerCase()})` : j.hva, periode: aar(j.fra, j.til), sektor: j.sektor, tjenester: j.tjenester, id: j.id });
  }
  const cver = d.radgivere.map((r) => ({ r: r.id, t: [r.kundeerfaring, ...(r.referanser || [])].filter(Boolean).join('\n') })).filter((x) => x.t);
  for (const v of d.virksomheter) {
    const kort = kjent(v.navn);
    if (kort.length > 2) for (const c of cver) if (nevner(c.t, kort)) ut.push({ r: c.r, type: 'cv', v: v.id, navn: v.navn, hva: 'Nevnt i CV-en' });
    // Statusen i rådgiverens eget fagområde avgjør. Er rådgiveren ansvarlig i flere, brukes den høyeste.
    const rolle = new Map<string, KundeStatus | undefined>();
    for (const x of v.deler) { const r = finn(x.ansvarlig)?.id; if (r && (!rolle.has(r) || VEKT[x.status || ''] > VEKT[rolle.get(r) || ''])) rolle.set(r, x.status); }
    for (const [r, s] of rolle) ut.push({ r, type: s === 'kunde' || s === 'tidligere' ? 'ansvarlig' : 'salg', v: v.id, navn: v.navn, hva: s === 'kunde' ? 'Kundeansvarlig' : s === 'tidligere' ? 'Kundeansvarlig, tidligere kunde' : 'Ansvarlig i salgsarbeidet', naa: s !== 'tidligere' });
    const moter = new Map<string, number>(); // bare bekreftede møter, og hvert møte én gang
    for (const m of slaSammen(v.moter)) if (motestatus(m, d.idag) === 'gjennomfort') for (const n of (m.deltakere || '').split(/[,;&/+\n]|\bog\b/)) { const r = n.trim() && finnNavn(finn, n.trim())?.id; if (r) moter.set(r, (moter.get(r) || 0) + 1); }
    for (const [r, x] of moter) ut.push({ r, type: 'mote', v: v.id, navn: v.navn, hva: `${x} ${x === 1 ? 'møte' : 'møter'} siste 12 md.` });
  }
  return ut;
}

/** Tjenester og fag med hvem som kan dem. Rådgivere med høyest nivå står først. */
export interface Kompetanse { id: string; navn: string; tjeneste: boolean; hvem: { r: string; niva?: Niva }[]; vil: string[] }
export function kompetanser(d: Pick<InternSvar, 'radgivere' | 'tjenester'>): Kompetanse[] {
  const lag = (id: string, navn: string, tjeneste: boolean): Kompetanse => ({
    id, navn, tjeneste, vil: d.radgivere.filter((r) => r.vil?.includes(id)).map((r) => r.id),
    hvem: d.radgivere.filter((r) => (tjeneste ? r.kompetanse : r.fag)?.includes(id)).map((r) => ({ r: r.id, niva: r.niva?.[id] })).sort((a, b) => (b.niva || 0) - (a.niva || 0)),
  });
  const fag = [...new Set(d.radgivere.flatMap((r) => r.fag || []))].sort((a, b) => a.localeCompare(b, 'nb'));
  return [...d.tjenester.map((t) => lag(t.id, t.navn, true)), ...fag.map((f) => lag(f, f, false))];
}

/** Kapasiteten i et utsnitt av ukene. Uten planlagte timer i utsnittet er rådgiveren «ikke registrert», ikke ledig. */
export const utsnitt = (k: KapasitetRad, fra: number, antall: number): KapasitetRad => { const uker = k.uker.slice(fra, fra + antall); return { r: k.r, uker, registrert: uker.some((u) => u.planlagt > 0) }; };

export interface Behov { kunde?: Virksomhet; tjenester: string[]; fag: string[]; sektor?: InternSektor | ''; ord: string[]; timer?: number; fra: number; uker: number }
export interface Kandidat {
  r: Radgiver; grunner: string[]; dekker: string[]; merknader: string[]; vekt: number;
  /** Ledige timer per uke i snitt. null når timer ikke er registrert. */
  /** Ledig tid er null, og nokTid er null, når kapasiteten ikke er avklart */
  ledig: number | null; nokTid: boolean | null; /** Står på oppdrag uten planlagte timer, så den ledige tiden er usikker */ usikker?: boolean;
  /** Treffer på dokumentert kundeerfaring, kompetanse eller fagområde. Møter, salg og ønsker alene er ikke grunnlag for et teamforslag. */
  dokumentert: boolean;
}
const kjent = (t: string) => t.toLowerCase().replace(/\b(asa|as|sa|ab|a\/s|group|gruppen|holding|norge|norway)\b/g, ' ').replace(/\s+/g, ' ').trim();
const rx = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Hele ord. Med «start» holder det at ordet begynner slik, så «havbruk» finner «havbruksnæringen». */
const nevner = (tekst: string, t: string, start = false) => new RegExp(`(?<![\\p{L}\\d])${rx(t)}${start ? '' : '(?![\\p{L}\\d])'}`, 'iu').test(tekst);
const NIVAVEKT: Record<Niva, number> = { 1: 1, 2: 3, 3: 4 };
const FELT: [string, (r: Radgiver) => string][] = [['fagkompetansen', (r) => (r.fag || []).join('\n')], ['kundeerfaringen', (r) => r.kundeerfaring || ''], ['referanseprosjektene', (r) => (r.referanser || []).join('\n')], ['tidligere erfaring', (r) => r.erfaring || ''], ['omtalen', (r) => r.omtale || ''], ['utdanningen', (r) => r.utdanning || '']];

export const behovId = { tjeneste: (t: string) => `t:${t}`, fag: (f: string) => `f:${f}`, sektor: (s: string) => `s:${s}`, ord: (o: string) => `o:${o}` };
export function behovsliste(b: Behov, d: Pick<InternSvar, 'tjenester'>): { id: string; navn: string }[] {
  return [...b.tjenester.map((t) => ({ id: behovId.tjeneste(t), navn: d.tjenester.find((x) => x.id === t)?.navn || t })), ...b.fag.map((f) => ({ id: behovId.fag(f), navn: f })),
    ...(b.sektor ? [{ id: behovId.sektor(b.sektor), navn: sektorInfo(b.sektor)!.navn }] : []), ...b.ord.map((o) => ({ id: behovId.ord(o), navn: `«${o}»` }))];
}

/** Rådgiverne som passer til behovet, med de som treffer best først. Den som ikke treffer på noe, er ikke med. */
export function finnKandidater(d: Pick<InternSvar, 'radgivere' | 'tjenester' | 'kapasitet' | 'virksomheter'>, alle: Erfaring[], b: Behov): Kandidat[] {
  const bransje = b.kunde?.bransje, iBransjen = new Set(bransje ? d.virksomheter.filter((v) => v.bransje === bransje && v.id !== b.kunde!.id).map((v) => v.id) : []);
  const kundenavn = b.kunde ? kjent(b.kunde.navn) : '';
  return d.radgivere.map((r) => {
    const grunner: string[] = [], dekker: string[] = [], merknader: string[] = [], mine = alle.filter((e) => e.r === r.id);
    let vekt = 0, kundearbeid = false;
    if (b.kunde) {
      const her = mine.filter((e) => hoererTil(b.kunde!, e.v)), arbeid = her.filter(erArbeid), annet = her.filter((e) => !erArbeid(e) && e.type !== 'cv');
      const cv = kundenavn.length > 2 && FELT.slice(1, 4).find(([, f]) => nevner(f(r), kundenavn));
      if (arbeid.length || cv) kundearbeid = true;
      if (arbeid.length) { vekt += 6; grunner.push(`Har jobbet for ${b.kunde.navn}: ${[...new Set(arbeid.map((e) => e.hva))].join(', ')}`); }
      else if (cv) { vekt += 4; grunner.push(`${b.kunde.navn} er nevnt i ${cv[0]}`); }
      if (annet.length) { vekt += arbeid.length || cv ? 0 : 0.5; grunner.push(`Har møtt eller fulgt opp ${b.kunde.navn}: ${annet.map((e) => e.hva.toLowerCase()).join(', ')}`); }
      const lik = mine.filter((e) => erArbeid(e) && e.v && iBransjen.has(e.v)), navn = [...new Set(lik.map((e) => e.navn))], naa = [...new Set(mine.filter((e) => (erArbeid(e) || e.type === 'planlagt') && e.naa && e.v && iBransjen.has(e.v)).map((e) => e.navn))];
      if (navn.length) { vekt += 2; kundearbeid = true; grunner.push(`Kjenner bransjen fra ${navn.slice(0, 3).join(', ')}${navn.length > 3 ? ` og ${navn.length - 3} til` : ''}`); }
      if (naa.length) merknader.push(`Mulig interessekonflikt: arbeider for ${naa.slice(0, 3).join(', ')}${naa.length > 3 ? ` og ${naa.length - 3} til` : ''} i samme bransje. En rådgiver må vurdere det.`);
    }
    const kan = (id: string, har: boolean, navn: string, behov: string, brukt: Erfaring[]) => {
      const n = r.niva?.[id], vil = r.vil?.includes(id);
      if (har) { dekker.push(behov); vekt += n ? NIVAVEKT[n] : 2; grunner.push(`${navn}${n ? `: ${NIVAER[n].toLowerCase()}` : ''}${vil ? ', vil jobbe mer med dette' : ''}`); }
      else if (vil) { vekt += 0.5; grunner.push(`${navn}: vil jobbe med dette`); }
      if (brukt.length) { vekt += 1; if (!har) { dekker.push(behov); vekt += 1; } grunner.push(`Har arbeidet med ${navn.toLowerCase()} for ${[...new Set(brukt.map((e) => e.navn))].slice(0, 3).join(', ')}`); }
    };
    for (const t of b.tjenester) kan(t, !!r.kompetanse?.includes(t), d.tjenester.find((x) => x.id === t)?.navn || t, behovId.tjeneste(t), mine.filter((e) => erOppdrag(e) && e.tjenester?.includes(t)));
    for (const f of b.fag) kan(f, !!r.fag?.includes(f), f, behovId.fag(f), []);
    if (b.sektor) { const s = b.sektor; if (r.team.includes(s) || r.sektorer?.includes(s) || mine.some((e) => erArbeid(e) && e.sektor === s)) { vekt += 1.5; dekker.push(behovId.sektor(s)); grunner.push(r.team.includes(s) ? `I teamet for ${sektorInfo(s)!.navn}` : `Erfaring fra ${sektorInfo(s)!.navn}`); } }
    for (const o of b.ord) {
      const felt = FELT.find(([, f]) => nevner(f(r), o, true)), jobbet = mine.find((e) => erArbeid(e) && nevner(`${e.navn}\n${e.hva}`, o, true));
      if (jobbet || felt) { vekt += 2; dekker.push(behovId.ord(o)); grunner.push(jobbet ? `«${o}» i arbeid for ${jobbet.navn}` : `«${o}» står i ${felt![0]}`); }
    }
    const rad = d.kapasitet.find((x) => x.r === r.id), k = rad && utsnitt(rad, b.fra, b.uker);
    const borte = !!k?.uker.length && k.uker.every((u) => u.tilgjengelig === 0);
    const ledig = !k?.uker.length || (!k.registrert && !borte) ? null : Math.round((k.uker.reduce((a, u) => a + Math.max(0, u.tilgjengelig - u.planlagt), 0) / k.uker.length) * 10) / 10;
    return { r, grunner, dekker, merknader, vekt, ledig, nokTid: ledig == null ? null : borte || ledig < (b.timer || 0.1) ? false : k!.uker.some((u) => u.mangler) ? null : true, usikker: ledig != null && !borte && k!.uker.some((u) => u.mangler) || undefined, dokumentert: kundearbeid || dekker.length > 0 };
  }).filter((k) => k.vekt > 0).sort((a, b) => b.vekt - a.vekt || (b.ledig ?? -1) - (a.ledig ?? -1) || a.r.fullt.localeCompare(b.r.fullt, 'nb'));
}

/** Forslag til team, bygget på dokumentert erfaring og kompetanse: den som passer best, og deretter den som dekker mest av det som mangler. Den som mangler tid, foreslås ikke.
 *  Er bare kunde eller fagområde valgt, fylles teamet opp med dem som passer best. */
export function foreslaTeam(k: Kandidat[], behov: string[], maks: number): string[] {
  const mulige = k.filter((x) => x.nokTid !== false && x.dokumentert), valgt: Kandidat[] = [];
  const apent = behov.every((b) => b.startsWith('s:'));
  while (valgt.length < maks) {
    const igjen = behov.filter((b) => !valgt.some((v) => v.dekker.includes(b)));
    if (valgt.length && !igjen.length && !apent) break;
    const nye = (x: Kandidat) => igjen.filter((b) => x.dekker.includes(b)).length;
    const neste = mulige.filter((x) => !valgt.includes(x) && (!valgt.length || apent || nye(x))).sort((a, b) => (valgt.length ? nye(b) - nye(a) : 0) || b.vekt - a.vekt)[0];
    if (!neste) break;
    valgt.push(neste);
  }
  return valgt.map((x) => x.r.id);
}
