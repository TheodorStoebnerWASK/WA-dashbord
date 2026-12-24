// Dreieboken for Arendalsuka: typer, innlesing fra Excel, kontroll av det som lagres, og summene. Innholdet ligger bare i det private lageret.
import { lesArkene, type Ark, type Zip } from '../xlsx';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { erFil } from './fil';
export const PAKKER = ['Pakke 1 – Lokale og konsept', 'Pakke 2 – Konsept og publikum', 'Pakke 3 – Komplett arrangement'];
export const TID_STATUS = ['Ledig', 'Tilbud sendt', 'Bekreftet', 'Kontrakt signert', 'Ikke til salgs'];
/** Statusene slik de vises i dagsplanen. Verdiene som lagres, er de samme som i Excel-filen. */
export const TID_VALG: [string, string][] = [['Ledig', 'Til salgs'], ['Tilbud sendt', 'Reservert'], ['Bekreftet', 'Booket'], ['Kontrakt signert', 'Booket, kontrakt signert'], ['Ikke til salgs', 'Ikke til salgs']];
export const MULIGHET_STATUSER = ['Ikke kontaktet', 'Kontaktet', 'Tilbud sendt', 'Bekreftet', 'Nei'];
export const UTGIFT_STATUS = ['Bekreftet', 'Venter bekreftelse', 'Tidligfase'];
export const NETTER = ['Mandag', 'Tirsdag', 'Onsdag', 'Torsdag', 'Fredag'];
export const DAGER = ['Mandag 16.', 'Tirsdag 17.', 'Onsdag 18.', 'Torsdag 19.', 'Fredag 20.'];
export const START = '2027-08-16', SLUTT = '2027-08-20';
/** Arrangementstidene ligger på dagtid. Fra dette klokkeslettet leies lokalet ut for kvelden. */
export const KVELD = '17:00';

/** Koblingen til kunderegisteret og salgsmuligheten. Status, ansvarlig og neste steg leses fra salgsmuligheten når den finnes. */
export interface Kobling { virksomhet?: string; mulighet?: string; /** Satt når salgsmuligheten ligger i et fagområde brukeren ikke har tilgang til */ annetOmrade?: string; /** Fra selskapsregistrene ved visning. Lagres ikke. */ logo?: string }
export interface Tid extends Kobling { id: string; start: string; slutt: string; hvem?: string; ansvarlig?: string; pakke?: string; status: string; pris?: number; lenke?: string; notat?: string;
  /** Om tiden inngår i salgsmålet. Uten verdi er det ikke registrert, og «iMaalet» bruker klokkeslettet. */ salgsmaal?: boolean }
export interface AMulighet extends Kobling { id: string; hvem: string; tema?: string; ansvarlig?: string; pakke?: string; status?: string; nesteSteg?: string; /** Når virksomheten skal følges opp */ nesteDato?: string }
export interface Post { id: string; type?: string; hva: string; beskrivelse?: string; hvem?: string; ansvarlig?: string; status?: string; dato?: string; belop?: number }
export interface Rigg { id: string; hva: string; pris?: number; antall?: number; dager?: number }
export interface Natt { id: string; hvem: string; netter: string[] }
export interface HusRad { id: string; hva: string; dager: string[] }
export interface Dreiebok {
  tittel?: string; tider: Tid[]; muligheter: AMulighet[]; utgifter: Post[]; inntekter: Post[]; rigg: Rigg[];
  overnatting: Natt[]; huset: HusRad[]; rom: string[]; avreise?: string; endret?: string; endretAv?: string; endretInnlogget?: true;
}
export type DListe = 'tider' | 'muligheter' | 'utgifter' | 'inntekter' | 'rigg' | 'overnatting' | 'huset';
export const LISTER: DListe[] = ['tider', 'muligheter', 'utgifter', 'inntekter', 'rigg', 'overnatting', 'huset'];

// ---------- Kontroll ----------
const tekst = (v: unknown, maks = 200) => (typeof v === 'string' || typeof v === 'number' ? String(v).trim().slice(0, maks) || undefined : undefined);
const tall = (v: unknown) => { const n = typeof v === 'string' ? Number(v.replace(/[\s\u00a0]/g, '').replace(',', '.')) : Number(v); return v === '' || v == null || !Number.isFinite(n) || n < 0 ? undefined : Math.min(n, 1e9); };
const klokke = (v: unknown) => (typeof v === 'string' && /^([01]\d|2[0-4]):[0-5]\d$/.test(v) ? v : undefined);
const dato = (v: unknown) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : undefined);
const lenke = (v: unknown) => { const t = tekst(v, 2000); if (!t) return undefined; if (erFil(t)) return t; try { const u = new URL(t); return /^https?:$/.test(u.protocol) ? u.href : undefined; } catch { return undefined; } };
const post = (r: any, id: string): Post | null => { const hva = tekst(r.hva); return hva ? { id, hva, type: tekst(r.type, 80), beskrivelse: tekst(r.beskrivelse, 500), hvem: tekst(r.hvem), ansvarlig: tekst(r.ansvarlig, 60), status: tekst(r.status, 60), dato: dato(r.dato), belop: tall(r.belop) } : null; };
const janei = (v: unknown) => (v === true || v === 'ja' ? true : v === false || v === 'nei' ? false : undefined);
/** Én rad slik den skal lagres, eller null når det viktigste mangler. */
export function vaskRad(liste: DListe, r: any, id: string): unknown {
  if (!r || typeof r !== 'object') return null;
  switch (liste) {
    case 'tider': { const start = klokke(r.start), slutt = klokke(r.slutt); return start && slutt && slutt > start ? { id, start, slutt, hvem: tekst(r.hvem), ansvarlig: tekst(r.ansvarlig, 60), pakke: tekst(r.pakke, 80), status: TID_STATUS.includes(r.status) ? r.status : 'Ledig', pris: tall(r.pris), lenke: lenke(r.lenke), notat: tekst(r.notat, 1000), salgsmaal: janei(r.salgsmaal) } : null; }
    case 'muligheter': { const hvem = tekst(r.hvem); return hvem ? { id, hvem, tema: tekst(r.tema, 300), ansvarlig: tekst(r.ansvarlig, 60), pakke: tekst(r.pakke, 80), status: tekst(r.status, 60), nesteSteg: tekst(r.nesteSteg, 500), nesteDato: dato(r.nesteDato) } : null; }
    case 'utgifter': case 'inntekter': return post(r, id);
    case 'rigg': { const hva = tekst(r.hva); return hva ? { id, hva, pris: tall(r.pris), antall: tall(r.antall), dager: tall(r.dager) } : null; }
    case 'overnatting': { const hvem = tekst(r.hvem, 80); return hvem ? { id, hvem, netter: NETTER.filter((n) => Array.isArray(r.netter) && r.netter.includes(n)) } : null; }
    case 'huset': { const hva = tekst(r.hva, 80); return hva ? { id, hva, dager: DAGER.map((_, i) => tekst(r.dager?.[i], 500) || '') } : null; }
  }
}
export function vaskDreiebok(b: any): Dreiebok | null {
  if (!b || typeof b !== 'object') return null;
  const ut: any = { tittel: tekst(b.tittel), avreise: tekst(b.avreise, 60), rom: (Array.isArray(b.rom) ? b.rom : []).slice(0, 30).map((x: unknown) => tekst(x)).filter(Boolean) };
  for (const l of LISTER) ut[l] = (Array.isArray(b[l]) ? b[l] : []).slice(0, 300).map((r: any, i: number) => vaskRad(l, r, `${l.slice(0, 2)}${i + 1}`)).filter(Boolean);
  return ut.tider.length ? ut : null;
}

/** Ny innhenting fra Excel: radene for samme navn beholder koblingen til salgsprosessen og oppfølgingsdatoen, som ikke står i filen. */
export function beholdKoblinger(ny: Dreiebok, gammel?: Dreiebok) {
  const lik = (t?: string) => (t || '').toLowerCase().replace(/\b(as|asa)\b/g, '').replace(/[^\p{L}\d]/gu, '');
  for (const r of ny.muligheter) r.nesteDato ||= gammel?.muligheter.find((x) => lik(x.hvem) !== '' && lik(x.hvem) === lik(r.hvem))?.nesteDato;
  for (const l of ['tider', 'muligheter'] as const) {
    const brukt = new Set<string>();
    for (const r of ny[l]) {
      delete r.virksomhet; delete r.mulighet; delete r.annetOmrade;
      const g = (gammel?.[l] || []).find((x) => x.mulighet && !brukt.has(x.id) && lik(x.hvem) === lik(r.hvem) && lik(r.hvem) !== '' && (l === 'muligheter' || (x as Tid).start === (r as Tid).start));
      if (g) { brukt.add(g.id); r.virksomhet = g.virksomhet; r.mulighet = g.mulighet; }
    }
  }
  return ny;
}

// ---------- Ny innhenting: foreslåtte endringer ----------
/** «ny» er en rad som ikke finnes fra før, «fyll» et tomt felt, «endre» et felt som er registrert med en annen verdi. */
export interface Forslagsrad { id: string; liste: DListe | 'om'; type: 'ny' | 'fyll' | 'endre'; navn: string; rad?: string; felt?: string; fra?: string; til: string; verdi: unknown; merknad?: string }
const FELTNAVN: Record<string, string> = { slutt: 'Slutt', hvem: 'Hvem', ansvarlig: 'Ansvarlig', pakke: 'Pakke', status: 'Status', pris: 'Pris', lenke: 'Lenke', notat: 'Notat', tema: 'Tema', nesteSteg: 'Neste steg', type: 'Type', beskrivelse: 'Beskrivelse', dato: 'Fakturadato', belop: 'Beløp', antall: 'Antall', dager: 'Dager', netter: 'Netter', tittel: 'Tittel', avreise: 'Avreise', rom: 'Rom' };
const SALGSFELT = ['ansvarlig', 'status', 'nesteSteg'];
const likt = (t?: string) => (t || '').toLowerCase().replace(/\b(as|asa)\b/g, '').replace(/[^\p{L}\d]/gu, '');
const tekstAv = (felt: string, v: unknown): string => (Array.isArray(v) ? v.map((x, i) => (felt === 'dager' ? x && `${DAGER[i]}: ${x}` : x)).filter(Boolean).join(', ') : typeof v === 'number' ? v.toLocaleString('nb-NO') : typeof v === 'string' ? v : '');
/** Hva radene heter i listen over endringer */
const radnavn = (l: DListe, r: any): string => (l === 'tider' ? `Kl. ${r.start.replace(':', '.')}${r.hvem ? `, ${r.hvem}` : ''}` : r.hvem && (l === 'muligheter' || l === 'overnatting') ? r.hvem : [r.hva, r.hvem].filter(Boolean).join(', '));
/** Sammenligner filen med dreieboken. Rader og felt som mangler i filen, står urørt og telles bare opp. */
export function foreslaEndringer(gammel: Dreiebok, ny: Dreiebok, laast: (r: Kobling) => boolean = () => false): { endringer: Forslagsrad[]; beholdes: number } {
  const endringer: Forslagsrad[] = [];
  let beholdes = 0;
  const felter = (liste: DListe | 'om', g: any, n: any, navn: string, hopp: string[]) => {
    for (const felt of Object.keys(n)) {
      if (!FELTNAVN[felt] || hopp.includes(felt)) continue;
      const vis = (v: unknown) => (liste === 'tider' && felt === 'status' ? TID_VALG.find(([x]) => x === v)?.[1] || tekstAv(felt, v) : liste === 'tider' && felt === 'slutt' ? tekstAv(felt, v).replace(':', '.') : tekstAv(felt, v)), til = vis(n[felt]), fra = vis(g[felt]);
      if (!til || til === fra) continue;
      endringer.push({ id: [liste, g.id || '', felt, fra, til].join('|').slice(0, 1200), liste, type: fra ? 'endre' : 'fyll', navn, rad: g.id, felt: FELTNAVN[felt], fra: fra || undefined, til, verdi: { [felt]: n[felt] },
        merknad: liste === 'tider' && g.mulighet && felt === 'hvem' && likt(g.hvem) !== likt(n.hvem) ? 'Koblingen til salgsmuligheten fjernes fra tidspunktet. Salgsmuligheten beholdes.' : liste === 'tider' && g.mulighet && (felt === 'status' || felt === 'pris') ? 'Salgsmuligheten oppdateres også.' : undefined });
    }
  };
  felter('om', gammel, { tittel: ny.tittel, avreise: ny.avreise, rom: ny.rom }, 'Generelt', []);
  for (const l of LISTER) {
    const g = gammel[l] as any[], brukt = new Set<string>();
    const finn = (n: any) => {
      const fri = g.filter((x) => !brukt.has(x.id)), samme = (f: string) => (x: any) => likt(x[f]) !== '' && likt(x[f]) === likt(n[f]);
      if (l === 'tider') return fri.find((x) => x.start === n.start);
      if (l === 'muligheter' || l === 'overnatting') return fri.find(samme('hvem'));
      // Samme post kan stå flere ganger med ulik leverandør
      return fri.find((x) => samme('hva')(x) && likt(x.hvem) === likt(n.hvem) && likt(x.type) === likt(n.type)) || fri.find((x) => samme('hva')(x) && (!x.hvem || !n.hvem || likt(x.hvem) === likt(n.hvem)));
    };
    const par = (ny[l] as any[]).map((n) => { const x = finn(n); if (x) brukt.add(x.id); return { n, x }; });
    beholdes += g.length - brukt.size;
    par.forEach(({ n, x }, i) => {
      if (!x) { const { id: _i, virksomhet: _v, mulighet: _m, annetOmrade: _o, ...verdi } = n, navn = radnavn(l, n); endringer.push({ id: ['ny', l, i, navn].join('|').slice(0, 1200), liste: l, type: 'ny', navn, til: Object.keys(verdi).filter((f) => FELTNAVN[f] && !['hva', 'hvem'].includes(f) && tekstAv(f, verdi[f])).map((f) => `${FELTNAVN[f]}: ${tekstAv(f, verdi[f])}`).join('. '), verdi }); }
      // Status, ansvarlig og neste steg leses fra salgsmuligheten når virksomheten er koblet
      else if (!laast(x)) felter(l, x, n, radnavn(l, x), l === 'muligheter' ? (x.mulighet ? [...SALGSFELT, 'hvem'] : ['hvem']) : l === 'overnatting' ? ['hvem'] : []);
    });
  }
  return { endringer, beholdes };
}
/** Legger de valgte endringene inn i dreieboken. Gir id-ene til salgsmulighetene som må oppdateres etter en bookingendring. */
export function brukEndringer(a: Dreiebok, valg: Forslagsrad[], nyId: () => string): string[] {
  const salg = new Set<string>();
  for (const x of valg) {
    if (x.liste === 'om') { Object.assign(a, x.verdi); continue; }
    const rader = a[x.liste] as any[];
    if (x.type === 'ny') { if (rader.length < 300) rader.push({ ...(x.verdi as object), id: nyId() }); continue; }
    const r = rader.find((y) => y.id === x.rad);
    if (!r) continue;
    const v = x.verdi as any;
    if (x.liste === 'tider' && 'hvem' in v && likt(v.hvem) !== likt(r.hvem)) { delete r.virksomhet; delete r.mulighet; }
    if (x.liste === 'tider' && r.mulighet && ('status' in v || 'pris' in v)) salg.add(r.id);
    Object.assign(r, v);
  }
  a.tider.sort((x, y) => x.start.localeCompare(y.start));
  return [...new Set(a.tider.filter((t) => salg.has(t.id) && t.mulighet).map((t) => t.mulighet!))];
}

// ---------- Summer ----------
/** Tider med pris er lagt ut for salg. En tid uten pris og uten booking, eller som er tatt ut av salg, er ikke til salgs. */
export type Tidstype = 'ledig' | 'ikke' | 'tilbud' | 'booket';
export const tidstype = (t: Tid): Tidstype => (erSolgt(t.status) ? 'booket' : t.status === 'Tilbud sendt' ? 'tilbud' : t.status !== 'Ikke til salgs' && t.pris != null ? 'ledig' : 'ikke');
export const erSolgt = (s?: string) => s === 'Bekreftet' || s === 'Kontrakt signert';
const sum = (l: (number | undefined)[]) => l.reduce<number>((a, x) => a + (x || 0), 0);
/** Tidene som inngår i salgsmålet. Er det ikke registrert på tiden, teller tider på dagtid som er lagt ut for salg, reservert eller booket. */
export const iMaalet = (t: Tid) => t.status !== 'Ikke til salgs' && (t.salgsmaal ?? (t.start < KVELD && tidstype(t) !== 'ikke'));
export function summer(d: Dreiebok) {
  const av = (x: Tidstype) => d.tider.filter((t) => tidstype(t) === x);
  const ledige = av('ledig'), tilbud = av('tilbud'), booket = av('booket'), andreBooket = d.inntekter.filter((x) => erSolgt(x.status));
  const salgbare = d.tider.filter(iMaalet), rigg = d.rigg.map(riggSum), medVerdi = d.tider.filter((t) => tidstype(t) !== 'ikke');
  const solgt = sum(booket.map((t) => t.pris)), andre = sum(andreBooket.map((x) => x.belop));
  return {
    /** Arrangementstidene på dagtid: hvor mange som skal selges, og hvor mange som er solgt */
    mal: salgbare.length, malSolgt: salgbare.filter((t) => erSolgt(t.status)).length, malReservert: salgbare.filter((t) => tidstype(t) === 'tilbud').length,
    tiderUtenPris: booket.filter((t) => t.pris == null).length,
    ledige: ledige.length, ledigVerdi: sum(ledige.map((t) => t.pris)), ikkeTilSalgs: av('ikke').length,
    tilbud: tilbud.length, tilbudVerdi: sum(tilbud.map((t) => t.pris)), booket: booket.length, solgt,
    /** Bekreftet omsetning: bookede tider og andre bekreftede oppdrag der prisen er avklart */
    bekreftet: solgt + andre, utenPris: booket.filter((t) => t.pris == null).length + andreBooket.filter((x) => x.belop == null).length,
    altSolgt: sum(medVerdi.map((t) => t.pris)) + sum(d.inntekter.map((x) => x.belop)),
    /** Tider og andre oppdrag som mangler pris når alt regnes som solgt */
    altUtenPris: medVerdi.filter((t) => t.pris == null).length + d.inntekter.filter((x) => x.belop == null).length,
    rigg: sum(rigg), riggUten: rigg.filter((x) => x == null).length,
    utgifter: sum(d.utgifter.map((x) => x.belop)), utenBelop: d.utgifter.filter((x) => x.belop == null).length,
  };
}
export const riggSum = (r: Rigg) => (r.pris == null || r.antall == null || r.dager == null ? undefined : r.pris * r.antall * r.dager);

// ---------- Innlesing fra Excel ----------
const KOL = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
/** Radene under en overskriftsrad, som oppslag på kolonnenavn. Overskriftsraden er den der første kolonne har teksten «start». */
function tabell(a: Ark, start: string) {
  const siste = Math.max(0, ...Object.keys(a).map((k) => Number(k.replace(/\D/g, ''))));
  const topp = Array.from({ length: siste }, (_, i) => i + 1).find((r) => a[`A${r}`] === start);
  if (!topp) return [];
  const kol = KOL.map((k) => a[k + topp]);
  return Array.from({ length: siste - topp }, (_, i) => { const r = topp + 1 + i; return { r, a: a[`A${r}`], v: (n: string) => { const j = kol.indexOf(n); return j < 0 ? undefined : a[KOL[j] + r]; }, k: (n: number) => a[KOL[n] + r] }; });
}
type Rad = ReturnType<typeof tabell>[number];
const tilRad = (l: Rad[], slutt: (r: Rad) => boolean) => { const i = l.findIndex(slutt); return i < 0 ? l : l.slice(0, i); };
const tid = (v: unknown) => { const n = typeof v === 'number' ? Math.round((v % 1) * 1440) : NaN; return Number.isFinite(n) ? `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}` : undefined; };
const dag = (v: unknown) => (typeof v === 'number' && v > 20000 ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) : undefined);

/** Leser arkene Lokaler, Hus, budsjett og Muligheter. Kaster feil når det ikke er dreieboken. */
export async function lesDreiebok(zip: Zip): Promise<Dreiebok> {
  const arkene = await lesArkene(zip);
  const ark = async (del: string) => arkene.find((x) => x.navn.includes(del))?.celler() || ({} as Ark);
  const [lok, hus, bud, mul] = [await ark('lokaler'), await ark('hus'), await ark('budsjett'), await ark('muligheter')];

  // Et tidspunkt starter der status er satt, og varer til nedriggen eller neste tidspunkt med status
  const rader = tabell(lok, 'Når').filter((r) => tid(r.a) !== undefined);
  const starter = (r: Rad) => !!r.v('Status');
  const tider = rader.flatMap((r, i) => {
    if (!starter(r)) return [];
    const neste = rader.slice(i + 1).find((x) => starter(x) || /nedrigg/i.test(String(x.v('Hvem') || '')) || tid(x.a) === '00:00');
    return [{ start: tid(r.a), slutt: neste && tid(neste.a) !== '00:00' ? tid(neste.a) : '24:00', hvem: r.v('Hvem'), ansvarlig: r.v('Ansvarlig WA'), pakke: r.v('Pakke'), status: r.v('Status'), pris: r.v('Pris'), lenke: r.v('Lenke'), notat: r.v('Notat') }];
  });
  const post = (r: Rad, belop: unknown) => ({ type: r.v('Type'), hva: r.v('Hva') || r.v('Type'), beskrivelse: r.v('Beskrivelse') ?? r.v('Pakke'), hvem: r.v('Hvem'), ansvarlig: r.v('Ansvarlig WA'), status: r.v('Status'), dato: dag(r.v('Fakturadato')), belop });
  const netter = tabell(hus, 'Hvem'), nattRader = tilRad(netter, (r) => !r.a || /^antall/i.test(String(r.a)));
  const b = vaskDreiebok({
    tittel: lok.A1, tider,
    muligheter: tabell(mul, 'Hvem').map((r) => ({ hvem: r.a, tema: r.v('Forslag til tema'), ansvarlig: r.v('Ansvarlig WA'), pakke: r.v('Pakke'), status: r.v('Status'), nesteSteg: r.v('Neste steg') })),
    utgifter: tilRad(tabell(bud, 'Utgift'), (r) => /^sum/i.test(String(r.v('Type') || ''))).map((r) => post(r, r.a)),
    // Tidspunktene på Lille Andevinge står allerede i arket Lokaler. Her tas bare andre oppdrag med.
    inntekter: tilRad(tabell(bud, 'Bekreftet inntekt'), (r) => /^sum/i.test(String(r.v('Type') || ''))).filter((r) => !/^(kl\.|kveld fra)/i.test(String(r.v('Hva') || ''))).map((r) => post(r, r.v('Pris') ?? r.a)),
    rigg: tabell(bud, 'Teknisk rigg').map((r) => ({ hva: r.a, pris: r.v('Pris per enhet'), antall: r.v('Antall'), dager: r.v('Dager eller timer') })),
    overnatting: nattRader.map((r) => ({ hvem: r.a, netter: NETTER.filter((n) => r.v(n)) })),
    huset: tilRad(tabell(hus, 'Når'), (r) => !r.a).map((r) => ({ hva: r.a, dager: DAGER.map((_, i) => r.k(i + 1)) })),
    rom: Object.keys(hus).filter((k) => /^H\d+$/.test(k) && k !== 'H1').sort((x, y) => +x.slice(1) - +y.slice(1)).map((k) => hus[k]),
    avreise: (() => { const r = netter.find((x) => x.a === 'Avreise'); const v = r?.k(1); return typeof v === 'number' ? tid(v) : v; })(),
  });
  if (!b) throw new Error('Fant ikke tidspunktene i filen. Velg Excel-filen med arkene Lokaler, Hus, Arendalsukebudsjett og Muligheter.');
  return b;
}
