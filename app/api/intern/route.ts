// Plattformens fellessider: kunder, salg, kapasitet, tjenester, prosjekter og ressurser. Leser og skriver kundedataene i de samme
// registrene som dashbordene bruker, så ingenting registreres to ganger. Beskyttet av middleware.
// Tilgang: bare virksomheter og prosjekter fra dashbordene man er logget inn på. Kapasitet vises for alle, men oppdrag
// fra andre dashbord vises uten navn.
/* eslint-disable @typescript-eslint/no-explicit-any */
import grunntjenester from '@/config/intern/tjenester.json';
import { endreKunder, flyttTilOmrade, kunderAktivert, lesKunder, sammeNavn } from '@/lib/kundeLager';
import { endre } from '@/lib/kunderRute';
import { egenNokkel } from '@/lib/newbiz';
import { dagligKopi, gjenopprett, gjenopprettDokumenter, harEget, provKopi, speil, taKopi } from '@/lib/sikkerhetskopi';
import { ALLE_PERSONER, TEAMS } from '@/lib/team';
import type { KundeInfo, KundeMote } from '@/lib/types';
import { FASE_NAVN } from '@/lib/salgsfaser';
import { endreRadar } from '@/lib/radar/visning';
import { samletFor, radgivere, seKunde, synligBank, tjenester } from '@/lib/intern/data';
import { endreIntern, fasteSelskaper, katalog } from '@/lib/intern/lager';
import { idagNorge, kapasitet, plussDager, ukerFra } from '@/lib/intern/kapasitet';
import { kjernenavn, kontroller, notaterFra, omradeSett, type Kandidat } from '@/lib/intern/kontroll';
import { avvisteForslag, forslagFra, politiskeSaker } from '@/lib/intern/politikk';
import { innloggetMerke, kanAdministrere, kanSeOmrade, kanSeProsjekt, type Tilgangsprofil } from '@/lib/tilgang/modell';
import { tilgangsprofil, utforer } from '@/lib/tilgangServer';
import { brukEndringer, foreslaEndringer, beholdKoblinger, erSolgt, LISTER, vaskDreiebok, vaskRad, type AMulighet, type DListe, type Dreiebok, type Kobling, type Tid } from '@/lib/intern/arendalsuka';
import { erFil } from '@/lib/intern/fil';
import { type Jobbet, INTERN_SEKTORER, hoererTil, MULIGHET_STATUS, PROSJEKT_STATUS, PROSJEKT_VALG, RESSURS_KATEGORIER, sektorInfo, type Salgsmulighet, type InternLager, type InternSektor, type InternSvar, type Lenke, type Prosjekt, type Radgiver, type Tjeneste, type RadgiverInfo, type Virksomhet } from '@/lib/intern/typer';
import { erKommende } from '@/lib/salgsregler';
import { andreForinger, slaSammen } from '@/lib/intern/moter';
import { utenKontakt } from '@/lib/intern/cvbank';
import type { Case } from '@/lib/intern/casebank';
import { sikkerhet } from '@/lib/sikkerhet';
import { administratorer, ssoOppsett } from '@/lib/sso';

const MAKS_ERFARING = 1000;

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const JSONH = { 'Cache-Control': 'private, no-store' };
const svar = (d: unknown, status = 200) => Response.json(d, { status, headers: JSONH });
const KREVER = 'Dette kan bare en administrator gjøre, innlogget med Microsoft';
class Feil extends Error { constructor(m: string, public kode = 400) { super(m); } }

/** Logoen til en virksomhet i dreieboken, fra selskapsregistrene. Navnet må være likt, eller være første ord i navnet til bare ett selskap. */
function logoOppslag(register: { navn: string; logo?: string }[]) {
  const ord = (t: string) => t.toLowerCase().replace(/\b(as|asa|norge|norway)\b/g, '').split(/[^\p{L}\d]+/u).filter(Boolean);
  const likt = new Map<string, string | undefined>(), forste = new Map<string, { n: number; logo?: string }>();
  for (const r of register) {
    const o = ord(r.navn), k = o.join(''); if (!k) continue;
    likt.set(k, likt.get(k) || r.logo);
    const f = forste.get(o[0]); forste.set(o[0], { n: (f?.n || 0) + 1, logo: r.logo });
  }
  return (navn?: string) => { const o = ord(navn || ''); if (!o.length) return undefined; const f = forste.get(o[0]); return likt.get(o.join('')) || (o.length === 1 && f?.n === 1 ? f.logo : undefined); };
}

/** Dreieboken slik brukeren skal se den. Ligger salgsmuligheten i et fagområde uten tilgang, vises raden uten oppfølgingen. */
function dreiebokFor(a: Dreiebok, alle: Salgsmulighet[], synlige: Set<string>, register: { navn: string; logo?: string }[]): Dreiebok {
  const logo = logoOppslag(register);
  const vis = <T extends Tid | AMulighet>(r: T): T => {
    if (!r.mulighet || synlige.has(r.mulighet)) return r;
    const m = alle.find((x) => x.id === r.mulighet), { virksomhet: _v, mulighet: _m, ansvarlig, ...rest } = r;
    if (!m) return { ...rest, ansvarlig } as T;
    if ('nesteSteg' in rest) delete rest.nesteSteg;
    if ('nesteDato' in rest) delete rest.nesteDato;
    if (!('start' in rest)) delete (rest as AMulighet).status;
    return { ...rest, annetOmrade: sektorInfo(m.sektor)?.navn } as T;
  };
  const medLogo = <T extends Tid | AMulighet>(r: T): T => ({ ...vis(r), logo: logo(r.hvem) });
  return { ...a, tider: a.tider.map(medLogo), muligheter: a.muligheter.map(medLogo) };
}
/** Status og pris på bookede tider følger med til salgsmuligheten, så de registreres ett sted. */
function tidTilSalg(d: InternLager, id: string, p: Tilgangsprofil, av: string) {
  const g = d.muligheter.find((x) => x.id === id), tider = (d.arendalsuka?.tider || []).filter((t) => t.mulighet === id);
  if (!g || !tider.length) return;
  const felt: Record<string, unknown> = tider.some((t) => erSolgt(t.status)) ? { status: 'vunnet' } : tider.some((t) => t.status === 'Tilbud sendt') ? { status: 'apen', fase: 'tilbud' } : {};
  const priser = tider.flatMap((t) => (t.pris != null ? [t.pris] : []));
  if (priser.length) felt.verdi = priser.reduce((a, x) => a + x, 0);
  const ny = lagMulighet({ ...g, ...felt }, p, g, { id: g.virksomhet, navn: g.virksomhetNavn }, av);
  d.muligheter = d.muligheter.map((x) => (x.id === id ? ny : x));
}

async function hent(p: Tilgangsprofil): Promise<InternSvar> {
  const har = p.omrader, idag = idagNorge(), uker = ukerFra(idag, 12);
  const { lager: l, virksomheter, mangler, prosjekter, muligheter, katalog: register } = await samletFor(p);
  const rg = radgivere(l, INTERN_SEKTORER.every((s) => kanSeOmrade(p, s.id))).map((r) => (r.jobbet ? { ...r, jobbet: r.jobbet.filter((j) => kanSeOmrade(p, j.sektor)) } : r)), fra = plussDager(idag, -370); // møtestatistikken går tolv måneder tilbake
  return {
    aktivert: true, bruker: p.bruker && { id: p.bruker.id, navn: p.bruker.navn, fullt: p.bruker.fullt }, administrator: kanAdministrere(p), oppsett: { microsoft: !!ssoOppsett(), administratorer: !!administratorer(), egenKopi: harEget() }, sektorer: har, idag, uker, radgivere: rg, mangler, prosjekter, muligheter,
    // Notater, eldre møter og kontaktpersonene hentes når profilen åpnes. Listen får bare navn og rolle på den første.
    virksomheter: virksomheter.map((v) => ({ ...v, kontakter: [], kontakt: v.kontakter[0] && { navn: v.kontakter[0].navn, rolle: v.kontakter[0].rolle, antall: v.kontakter.length }, moter: v.moter.filter((m) => m.dato >= fra) })),
    ...synligBank(l, p, virksomheter), tjenesterBekreftet: l.tjenesterBekreftet,
    skjulteTjenester: tjenester(l, true).map(({ id, navn, beskrivelse }) => ({ id, navn, beskrivelse })),
    arendalsuka: l.arendalsuka && dreiebokFor(l.arendalsuka, l.muligheter, new Set(muligheter.map((m) => m.id)), register.rader),
    kapasitet: kapasitet(rg, uker, l.prosjekter, (x) => (kanSeProsjekt(p, x) ? x.navn : `Oppdrag i ${sektorInfo(x.sektor)?.navn}`)),
  };
}

const STATUSNAVN: Record<string, string> = { kunde: 'Kunde', prospekt: 'Prospekt', tidligere: 'Tidligere kunde' };
/** Virksomhetene som kan slås sammen, og områdene som sier ulike ting. Endrer ingenting. */
async function kontrollFor(p: Tilgangsprofil) {
  const s = await samletFor(p);
  const perKjerne = new Map<string, Kandidat[]>();
  for (const r of s.katalog.rader) if (r.orgnr) { const kj = kjernenavn(r.navn); if (kj) perKjerne.set(kj, [...(perKjerne.get(kj) || []), { orgnr: r.orgnr, navn: r.navn }]); }
  const synlige = Object.fromEntries(Object.entries(s.lager.koblinger).filter(([rad]) => kanSeOmrade(p, rad.split(':')[0])));
  const fast = fasteSelskaper(), perNr = new Map(fast.map((r) => [r.orgnr, r])), perNavn = new Map(fast.map((r) => [sammeNavn(r.navn), r]));
  const marked = (v: Virksomhet) => Object.keys((v.orgnr ? perNr.get(v.orgnr) : perNavn.get(sammeNavn(v.navn)))?.nokler || {}) as InternSektor[];
  return { s, k: kontroller(s.virksomheter, perKjerne, marked, { ...s.lager, koblinger: synlige }, { status: (x) => STATUSNAVN[x] || x, fase: (x) => FASE_NAVN[x as keyof typeof FASE_NAVN] || x }) };
}

export async function GET(req: Request) {
  const q0 = new URL(req.url).searchParams, sok = q0.get('sok'), profil = q0.get('profil');
  const p = await tilgangsprofil();
  if (sok != null) {
    // Søk i selskapsregistrene. Viser hvilke dashbord selskapet står i, og sender ingenting ut av løsningen.
    const q = sok.trim().toLowerCase();
    if (q.length < 2) return svar({ treff: [] });
    const har = p.omrader;
    const treff = (await katalog()).rader.map((r) => { const n = r.navn.toLowerCase(); return { r, n0: r.orgnr === q.replace(/\s/g, '') || n === q ? 0 : n.startsWith(q) ? 1 : n.includes(` ${q}`) ? 2 : n.includes(q) ? 3 : 9 }; })
      .filter((x) => x.n0 < 9).sort((a, b) => a.n0 - b.n0 || a.r.navn.localeCompare(b.r.navn, 'nb')).slice(0, 10)
      .map(({ r }) => ({ orgnr: r.orgnr, navn: r.navn, logo: r.logo, nokler: Object.fromEntries(Object.entries(r.nokler).filter(([s]) => har.includes(s as InternSektor))) }));
    return svar({ treff });
  }
  if (!kunderAktivert()) return svar({ aktivert: false });
  try {
    if (q0.get('sikkerhet')) return kanAdministrere(p) ? svar(await sikkerhet()) : svar({ feil: KREVER }, 403);
    if (q0.get('kontroll')) return svar((await kontrollFor(p)).k);
    if (profil != null) {
      const s = await samletFor(p), v = s.virksomheter.find((x) => x.id === profil);
      if (!v) return svar({ feil: 'Fant ikke virksomheten' }, 404);
      const deler = v.deler.map((d) => ({ sektor: d.sektor, k: s.register[d.sektor]?.[d.nokkel] }));
      return svar({ kontakter: v.kontakter, moter: v.moter, notater: notaterFra(deler), kommentarer: deler.filter((d) => d.k?.kommentar).map((d) => ({ sektor: d.sektor, tekst: d.k!.kommentar, av: d.k!.kommentarAv, innlogget: d.k!.kommentarInnlogget, dato: d.k!.kommentarDato })) });
    }
    await dagligKopi().catch((e) => console.error('Sikkerhetskopi feilet:', (e as Error).message));
    return svar(await hent(p));
  } catch (e) { console.error('Fellessidene:', e); return svar({ feil: 'Kunne ikke hente dataene. Prøv igjen om litt.' }, 500); }
}

// ---------- Kontroll av det som sendes inn ----------
const tekst = (v: unknown, maks = 200) => (typeof v === 'string' ? v.trim().slice(0, maks) || undefined : undefined);
const dato = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
const tall = (v: unknown, maks: number) => { const n = Number(v); return v !== '' && v != null && Number.isFinite(n) && n >= 0 ? Math.min(n, maks) : undefined; };
const liste = (v: unknown, maks = 40, len = 80) => (Array.isArray(v) ? [...new Set(v.map((x) => tekst(x, len)).filter((x): x is string => !!x))].slice(0, maks) : []);
const nyId = (p = '') => p + crypto.randomUUID().slice(0, 8);
/** Bare vanlige nettadresser. Hindrer at en lenke kan kjøre kode i nettleseren. */
function lenke(v: unknown): string | undefined {
  const t = tekst(v, 2000);
  if (!t) return undefined;
  if (erFil(t)) return t;
  try { const u = new URL(t); if (u.protocol === 'https:' || u.protocol === 'http:') return u.href; } catch { /* ugyldig */ }
  throw new Feil('Lenken må være en full adresse som starter med https://');
}
const lenker = (v: unknown): Lenke[] => (Array.isArray(v) ? v.slice(0, 40).map((x: any) => ({ id: tekst(x?.id, 20) || nyId(), tittel: tekst(x?.tittel) || 'Dokument', url: lenke(x?.url)!, type: tekst(x?.type, 20), tekst: tekst(x?.tekst, 1500), kunde: tekst(x?.kunde, 80) })).map((x) => (x.type === 'case' ? { ...x, url: x.url || '' } : x)).filter((x) => x.url || (x.type === 'case' && x.tekst)) : []);

function lagProsjekt(b: any, har: InternSektor[], gammelt: Prosjekt | undefined, stempel: Pick<Prosjekt, 'endret' | 'endretAv' | 'endretInnlogget'>): Prosjekt {
  const navn = tekst(b.navn), sektor = b.sektor as InternSektor;
  if (!navn) throw new Feil('Oppdraget mangler navn');
  if (!har.includes(sektor)) throw new Feil('Velg fagområde', 400);
  const start = dato(b.start), slutt = dato(b.slutt);
  if (start && slutt && slutt < start) throw new Feil('Sluttdatoen er før startdatoen');
  return {
    id: gammelt?.id || nyId('p-'), navn, sektor, beskrivelse: tekst(b.beskrivelse, 2000), kunde: tekst(b.kunde, 80), kundeNavn: tekst(b.kundeNavn), ansvarlig: tekst(b.ansvarlig, 40), start, slutt,
    team: (Array.isArray(b.team) ? b.team : []).slice(0, 30).map((x: any) => ({ r: tekst(x?.r, 40) || '', timer: tall(x?.timer, 80) ?? 0 })).filter((x: any) => x.r),
    status: PROSJEKT_VALG.includes(b.status) || (b.status in PROSJEKT_STATUS && b.status === gammelt?.status) ? b.status : 'pagar', tjenester: liste(b.tjenester),
    leveranser: (Array.isArray(b.leveranser) ? b.leveranser : []).slice(0, 100).map((x: any) => ({ id: tekst(x?.id, 20) || nyId(), tittel: tekst(x?.tittel) || '', dato: dato(x?.dato), ansvarlig: tekst(x?.ansvarlig, 40), ferdig: x?.ferdig ? true : undefined })).filter((x: any) => x.tittel),
    lenker: lenker(b.lenker), ...stempel,
  };
}

/** Kundeendring i ett dashbord, med samme regler som dashbordets egen rute. */
async function skrivKunde(sektor: InternSektor, nokkel: string, b: Record<string, any>, av: string, navn: string | undefined, p: Tilgangsprofil) {
  const feil = await endreKunder((d) => {
    const k: KundeInfo = d[nokkel] || { notater: [] };
    const f = endre(k, b, av, nokkel, false, innloggetMerke(p.bruker));
    if (f) return f;
    if ((nokkel.startsWith('egen-') || sektor === 'annet') && !k.navn && navn) k.navn = navn;
    d[nokkel] = k;
    return null;
  }, sektor);
  if (feil) throw new Feil(feil);
}

/** Retter møter som er ført, uten å røre resten av registreringen. */
const rettMoter = (sektor: InternSektor, nokkel: string, f: (l: KundeMote[]) => KundeMote[], av: string, innlogget?: true) => endreKunder((d) => {
  const k = d[nokkel]; if (!k?.moter) return;
  const for_ = k.moter, idag = idagNorge(); k.moter = f(for_);
  if (k.avtaltMote && for_.some((m) => m.dato === k.avtaltMote) && !k.moter.some((m) => m.dato === k.avtaltMote && erKommende(m, idag))) k.avtaltMote = k.moter.find((m) => erKommende(m, idag))?.dato;
  k.endret = new Date().toISOString(); k.endretAv = av; k.endretInnlogget = innlogget;
}, sektor);
/** Radarens tilstand for et politisk forslag. Historikken følger med. */
async function settForslag(id: string, felt: Record<string, unknown>, av: string, innlogget?: true) {
  await endreRadar((r) => {
    const f = r.muligheter[id];
    r.muligheter[id] = { ...(f || { status: 'ny' }), ...felt, av, innlogget, dato: new Date().toISOString(), historikk: [...(f?.historikk || []), ...(f ? [{ status: f.status, av: f.av, innlogget: f.innlogget, dato: f.dato }] : [])].slice(-10) } as typeof r.muligheter[string];
  });
}
function lagMulighet(b: any, p: Tilgangsprofil, gammel: Salgsmulighet | undefined, v: { id: string; navn: string }, av: string): Salgsmulighet {
  const navn = tekst(b.navn, 160), sektor = (b.sektor ?? gammel?.sektor) as InternSektor, na = new Date().toISOString();
  if (!navn) throw new Feil('Gi salgsmuligheten et navn');
  if (!kanSeOmrade(p, sektor)) throw new Feil('Velg fagområde');
  const ny: Salgsmulighet = {
    id: gammel?.id || nyId('s-'), virksomhet: v.id, virksomhetNavn: v.navn, navn, sektor, status: b.status in MULIGHET_STATUS ? b.status : 'apen',
    fase: ['aktuell', 'kontaktet', 'mote', 'avholdt', 'tilbud'].includes(b.fase) ? b.fase : 'aktuell', ansvarlig: tekst(b.ansvarlig, 60), tjenester: liste(b.tjenester),
    verdi: tall(b.verdi, 1e10), frist: dato(b.frist), nesteSteg: tekst(b.nesteSteg, 500), nesteDato: dato(b.nesteDato), behov: tekst(b.behov, 1000), prosjekt: tekst(b.prosjekt, 20),
    kilde: gammel?.kilde || (b.kilde?.tittel ? { id: tekst(b.kilde.id, 300), tittel: tekst(b.kilde.tittel, 300)!, url: lenke(b.kilde.url) } : undefined),
    historikk: gammel?.historikk || [], opprettet: gammel?.opprettet || na, endret: na, endretAv: av, endretInnlogget: innloggetMerke(p.bruker),
  };
  const hva: string[] = [];
  if (!gammel) hva.push(ny.kilde ? 'Opprettet fra politisk signal' : 'Opprettet');
  else {
    if (gammel.status !== ny.status) hva.push(`Status: ${MULIGHET_STATUS[ny.status]}`);
    if (gammel.fase !== ny.fase) hva.push(`Fase: ${FASE_NAVN[ny.fase]}`);
    if (gammel.ansvarlig !== ny.ansvarlig) hva.push(ny.ansvarlig ? `Ansvarlig: ${ny.ansvarlig}` : 'Ansvarlig fjernet');
    if (gammel.verdi !== ny.verdi) hva.push(ny.verdi == null ? 'Verdi fjernet' : `Verdi: ${ny.verdi.toLocaleString('nb-NO')} kr`);
    if (gammel.frist !== ny.frist) hva.push(ny.frist ? `Frist: ${ny.frist}` : 'Frist fjernet');
    if (gammel.nesteSteg !== ny.nesteSteg && ny.nesteSteg) hva.push(`Neste steg: ${ny.nesteSteg}`);
  }
  if (hva.length) ny.historikk = [...ny.historikk, { dato: na, av, hva: hva.join('. '), innlogget: innloggetMerke(p.bruker) }].slice(-200);
  return ny;
}

/** Handlinger som gjelder registrene for hele byrået. Rettelse av én case går også gjennom «caser». */
const ADMIN = new Set(['slaaSammen', 'ikkeSamme', 'angreSammenslaing', 'timeliste', 'cvbank', 'dreiebok', 'gjenopprett', 'taKopi', 'provKopi', 'gjenopprettDokumenter']);
async function utfor(b: any, p: Tilgangsprofil, av: string): Promise<Record<string, unknown>> {
  if (ADMIN.has(b.type) && !kanAdministrere(p)) throw new Feil(KREVER, 403);
  const har = p.omrader;
  const innlogget = innloggetMerke(p.bruker), stempel = { endret: new Date().toISOString(), endretAv: av, endretInnlogget: innlogget };
  const finn = async (id: unknown) => { const v = (await samletFor(p)).virksomheter.find((x) => x.id === id); if (!v) throw new Feil('Fant ikke virksomheten', 404); return v; };
  switch (b.type) {
    case 'kunde': { // status, fase, ansvarlig, neste steg, møte eller kontaktperson i ett eller flere dashbord
      const v = await finn(b.id);
      const deler = v.deler.filter((d) => (!Array.isArray(b.sektorer) || b.sektorer.includes(d.sektor)) && (!b.nokkel || d.nokkel === b.nokkel));
      if (!deler.length) throw new Feil('Velg fagområde');
      if (b.felt && !b.fra && !Array.isArray(b.sektorer) && new Set(v.deler.map((d) => d.sektor)).size > 1) throw new Feil('Velg hvilke fagområder endringen gjelder');
      const endring: Record<string, any> = {};
      for (const n of ['felt', 'mote', 'kontaktperson'] as const) if (b[n] && typeof b[n] === 'object') endring[n] = b[n];
      if (tekst(b.notat, 4000)) endring.notat = b.notat;
      if (!Object.keys(endring).length) throw new Feil('Ingen endring');
      // Møter og kontaktpersoner registreres ett sted. De vises samlet i WA Intern uansett.
      // Ved retting må endringen treffe registreringen den kom fra
      const sted = b.fra ? deler.find((d) => d.sektor === b.fra) : deler[0], ett = endring.mote || endring.kontaktperson || endring.notat;
      if (ett && !sted) throw new Feil('Fant ikke registreringen', 404);
      if (endring.felt && !ett) for (const d of deler) await skrivKunde(d.sektor, d.nokkel, { felt: endring.felt }, av, v.navn, p);
      if (ett && sted) {
        await skrivKunde(sted.sektor, sted.nokkel, endring, av, v.navn, p); // møtet og neste steg i én lagring
        // Er det samme møtet også ført andre steder, følger dato og utfall med. Ellers blir det stående ubekreftet der.
        const m = endring.mote, fort = m?.id && v.moter.find((x) => x.id === m.id && x.sektor === sted.sektor && x.nokkel === sted.nokkel);
        if (fort) for (const { sektor, nokkel, id } of andreForinger(v.moter, fort)) await rettMoter(sektor, nokkel!, (l) => l.map((x) => (x.id === id ? { ...x, dato: /^\d{4}-\d{2}-\d{2}$/.test(m.dato) ? m.dato : x.dato, gjennomfort: m.gjennomfort === undefined || (m.gjennomfort === true && m.dato > idagNorge()) ? x.gjennomfort : m.gjennomfort, ...(typeof m.gjennomfort === 'boolean' && m.gjennomfort !== x.gjennomfort && { utfall: { av, dato: stempel.endret, innlogget: innloggetMerke(p.bruker) } }) } : x)), av);
      }
      return { id: v.id };
    }
    case 'moteSamme': { // en rådgiver avgjør om to føringer er samme møte. Begge blir stående der de er ført.
      const v = await finn(b.id), alle = slaSammen(v.moter), treff = (r: any) => alle.find((x) => x.foringer.some((y) => y.id === r?.id && y.sektor === r?.sektor));
      const a = treff(b.a), c = treff(b.b);
      if (!a || !c) throw new Feil('Fant ikke møtet', 404);
      if (b.samme === true ? a === c : a === c && a.foringer.length < 2) throw new Feil('Ingen endring');
      const felles = a.foringer.concat(c.foringer).find((x) => x.felles)?.felles || nyId('m-');
      const forste = a === c ? a.foringer.filter((x) => x.id === b.a.id && x.sektor === b.a.sektor) : a.foringer, andre = a === c ? a.foringer.filter((x) => !forste.includes(x)) : c.foringer;
      const holdt = [...a.foringer, ...c.foringer].map((x) => x.gjennomfort).find((x) => x !== undefined);
      for (const [l, mot] of [[forste, andre], [andre, forste]] as const) for (const x of l) await rettMoter(x.sektor, x.nokkel!, (m) => m.map((y) => (y.id !== x.id ? y : b.samme === true
        ? { ...y, felles, ulike: y.ulike?.filter((z) => !mot.some((w) => w.id === z)), gjennomfort: x.gjennomfort === undefined ? holdt ?? y.gjennomfort : y.gjennomfort }
        : { ...y, felles: a === c && l === forste ? undefined : y.felles, ulike: [...new Set([...(y.ulike || []), ...mot.map((w) => w.id)])] })), av, innlogget);
      return { id: v.id };
    }
    case 'gjenopprett': { // ett register tilbake til en sikkerhetskopi. Det tas kopi av dagens innhold først, så det kan angres.
      const ok = await gjenopprett(tekst(b.kopi, 40) || '', tekst(b.fil, 60) || '');
      if (!ok) throw new Feil('Fant ikke sikkerhetskopien', 404);
      return {};
    }
    case 'taKopi': { await taKopi('manuell'); const r = await speil(Date.now() + 40_000); return { melding: r.rest ? `Registrene er kopiert. ${r.rest} filer gjenstår og kopieres i natt.` : `Registrene og dokumentene er kopiert${r.eget ? ' til begge lagrene' : ''}.` }; }
    case 'provKopi': return { melding: (await provKopi()).tekst }; // leser og kontrollerer, endrer ingenting
    case 'gjenopprettDokumenter': { const r = await gjenopprettDokumenter(); return { melding: r.rest ? `${r.antall} filer er satt tilbake. ${r.rest} gjenstår. Kjør på nytt.` : r.antall ? 'Dokumentene som manglet, er satt tilbake.' : 'Ingen dokumenter manglet.' }; }
    case 'nySelskap': { // legg virksomheten inn i ett eller flere dashbord, uten å lage dubletter
      const valgte = (Array.isArray(b.sektorer) ? b.sektorer : []).filter((s: InternSektor) => har.includes(s)) as InternSektor[];
      if (!valgte.length) throw new Feil('Velg minst ett fagområde');
      if (valgte.length > 1 && valgte.includes('annet')) throw new Feil('Velg enten fagområder eller «Utenfor fagområdene»');
      const k = await katalog();
      const rad = b.orgnr ? k.perOrgnr.get(String(b.orgnr)) : k.perNavn.get(sammeNavn(tekst(b.navn))) || undefined;
      const navn = rad?.navn || tekst(b.navn);
      if (!navn) throw new Feil('Selskapet mangler navn');
      const fra = (await samletFor(p)).virksomheter;
      const finnes = fra.find((v) => (rad?.orgnr && v.orgnr === rad.orgnr) || sammeNavn(v.navn) === sammeNavn(navn));
      const orgnr = rad?.orgnr || finnes?.orgnr;
      const felt: Record<string, any> = {};
      for (const n of ['status', 'fase', 'ansvarlig', 'nesteSteg', 'nesteDato']) if (b.felt?.[n]) felt[n] = b.felt[n];
      if (!felt.status && !felt.fase) felt.status = 'prospekt';
      for (const s of valgte) {
        // Finnes selskapet i dashbordets eget register, brukes nøkkelen derfra. Ellers som eget selskap, koblet til org.nr.
        const nokkel = finnes?.deler.find((d) => d.sektor === s)?.nokkel || rad?.nokler[s] || ((s === 'pa' || s === 'annet') && orgnr ? orgnr : egenNokkel(navn));
        await skrivKunde(s, nokkel, { felt: nokkel.startsWith('egen-') ? { ...felt, navn, iRegisteret: true } : felt }, av, navn, p);
        if (nokkel.startsWith('egen-') && orgnr) await endreIntern((d) => { d.koblinger[`${s}:${nokkel}`] = orgnr; });
      }
      const v = (await samletFor(p)).virksomheter.find((x) => (orgnr && x.orgnr === orgnr) || sammeNavn(x.navn) === sammeNavn(navn));
      return { id: v?.id, fantes: !!finnes };
    }
    case 'omrader': { // hvilke fagområder virksomheten hører til. Registreringene i et område som velges bort, flyttes med.
      const v = await finn(b.id), onsket = [...new Set((Array.isArray(b.omrader) ? b.omrader : []).filter((s: InternSektor) => har.includes(s)))] as InternSektor[];
      if (!onsket.length) throw new Feil('Velg minst ett fagområde');
      if (onsket.length > 1 && onsket.includes('annet')) throw new Feil('Velg enten fagområder eller «Utenfor fagområdene»');
      const na = [...new Set(v.deler.map((x) => x.sektor))], bort = v.deler.filter((x) => !onsket.includes(x.sektor)), mal = onsket.find((s) => na.includes(s)) || onsket[0];
      if (bort.length) {
        await taKopi('før endret fagområde');
        const rad = v.orgnr ? (await katalog()).perOrgnr.get(v.orgnr) : undefined;
        const nokkel = v.deler.find((x) => x.sektor === mal)?.nokkel || rad?.nokler[mal] || ((mal === 'pa' || mal === 'annet') && v.orgnr ? v.orgnr : egenNokkel(v.navn));
        for (const x of bort) {
          const fra = (await lesKunder(x.sektor))[x.nokkel];
          if (!fra) continue;
          // Skrives først det nye stedet. Feiler slettingen, står opplysningene begge steder, og flyttingen kan gjentas.
          await endreKunder((d) => {
            const ny = flyttTilOmrade(d[nokkel], fra, sektorInfo(x.sektor)!.navn, av, innlogget);
            if (nokkel.startsWith('egen-')) Object.assign(ny, { navn: v.navn, iRegisteret: true }); else { delete ny.iRegisteret; if (mal === 'annet') ny.navn = v.navn; else delete ny.navn; }
            d[nokkel] = ny;
          }, mal);
          await endreKunder((d) => { if (JSON.stringify(d[x.nokkel]) !== JSON.stringify(fra)) throw new Feil('Virksomheten ble endret av andre samtidig. Prøv igjen.', 409); delete d[x.nokkel]; }, x.sektor);
        }
        const borte = bort.map((x) => x.sektor);
        await endreIntern((d) => {
          for (const x of bort) delete d.koblinger[`${x.sektor}:${x.nokkel}`];
          if (v.orgnr && nokkel.startsWith('egen-')) d.koblinger[`${mal}:${nokkel}`] = v.orgnr;
          d.muligheter = d.muligheter.map((m) => (hoererTil(v, m.virksomhet) && borte.includes(m.sektor) ? { ...m, sektor: mal, ...stempel, historikk: [...m.historikk, { dato: stempel.endret, av, innlogget, hva: `Flyttet fra ${sektorInfo(m.sektor)!.navn} til ${sektorInfo(mal)!.navn}` }] } : m));
          d.prosjekter = d.prosjekter.map((x) => (hoererTil(v, x.kunde) && borte.includes(x.sektor) ? { ...x, sektor: mal } : x));
        });
      }
      const nye = onsket.filter((s) => !na.includes(s) && !(bort.length && s === mal));
      if (nye.length) await utfor({ type: 'nySelskap', orgnr: v.orgnr, navn: v.navn, sektorer: nye, felt: { status: v.status, fase: v.fase, ansvarlig: v.ansvarlige[0], nesteSteg: v.nesteSteg, nesteDato: v.nesteDato } }, p, av);
      const etter = (await samletFor(p)).virksomheter;
      return { id: (etter.find((x) => x.id === v.id) || etter.find((x) => sammeNavn(x.navn) === sammeNavn(v.navn)))?.id };
    }
    case 'tillegg': { // tilbudsverdi, tilbudsfrist og tjenester
      const v = await finn(b.id);
      await endreIntern((d) => {
        const t = { tilbudsverdi: v.tilbudsverdi, tilbudsfrist: v.tilbudsfrist, tjenester: v.tjenester, aktuelle: v.aktuelle, ...d.virksomheter[v.id] };
        if ('tilbudsverdi' in b) t.tilbudsverdi = tall(b.tilbudsverdi, 1e10);
        if ('tilbudsfrist' in b) t.tilbudsfrist = dato(b.tilbudsfrist);
        if ('tjenester' in b) t.tjenester = liste(b.tjenester);
        if ('aktuelle' in b) t.aktuelle = liste(b.aktuelle).filter((x) => !(t.tjenester || []).includes(x));
        d.virksomheter[v.id] = { ...t, ...stempel };
      });
      return { id: v.id };
    }
    case 'mulighet': {
      const m = b.mulighet || {}, id = tekst(m.id, 20);
      const v = await finn(m.virksomhet);
      return { id: await endreIntern((d) => {
        const gammel = id ? d.muligheter.find((x) => x.id === id) : undefined;
        if (id && (!gammel || !kanSeOmrade(p, gammel.sektor) || !hoererTil(v, gammel.virksomhet))) throw new Feil('Fant ikke salgsmuligheten', 404);
        const ny = lagMulighet({ ...gammel, ...m }, p, gammel, v, av), lik = (t: string) => t.toLowerCase().replace(/[^\p{L}\d]/gu, '');
        if (!gammel && d.muligheter.some((x) => x.status === 'apen' && x.sektor === ny.sektor && hoererTil(v, x.virksomhet) && lik(x.navn) === lik(ny.navn))) throw new Feil(`«${ny.navn}» er alt registrert som åpen salgsmulighet for ${v.navn}`, 409);
        if (gammel && b.flyttTilbud === true && (v.tilbudsverdi != null || v.tilbudsfrist)) {
          ny.historikk = [...ny.historikk, { dato: ny.endret, av, hva: `Tilbudet på virksomheten er flyttet hit: ${[v.tilbudsverdi != null ? `${v.tilbudsverdi.toLocaleString('nb-NO')} kr` : 'uten verdi', v.tilbudsfrist && `frist ${v.tilbudsfrist}`].filter(Boolean).join(', ')}`, innlogget: innloggetMerke(p.bruker) }];
          d.virksomheter[v.id] = { tjenester: v.tjenester, aktuelle: v.aktuelle, ...d.virksomheter[v.id], tilbudsverdi: undefined, tilbudsfrist: undefined, ...stempel };
        }
        d.muligheter = gammel ? d.muligheter.map((x) => (x.id === ny.id ? ny : x)) : [...d.muligheter, ny];
        return ny.id;
      }) };
    }
    case 'forslag': { // tildel, avvis, hent tilbake eller følg opp en salgsmulighet fra politisk overvåking
      const id = tekst(b.id, 300) || '';
      const saker = await politiskeSaker(har);
      const f = saker && [...forslagFra(saker.saker, har, saker.radar), ...avvisteForslag(saker.saker, har, saker.radar)].find((x) => x.id === id);
      if (!f) throw new Feil('Fant ikke forslaget', 404);
      if (b.handling === 'avvis') await settForslag(id, { status: 'avvist' }, av, innlogget);
      else if (b.handling === 'tilbake') await settForslag(id, { status: 'ny' }, av, innlogget);
      else if (b.handling === 'tildel') {
        const hvem = tekst(b.ansvarlig, 40);
        if (hvem && !ALLE_PERSONER.some((x) => x.id === hvem)) throw new Feil('Ukjent rådgiver');
        await settForslag(id, { ansvarlig: hvem }, av, innlogget);
      } else if (b.handling === 'folg') {
        const sektor = b.sektor as InternSektor;
        if (!har.includes(sektor)) throw new Feil('Velg fagområde');
        const ansvarlig = tekst(b.ansvarlig, 60) || ALLE_PERSONER.find((x) => x.id === f.ansvarlig)?.navn;
        const finnV = async () => (await samletFor(p)).virksomheter.find((x) => x.orgnr === f.orgnr);
        if (!(await finnV())?.deler.some((x) => x.sektor === sektor)) await utfor({ type: 'nySelskap', orgnr: f.orgnr, navn: f.navn, sektorer: [sektor], felt: { status: 'prospekt', fase: 'aktuell', ansvarlig } }, p, av);
        const v = await finnV();
        if (!v) throw new Feil('Kunne ikke registrere virksomheten', 500);
        const url = /^https?:/.test(f.sak.url || '') ? f.sak.url : undefined;
        const r = await utfor({ type: 'mulighet', mulighet: { virksomhet: v.id, navn: f.sak.tittel, sektor, ansvarlig, behov: f.sak.behov, kilde: { id: f.sak.id, tittel: f.sak.dokTittel || f.sak.tittel, url } } }, p, av);
        await settForslag(id, { status: 'overfort', overfortTil: sektorInfo(sektor)?.navn, navn: f.navn }, av, innlogget);
        return { id: v.id, mulighet: r.id };
      } else throw new Feil('Ukjent handling');
      return {};
    }
    case 'slaaSammen': { // knytter en virksomhet uten org.nr. til riktig org.nr. Registreringene i områdene flyttes ikke.
      const { s, k } = await kontrollFor(p);
      const x = k.sammenslaing.find((y) => y.id === b.id), v = s.virksomheter.find((y) => y.id === b.id);
      if (!x || !v || !x.kandidater.some((y) => y.orgnr === b.orgnr)) throw new Feil('Fant ikke forslaget', 404);
      await taKopi('før sammenslåing');
      await endreIntern((d) => {
        for (const r of x.rader) d.koblinger[`${r.sektor}:${r.nokkel}`] = b.orgnr;
        const fra = d.virksomheter[x.id], til = d.virksomheter[b.orgnr];
        if (fra && til) d.virksomheter[b.orgnr] = { ...fra, ...til, tjenester: [...new Set([...(til.tjenester || []), ...(fra.tjenester || [])])], aktuelle: [...new Set([...(til.aktuelle || []), ...(fra.aktuelle || [])])], ...stempel };
      });
      return { id: b.orgnr };
    }
    case 'ikkeSamme': return endreIntern((d) => { const n = `${tekst(b.id, 80)}~${tekst(b.orgnr, 9)}`; if (!d.ikkeSamme.includes(n)) d.ikkeSamme.push(n); return {}; });
    case 'omradeStemmer': { // fagområdene er kontrollert. Endres de senere, vises virksomheten i kontrollen igjen.
      const v = await finn(tekst(b.id, 80));
      return endreIntern((d) => { d.omradeOk = { ...d.omradeOk, [v.id]: omradeSett(v) }; return {}; });
    }
    case 'angreSammenslaing': {
      const rad = String(b.rad || '');
      if (!kanSeOmrade(p, rad.split(':')[0])) throw new Feil('Fant ikke koblingen', 404);
      await taKopi('før angret sammenslåing');
      return endreIntern((d) => { if (!(rad in d.koblinger)) throw new Feil('Fant ikke koblingen', 404); delete d.koblinger[rad]; return {}; });
    }
    case 'prosjekt': {
      const id = tekst(b.prosjekt?.id, 20), fraSalg = tekst(b.mulighet, 20);
      const kunde = fraSalg ? await finn(b.prosjekt?.kunde) : undefined;
      return { id: await endreIntern((d) => {
        const gammelt = id ? d.prosjekter.find((p) => p.id === id) : undefined;
        if (id && (!gammelt || !kanSeProsjekt(p, gammelt))) throw new Feil('Fant ikke oppdraget', 404);
        const ny = lagProsjekt(b.prosjekt || {}, har, gammelt, stempel);
        if (fraSalg) { // oppdraget opprettes fra en vunnet salgsmulighet hos samme kunde, og knyttes til den
          const m = d.muligheter.find((x) => x.id === fraSalg);
          if (!m || !kanSeOmrade(p, m.sektor) || !hoererTil(kunde!, m.virksomhet)) throw new Feil('Fant ikke salgsmuligheten', 404);
          if (m.status !== 'vunnet') throw new Feil('Salgsmuligheten er ikke vunnet');
          if (m.prosjekt && d.prosjekter.some((x) => x.id === m.prosjekt)) throw new Feil('Salgsmuligheten har allerede et oppdrag');
          Object.assign(m, { prosjekt: ny.id, ...stempel, historikk: [...m.historikk, { dato: stempel.endret, av, innlogget, hva: `Oppdrag opprettet: ${ny.navn}` }].slice(-200) });
        }
        d.prosjekter = gammelt ? d.prosjekter.map((x) => (x.id === ny.id ? ny : x)) : [...d.prosjekter, ny];
        return ny.id;
      }) };
    }
    case 'slettProsjekt': return endreIntern((d) => {
      if (!d.prosjekter.some((x) => x.id === b.id && kanSeProsjekt(p, x))) throw new Feil('Fant ikke oppdraget', 404);
      d.prosjekter = d.prosjekter.filter((x) => x.id !== b.id); return {};
    });
    case 'radgiver': return endreIntern((d) => {
      const r = b.radgiver || {};
      const fast = ALLE_PERSONER.some((p) => p.id === r.id);
      const id = fast || (typeof r.id === 'string' && r.id.startsWith('r-') && d.radgivere[r.id]) ? (r.id as string) : nyId('r-');
      const navn = fast ? undefined : tekst(r.navn, 80);
      if (!fast && !navn) throw new Feil('Rådgiveren mangler navn');
      const fravaer = (Array.isArray(r.fravaer) ? r.fravaer : []).slice(0, 60).map((x: any) => ({ id: tekst(x?.id, 20) || nyId(), fra: dato(x?.fra)!, til: dato(x?.til) || dato(x?.fra)! })).filter((x: any) => x.fra);
      if (fravaer.some((x: any) => x.til < x.fra)) throw new Feil('Fraværet slutter før det starter');
      const g = d.radgivere[id], kompetanse = liste(r.kompetanse), fag = liste(r.fag, 20);
      // Nivå gjelder bare det rådgiveren står med. Ønsker kan også gjelde tjenester rådgiveren ikke leverer ennå.
      const niva = r.niva === undefined ? g?.niva : Object.fromEntries(Object.entries(r.niva || {}).filter(([n, v]) => [1, 2, 3].includes(v as number) && (kompetanse.includes(n) || fag.includes(n)))) as RadgiverInfo['niva'];
      d.radgivere[id] = {
        niva, vil: r.vil === undefined ? g?.vil : liste(r.vil, 60), jobbet: g?.jobbet,
        navn, tittel: tekst(r.tittel, 100), timerUke: tall(r.timerUke, 60), kompetanse, sektorer: liste(r.sektorer).filter((x) => sektorInfo(x)) as InternSektor[],
        erfaring: utenKontakt(tekst(r.erfaring, 4000)), referanser: liste(r.referanser, 40, 200), cv: lenke(r.cv) || (INTERN_SEKTORER.every((s) => kanSeOmrade(p, s.id)) || !erFil(d.radgivere[id]?.cv) ? undefined : d.radgivere[id]!.cv), fravaer,
        omtale: utenKontakt(tekst(r.omtale, 1500)), fag, utdanning: utenKontakt(tekst(r.utdanning, 3000)), bekreft: r.bekreftet ? [] : d.radgivere[id]?.bekreft,
        // Den som ikke ser kundeerfaringen, kan heller ikke slette den
        kundeerfaring: INTERN_SEKTORER.every((s) => kanSeOmrade(p, s.id)) ? utenKontakt(tekst(r.kundeerfaring, 3000)) : d.radgivere[id]?.kundeerfaring, skjult: r.skjult && !fast ? true : undefined, ...stempel,
      };
      return { id };
    });
    case 'jobbet': return endreIntern((d) => { // hvem som har jobbet med hva, når det ikke er ført som oppdrag
      const j = b.jobbet || {}, sektor = j.sektor as InternSektor, kundeNavn = tekst(j.kundeNavn), hva = utenKontakt(tekst(j.hva, 300));
      const r = tekst(b.r, 40) || '', aar = (v: unknown) => (typeof v === 'string' && /^(19|20)\d\d$/.test(v) ? v : undefined);
      if (!ALLE_PERSONER.some((x) => x.id === r) && !(r.startsWith('r-') && d.radgivere[r])) throw new Feil('Velg rådgiver');
      if (!kanSeOmrade(p, sektor)) throw new Feil('Velg fagområde');
      if (!kundeNavn || !hva) throw new Feil('Fyll ut kunde og hva rådgiveren har gjort');
      const fra = aar(j.fra), til = aar(j.til);
      if (fra && til && til < fra) throw new Feil('Sluttåret er før startåret');
      const har = d.radgivere[r]?.jobbet || [], gammel = har.find((x) => x.id === j.id && kanSeOmrade(p, x.sektor));
      const ny = { id: gammel?.id || nyId('j-'), kunde: tekst(j.kunde, 80), kundeNavn, sektor, hva, rolle: tekst(j.rolle, 100), fra, til, tjenester: liste(j.tjenester) };
      d.radgivere[r] = { ...d.radgivere[r], jobbet: gammel ? har.map((x) => (x.id === ny.id ? ny : x)) : [...har, ny], ...stempel };
      if (d.radgivere[r].jobbet!.length > MAKS_ERFARING) throw new Feil('Rådgiveren har for mange registreringer');
      return { id: ny.id };
    });
    case 'timeliste': { // erfaring fra en timeliste. Samme rådgiver, kunde og prosjekt utvider perioden på det som er registrert. Timer lagres ikke.
      const rader = (Array.isArray(b.rader) ? b.rader : []).slice(0, 5000), aar = (v: unknown) => (typeof v === 'string' && /^(19|20)\d\d$/.test(v) ? v : undefined);
      if (!rader.length) throw new Feil('Fant ingen linjer å hente inn');
      if (rader.some((x: any) => !kanSeOmrade(p, x?.sektor))) throw new Feil('Velg fagområde');
      await taKopi('før innhenting av timeliste');
      return endreIntern((d) => {
        const per = new Map<string, Jobbet[]>();
        for (const x of rader) {
          const r = tekst(x.r, 40) || '', kundeNavn = tekst(x.kundeNavn), hva = utenKontakt(tekst(x.hva, 300)) || 'Oppdrag', fra = aar(x.fra), til = aar(x.til);
          if (!kundeNavn || (!ALLE_PERSONER.some((q) => q.id === r) && !(r.startsWith('r-') && d.radgivere[r]))) continue;
          const l = per.get(r) || [...(d.radgivere[r]?.jobbet || [])]; per.set(r, l);
          const i = l.findIndex((j) => j.sektor === x.sektor && sammeNavn(j.kundeNavn) === sammeNavn(kundeNavn) && j.hva.toLowerCase() === hva.toLowerCase());
          if (i < 0) l.push({ id: nyId('j-'), kunde: tekst(x.kunde, 80), kundeNavn, sektor: x.sektor, hva, fra, til });
          else l[i] = { ...l[i], fra: [l[i].fra, fra].filter(Boolean).sort()[0], til: [l[i].til, til].filter(Boolean).sort().pop() };
        }
        for (const [r, jobbet] of per) { if (jobbet.length > MAKS_ERFARING) throw new Feil('For mange linjer per rådgiver. Hent inn en kortere periode.'); d.radgivere[r] = { ...d.radgivere[r], jobbet, ...stempel }; }
        return {};
      });
    }
    case 'slettJobbet': return endreIntern((d) => {
      const g = d.radgivere[b.r], j = g?.jobbet?.find((x) => x.id === b.id);
      if (!j || !kanSeOmrade(p, j.sektor)) throw new Feil('Fant ikke registreringen', 404);
      d.radgivere[b.r] = { ...g, jobbet: g.jobbet!.filter((x) => x.id !== b.id), ...stempel }; return {};
    });
    case 'cvbank': { // CV-banken fra PowerPoint. Fyller tomme felt, og erstatter bare registrerte opplysninger når det er valgt.
      const personer = (Array.isArray(b.personer) ? b.personer : []).slice(0, 60);
      if (!personer.length) throw new Feil('Fant ingen CV-er i filen');
      await taKopi('før innhenting av CV-bank');
      return endreIntern((d) => {
        for (const x of personer) {
          const fast = ALLE_PERSONER.find((q) => q.id === x?.id);
          if (!fast && !(typeof x?.id === 'string' && x.id.startsWith('r-') && d.radgivere[x.id])) continue;
          const g = d.radgivere[x.id] || {};
          const ny: RadgiverInfo = { tittel: tekst(x.tittel, 100), omtale: utenKontakt(tekst(x.omtale, 1500)), fag: liste(x.fag, 20).map((y) => utenKontakt(y)).filter((y): y is string => !!y), erfaring: utenKontakt(tekst(x.erfaring, 4000)), utdanning: utenKontakt(tekst(x.utdanning, 3000)), kundeerfaring: utenKontakt(tekst(x.kundeerfaring, 3000)), cv: lenke(x.cv) };
          const tom = (v: unknown) => v == null || v === '' || (Array.isArray(v) && !v.length);
          const felt = Object.fromEntries(Object.entries(ny).filter(([n, v]) => !tom(v) && (b.erstatt === true || tom(g[n as keyof RadgiverInfo]))));
          // Tjenestene er forslag ut fra fagkompetansen, og erstatter aldri det rådgiveren har valgt
          const gyldig = new Set(tjenester(d).map((t) => t.id)), kompetanse = liste(x.kompetanse).filter((t) => gyldig.has(t));
          if (kompetanse.length && !g.kompetanse?.length) felt.kompetanse = kompetanse;
          if (Object.keys(felt).length) d.radgivere[x.id] = { ...g, ...felt, ...('tittel' in felt ? { bekreft: liste(x.bekreft, 10, 300) } : {}), ...stempel };
        }
        return {};
      });
    }
    case 'tjeneste': { const ser = seKunde(p, (await samletFor(p)).virksomheter), alle = INTERN_SEKTORER.every((s) => har.includes(s.id)); return endreIntern((d) => {
      const t = b.tjeneste || {};
      const fast = grunntjenester.tjenester.some((x) => x.id === t.id);
      const id = fast || (typeof t.id === 'string' && t.id.startsWith('t-') && d.tjenester[t.id]) ? (t.id as string) : nyId('t-');
      const navn = tekst(t.navn, 80);
      if (!navn) throw new Feil('Tjenesten mangler navn');
      // Referansekunder fra dashbord man ikke er logget inn på, beholdes selv om de ikke vises
      const skjulte = (d.tjenester[id]?.referanser || []).filter((x) => !alle && !ser(x));
      // Det samme gjelder casebeskrivelsene til disse kundene
      const far = new Map((d.tjenester[id]?.lenker || []).map((x) => [x.id, x.kunde]));
      const nye = lenker(t.lenker).map((x) => (!x.kunde && far.get(x.id) && !ser(far.get(x.id)!) ? { ...x, kunde: far.get(x.id) } : x));
      d.tjenester[id] = { navn, beskrivelse: tekst(t.beskrivelse, 500) || '', referanser: [...new Set([...skjulte, ...liste(t.referanser, 100)])], lenker: [...(d.tjenester[id]?.lenker || []).filter((x) => x.kunde && !ser(x.kunde) && !nye.some((y) => y.id === x.id)), ...nye], skjult: t.skjult ? true : undefined, ...stempel };
      return { id };
    }); }
    case 'bekreftTjenester': return endreIntern((d) => { d.tjenesterBekreftet = { av, innlogget, dato: stempel.endret }; return {}; });
    case 'ressurs': return endreIntern((d) => {
      const r = b.ressurs || {};
      const url = lenke(r.url), tittel = tekst(r.tittel);
      if (!url || !tittel) throw new Feil('Fyll ut tittel, og legg inn en lenke eller fil');
      if (!RESSURS_KATEGORIER.some((k) => k.id === r.kategori)) throw new Feil('Velg kategori');
      const gammel = d.ressurser.find((x) => x.id === r.id);
      const ny = { id: gammel?.id || nyId('d-'), kategori: r.kategori, tittel, url, mappe: r.mappe && !erFil(url) ? true : undefined, sektor: har.includes(r.sektor) ? r.sektor : undefined, type: ['presentasjon', 'plan'].includes(r.type) ? r.type : undefined, av, innlogget, dato: stempel.endret };
      d.ressurser = gammel ? d.ressurser.map((x) => (x.id === ny.id ? ny : x)) : [...d.ressurser, ny].slice(-2000);
      return { id: ny.id };
    });
    case 'caser': { // casebanken fra PowerPoint, eller én rettet case. Samme tittel erstatter, resten beholdes.
      const inn = (Array.isArray(b.caser) ? b.caser : []).slice(0, 200);
      if (!inn.length) throw new Feil('Fant ingen caser');
      if (inn.length > 1 && !kanAdministrere(p)) throw new Feil(KREVER, 403);
      const ser = seKunde(p, (await samletFor(p)).virksomheter);
      if (inn.length > 1) await taKopi('før innhenting av casebank');
      return { id: await endreIntern((d) => {
        const gyldig = new Set(tjenester(d).map((t) => t.id)), alle = [...(d.caser || [])]; let sist = '';
        const par = (v: unknown, a: string, t: string) => (Array.isArray(v) ? v : []).slice(0, 20).map((x: any) => ({ [a]: tekst(x?.[a], 200) || '', [t]: tekst(x?.[t], 600) || '' })).filter((x) => x[a]) as any[];
        for (const x of inn) {
          const tittel = tekst(x?.tittel, 200), i = alle.findIndex((c) => (x?.id ? c.id === x.id : c.tittel.toLowerCase() === tittel?.toLowerCase()));
          if (!tittel) throw new Feil('Casen mangler tittel');
          if (x.sektor && !har.includes(x.sektor)) throw new Feil('Velg fagområde');
          if (i >= 0 && ((alle[i].sektor && !har.includes(alle[i].sektor!)) || (alle[i].kunde && !ser(alle[i].kunde!)))) throw new Feil('Casen finnes i et fagområde du ikke har tilgang til');
          const ny: Case = { id: i >= 0 ? alle[i].id : nyId('c-'), tittel, sektor: x.sektor || undefined, kunde: tekst(x.kunde, 80), kundeNavn: tekst(x.kundeNavn), ingress: tekst(x.ingress, 2000), utfordring: tekst(x.utfordring, 3000), tiltak: par(x.tiltak, 'navn', 'tekst'), nokler: liste(x.nokler, 20, 300), resultater: par(x.resultater, 'tall', 'tekst'), mangler: x.mangler ? true : undefined, tjenester: liste(x.tjenester).filter((t) => gyldig.has(t)), av, dato: stempel.endret };
          Object.assign(ny, { arkivert: i >= 0 ? alle[i].arkivert : undefined, historikk: [...(i >= 0 ? alle[i].historikk || [] : []), { dato: stempel.endret, av, hva: i >= 0 ? 'Endret' : 'Opprettet', innlogget: innloggetMerke(p.bruker) }].slice(-100) });
          sist = ny.id; if (i >= 0) alle[i] = ny; else alle.push(ny);
        }
        if (alle.length > 1000) throw new Feil('Casebanken er full');
        d.caser = alle; return sist;
      }) };
    }
    // En case arkiveres og kan hentes tilbake. «slettCase» fra en eldre, åpen side arkiverer også.
    case 'arkiverCase': case 'slettCase': { const ser = seKunde(p, (await samletFor(p)).virksomheter), arkiver = b.type === 'slettCase' || b.arkivert !== false; return endreIntern((d) => { const c = d.caser?.find((x) => x.id === b.id); if (!c || (c.sektor && !har.includes(c.sektor)) || (c.kunde && !ser(c.kunde))) throw new Feil('Fant ikke casen', 404); if (!!c.arkivert !== arkiver) Object.assign(c, { arkivert: arkiver || undefined, historikk: [...(c.historikk || []), { dato: stempel.endret, av, hva: arkiver ? 'Arkivert' : 'Hentet tilbake fra arkivet', innlogget: innloggetMerke(p.bruker) }].slice(-100) }); return { id: c.id }; }); }
    case 'slettRessurs': return endreIntern((d) => { d.ressurser = d.ressurser.filter((x) => x.id !== b.id || (x.sektor && !har.includes(x.sektor))); return {}; });
    case 'dreiebok': { // hele dreieboken fra Excel. Finnes den fra før, tas det kopi først.
      const ny = vaskDreiebok(b.dreiebok);
      if (!ny) throw new Feil('Fant ikke tidspunktene i filen');
      const s = await samletFor(p), synlige = new Set(s.muligheter.map((m) => m.id)), finnes = new Set(s.lager.muligheter.map((m) => m.id));
      const laast = (r: Kobling) => !!r.mulighet && finnes.has(r.mulighet) && !synlige.has(r.mulighet); // følges opp i et fagområde brukeren ikke ser
      if (b.sjekk) return { forslag: s.lager.arendalsuka ? foreslaEndringer(s.lager.arendalsuka, ny, laast) : null };
      if (!s.lager.arendalsuka) return endreIntern((d) => { if (d.arendalsuka) throw new Feil('Dreieboken er hentet inn av en annen. Last siden på nytt.', 409); d.arendalsuka = { ...beholdKoblinger(ny), ...stempel }; return {}; });
      const valgt: string[] = Array.isArray(b.valgt) ? b.valgt.filter((x: unknown) => typeof x === 'string').slice(0, 3000) : [];
      if (!valgt.length) throw new Feil('Velg minst én endring');
      await taKopi('før ny dreiebok');
      return endreIntern((d) => {
        const a = d.arendalsuka!, valg = foreslaEndringer(a, ny, laast).endringer.filter((x) => valgt.includes(x.id));
        if (valg.length < new Set(valgt).size) throw new Feil('Dreieboken er endret av en annen. Hent inn filen på nytt.', 409);
        for (const m of brukEndringer(a, valg, () => nyId())) if (d.muligheter.some((x) => x.id === m)) tidTilSalg(d, m, p, av);
        Object.assign(a, stempel);
        return {};
      });
    }
    case 'dreiebokRad': { // én rad i dreieboken: ny, endret eller slettet
      const synlige = new Set((await samletFor(p)).muligheter.map((m) => m.id));
      return endreIntern((d) => {
        const a = d.arendalsuka, l = b.liste as DListe, id = tekst(b.id, 20);
        if (!a || !LISTER.includes(l)) throw new Feil('Fant ikke dreieboken', 404);
        const rader = a[l] as { id: string }[], gammel = rader.find((x) => x.id === id) as (Tid & AMulighet) | undefined;
        if (id && !gammel) throw new Feil('Raden finnes ikke lenger. Last siden på nytt.', 404);
        const finnes = (m?: string) => !!m && d.muligheter.some((x) => x.id === m);
        const laast = finnes(gammel?.mulighet) && !synlige.has(gammel!.mulighet!);
        if (laast && (b.slett || l === 'tider')) throw new Feil('Raden følges opp i et fagområde du ikke er logget inn på.', 403);
        if (b.slett) { if (!gammel || l === 'tider') throw new Feil('Kan ikke slettes'); (a[l] as unknown) = rader.filter((x) => x.id !== id); }
        else {
          const { virksomhet: _v, mulighet: _m, annetOmrade: _o, ...inn } = b.rad || {}; // koblingen settes bare av «arendalKobling» og valget fra pitchlisten
          const ny = vaskRad(l, { ...gammel, ...inn }, gammel?.id || nyId()) as (Tid & AMulighet) | null;
          if (!ny) throw new Feil('Raden mangler navn eller tidspunkt');
          if (inn.lenke && !ny.lenke) throw new Feil('Lenken må være en full adresse som starter med https://');
          let kobling = gammel?.mulighet ? { virksomhet: gammel.virksomhet, mulighet: gammel.mulighet } : undefined;
          if (l === 'tider') {
            const pitch = b.pitch ? a.muligheter.find((x) => x.id === b.pitch) : undefined;
            if (pitch) {
              ny.hvem = pitch.hvem;
              if (finnes(pitch.mulighet) && !synlige.has(pitch.mulighet!)) throw new Feil('Virksomheten følges opp i et fagområde du ikke er logget inn på.', 403);
              kobling = finnes(pitch.mulighet) ? { virksomhet: pitch.virksomhet, mulighet: pitch.mulighet! } : undefined;
            }
            if (ny.status === 'Ledig' || ny.status === 'Ikke til salgs') kobling = undefined; // tiden er frigitt. Salgsmuligheten beholdes i salgsprosessen.
          }
          Object.assign(ny, kobling);
          (a[l] as unknown) = gammel ? rader.map((x) => (x.id === ny.id ? ny : x)) : [...rader, ny].slice(0, 300);
          if (l === 'tider' && kobling && (ny.status !== gammel?.status || ny.pris !== gammel?.pris || gammel?.mulighet !== kobling.mulighet)) tidTilSalg(d, kobling.mulighet, p, av);
        }
        Object.assign(a, stempel);
        return {};
      });
    }
    case 'salgsmaal': { // hvilke arrangementstider som inngår i salgsmålet
      const valg = b.tider && typeof b.tider === 'object' ? b.tider as Record<string, unknown> : {};
      return endreIntern((d) => {
        const a = d.arendalsuka; if (!a) throw new Feil('Dreieboken er ikke lagt inn', 404);
        for (const t of a.tider) if (Object.hasOwn(valg, t.id) && typeof valg[t.id] === 'boolean') t.salgsmaal = valg[t.id] as boolean;
        Object.assign(a, stempel);
        return {};
      });
    }
    case 'arendalKobling': { // legger en rad fra dreieboken inn i det felles kunderegisteret og salgsprosessen, eller fjerner koblingen
      const l = b.liste === 'tider' ? 'tider' as const : 'muligheter' as const, s = await samletFor(p);
      const finnRad = (a?: Dreiebok) => (a?.[l] as (Tid & AMulighet)[] | undefined)?.find((x) => x.id === b.id);
      const rad = finnRad(s.lager.arendalsuka);
      if (!rad?.hvem) throw new Feil('Raden finnes ikke lenger. Last siden på nytt.', 404);
      const koblet = s.lager.muligheter.find((m) => m.id === rad.mulighet);
      if (b.fjern) {
        const m = s.muligheter.find((x) => x.id === rad.mulighet);
        if (!m) throw new Feil('Fant ikke koblingen', 404);
        return endreIntern((d) => { // det som er registrert på salgsmuligheten, blir med tilbake
          const r = finnRad(d.arendalsuka); if (!r) throw new Feil('Raden finnes ikke lenger. Last siden på nytt.', 404);
          delete r.virksomhet; delete r.mulighet; r.ansvarlig = m.ansvarlig;
          if (l === 'muligheter') { r.nesteSteg = m.nesteSteg; r.nesteDato = m.nesteDato; r.status = m.status === 'vunnet' ? 'Bekreftet' : m.status !== 'apen' ? 'Nei' : m.fase === 'tilbud' ? 'Tilbud sendt' : m.fase === 'aktuell' ? 'Ikke kontaktet' : 'Kontaktet'; }
          return {};
        });
      }
      if (koblet) throw new Feil('Raden er allerede i salgsprosessen');
      const sektor = b.sektor as InternSektor;
      if (!kanSeOmrade(p, sektor)) throw new Feil('Velg fagområde');
      const vunnet = erSolgt(rad.status), fase = rad.status === 'Tilbud sendt' ? 'tilbud' : rad.status === 'Kontaktet' ? 'kontaktet' : 'aktuell';
      let vid = tekst(b.virksomhet, 80);
      if (!vid) vid = (await utfor({ type: 'nySelskap', orgnr: b.orgnr, navn: tekst(b.navn) || rad.hvem, sektorer: [sektor], felt: { status: vunnet ? 'kunde' : 'prospekt', fase: vunnet ? undefined : fase, ansvarlig: rad.ansvarlig } }, p, av)).id as string;
      const v = await finn(vid);
      let mid = tekst(b.mulighet, 20);
      if (mid && !s.muligheter.some((m) => m.id === mid && hoererTil(v, m.virksomhet))) throw new Feil('Fant ikke salgsmuligheten', 404);
      if (!mid) mid = (await utfor({ type: 'mulighet', mulighet: { virksomhet: v.id, navn: rad.tema ? `Arendalsuka 2027: ${rad.tema}` : 'Arendalsuka 2027', sektor, status: vunnet ? 'vunnet' : rad.status === 'Nei' ? 'tapt' : 'apen', fase, ansvarlig: rad.ansvarlig, nesteSteg: rad.nesteSteg, nesteDato: rad.nesteDato, verdi: rad.pris } }, p, av)).id as string;
      await endreIntern((d) => {
        const r = finnRad(d.arendalsuka);
        if (!r) throw new Feil('Raden finnes ikke lenger. Last siden på nytt.', 404);
        if (r.mulighet && d.muligheter.some((m) => m.id === r.mulighet)) throw new Feil('Raden er allerede i salgsprosessen');
        r.virksomhet = v.id; r.mulighet = mid;
        if (l === 'tider') tidTilSalg(d, mid!, p, av);
      });
      return { id: v.id, mulighet: mid };
    }
  }
  throw new Feil('Ukjent handling');
}

export async function POST(req: Request) {
  if (!kunderAktivert()) return svar({ feil: 'Lagring er ikke aktivert' }, 503);
  const b = await req.json().catch(() => null);
  if (!b || typeof b !== 'object') return svar({ feil: 'Ugyldig innhold' }, 400);
  try {
    await dagligKopi().catch((e) => console.error('Sikkerhetskopi feilet:', (e as Error).message));
    const p = await tilgangsprofil();
    const r = await utfor(b, p, (await utforer(tekst(b.av, 60))).navn);
    return svar({ ok: true, ...r, data: await hent(p) });
  } catch (e) {
    if (e instanceof Feil) return svar({ feil: e.message }, e.kode);
    console.error('Fellessidene:', e);
    return svar({ feil: 'Kunne ikke lagre akkurat nå. Prøv igjen om litt.' }, 500);
  }
}
