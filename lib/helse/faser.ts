// Klinisk og regulatorisk status per virkestoff i sju faser, fra fase 3-studie til norsk beslutning. Bygger på dataene som
// allerede brukes i «Legemidler på vei til Norge» og «Legemiddeltilgang». Fasene kan overlappe og gjelde ulike indikasjoner,
// og derfor beholder hvert funn sin egen indikasjon og kilde. En planlagt dato blir aldri vist som et resultat.
import type { AccessData, MarkedData, Selskap } from '../types';
import { legemiddelNokkel, studiedato, terapiomrade } from '../studier';
import { delTittel, fase as metodefase } from '../selskapsanalyse';
import { BLA_STATUS_FORKLARING, rxAv } from '../kundesignal';

export const SJU_FASER = [
  { nr: 1, navn: 'Fase 3-studie', kort: 'Fase 3' },
  { nr: 2, navn: 'Primært endepunkt', kort: 'Endepunkt' },
  { nr: 3, navn: 'Søknad om markedsføringstillatelse', kort: 'EMA-søknad' },
  { nr: 4, navn: 'CHMP-anbefaling', kort: 'CHMP' },
  { nr: 5, navn: 'Europeisk markedsføringstillatelse', kort: 'Godkjent i EU' },
  { nr: 6, navn: 'Norsk metodevurdering eller refusjonssak', kort: 'Vurdering i Norge' },
  { nr: 7, navn: 'Beslutning om finansiering', kort: 'Beslutning' },
] as const;

export interface Funn { fase: number; dato?: string; tekst: string; indikasjon?: string; url?: string; /** Saken er ikke avsluttet i denne fasen */ apen?: boolean; /** Planlagt dato, ikke en hendelse */ planlagt?: boolean; norge?: boolean }
export interface Produkt { id: string; selskap: Selskap; virkestoff: string; merkenavn?: string; omrade: string; funn: Funn[]; /** Høyeste åpne fase */ apenFase: number; siste: string; norge: boolean }

// Ord som ikke er et virkestoff selv om de står først i intervensjonen
const IKKE_STOFF = /^(human|recombinant|vaccine|biological|standard|chemotherapy|treatment|placebo|investigator|physician|matched|blinded|combination|subcutaneous|intravenous|inhaled|other|usual|background|pembro|insulin|drug|study|cell|cells|fixed|formulation|active|control|comparator|influenza|pneumococcal|respiratory|covid-19|sars-cov-2|mrna|adeno|virus|protein|sodium|calcium|vitamin|encoding|investigational|investigators|intervention|participant|participants|combined|candidate|hydration|implant|california|difficile|armour|multivalent|bisphosphonate|primary|patients|hormone|surgery|radiotherapy|therapy)$/;
// Norsk og engelsk skrivemåte av samme virkestoff gir samme nøkkel: isatuksimab og isatuximab, darolutamid og darolutamide
const norm = (v: string) => v.replace(/x/g, 'ks').replace(/c(?!h)/g, 'k').replace(/th/g, 't').replace(/ph/g, 'f').replace(/e$/, '');
const stoff = (navn: string) => { const n = legemiddelNokkel([navn]); return n && !IKKE_STOFF.test(n) ? n : ''; };
const stor = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const kortDato = (iso?: string) => (iso ? new Date(iso).toLocaleDateString('nb-NO', { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export function produktfaser(marked: MarkedData, acc: AccessData): Produkt[] {
  const idag = new Date().toISOString().slice(0, 10);
  const treAar = new Date(Date.now() - 3 * 365 * 864e5).toISOString().slice(0, 10);
  const fersk = new Date(Date.now() - 548 * 864e5).toISOString().slice(0, 10);
  const rx = marked.selskaper.filter((s) => s.match && s.sektor === 'legemidler').map((s) => [s, rxAv(s.match)] as const);
  const eier = new Map<string, Selskap | null>();
  const finn = (navn?: string) => {
    if (!navn) return null;
    if (!eier.has(navn)) eier.set(navn, rx.find(([, r]) => r?.test(navn))?.[0] || null);
    return eier.get(navn)!;
  };
  const ut = new Map<string, Produkt>();
  const hent = (s: Selskap, v: string) => {
    const id = `${s.nokkel}:${norm(v)}`;
    if (!ut.has(id)) ut.set(id, { id, selskap: s, virkestoff: stor(v), omrade: 'Annet', funn: [], apenFase: 0, siste: '', norge: false });
    return ut.get(id)!;
  };
  for (const s of marked.selskaper) for (const x of s.studier || []) {
    const v = stoff(x.legemiddel[0] || '');
    if (!v) continue;
    const p = hent(s, v);
    const ind = x.tilstand.join(', ');
    const url = `https://clinicaltrials.gov/study/${x.id}`;
    p.funn.push({ fase: 1, tekst: `Pågående studie${x.norge ? ' med norske studiesentre' : ''}`, indikasjon: ind, url, norge: !!x.norge, apen: true });
    const e = studiedato(x);
    if (e.dato) p.funn.push({ fase: 2, dato: e.dato, tekst: e.tekst, indikasjon: ind, url, planlagt: e.status === 'planlagt' || e.status === 'passert', norge: !!x.norge, apen: e.status === 'planlagt' });
  }
  // Søknadslisten til EMA oppgir virkestoff, ikke søker. Funnet knyttes til selskapene som har studier med virkestoffet.
  const perStoff = new Map<string, Produkt[]>();
  for (const p of ut.values()) { const v = p.id.split(':')[1]; perStoff.set(v, [...(perStoff.get(v) || []), p]); }
  for (const e of acc.emaSoknader?.liste || []) {
    if (e.generisk) continue;
    for (const p of perStoff.get(norm(stoff(e.v))) || []) p.funn.push({ fase: 3, dato: e.start, tekst: 'Søknad med dette virkestoffet er til vurdering i CHMP. EMA oppgir ikke søker.', indikasjon: e.ind, url: acc.emaSoknader!.url, apen: true });
  }
  for (const e of acc.ema || []) {
    const s = finn(e.innehaver); const v = stoff(e.virkestoff || '');
    if (!s || !v || e.generisk || e.biotilsvarende) continue;
    const p = hent(s, v); p.merkenavn ||= e.navn;
    const godkjentEtter = (acc.ema || []).some((x) => x.type === 'godkjent' && x.navn === e.navn && x.dato >= e.dato);
    if (e.type === 'opinion') p.funn.push({ fase: 4, dato: e.dato, tekst: `Positiv CHMP-anbefaling for ${e.navn}`, indikasjon: e.indikasjon, url: e.url, apen: !godkjentEtter });
    else if (e.type === 'godkjent') p.funn.push({ fase: 5, dato: e.dato, tekst: `Markedsføringstillatelse i EU for ${e.navn}`, indikasjon: e.indikasjon, url: e.url });
    else p.funn.push({ fase: e.type === 'avslag' ? 4 : 3, dato: e.dato, tekst: e.type === 'avslag' ? `EMA avslo ${e.navn}` : `Søknaden for ${e.navn} er trukket`, url: e.url });
  }
  for (const r of acc.emaRegister || []) {
    if (!/^authorised/i.test(r.s || '')) continue;
    const s = finn(r.i); const v = stoff(r.v || '');
    const p = s && v ? ut.get(`${s.nokkel}:${norm(v)}`) : undefined;
    if (!p) continue;
    p.merkenavn ||= r.n;
    if (!p.funn.some((f) => f.fase === 5 && f.tekst.endsWith(r.n))) p.funn.push({ fase: 5, tekst: `Godkjent i EU: ${r.n}`, url: r.u });
  }
  for (const [id, m] of Object.entries(acc.metoder || {})) {
    const s = finn(m.selskap); const { navn, indikasjon } = delTittel(m.tittel); const v = stoff(navn);
    if (!s || !v) continue;
    const f = metodefase(m);
    const p = hent(s, v); p.merkenavn ||= /\(([^)]+)\)/.exec(navn)?.[1];
    const url = `https://www.nyemetoder.no/metoder/${id.toLowerCase()}/`;
    if (f.fase === 'innfort' || f.fase === 'ikke-innfort') p.funn.push({ fase: 7, dato: f.dato, tekst: `${f.fase === 'innfort' ? 'Innført' : 'Ikke innført'} i Beslutningsforum (${id})`, indikasjon, url });
    else {
      // Bestillinger uten nye hendelser på tre år regnes ikke som pågående
      const gammel = f.dato < treAar;
      p.funn.push({ fase: 6, dato: f.bestilt || f.dato, tekst: f.fase === 'avsluttet' ? `Avsluttet i Bestillerforum (${id})` : `${f.bestilt ? 'Metodevurdering bestilt' : 'Under behandling i Nye metoder'} (${id})${gammel && f.fase === 'vurdering' ? `. Ingen ny hendelse siden ${f.dato.slice(0, 4)}` : ''}`, indikasjon, url, apen: f.fase === 'vurdering' && !gammel });
    }
  }
  const perMerke = new Map<string, Produkt>();
  for (const p of ut.values()) if (p.merkenavn) perMerke.set(p.merkenavn.toLowerCase(), p);
  for (const b of acc.blaresept?.status || []) {
    const p = perMerke.get(b.preparat.toLowerCase());
    if (!p) continue;
    p.funn.push(b.avsluttet
      ? { fase: 7, dato: b.avsluttet, tekst: `Blå resept: ${BLA_STATUS_FORKLARING[b.status || ''] || b.status || 'avgjort'}`, indikasjon: b.sykdom }
      : { fase: 6, dato: b.akseptert || undefined, tekst: `Blå resept: ${BLA_STATUS_FORKLARING[b.status || ''] || b.status || 'under behandling'}`, indikasjon: b.sykdom, apen: true });
  }
  for (const p of ut.values()) {
    // Nylig godkjent i EU uten funn i Nye metoder eller på blå resept: neste skritt er en norsk avklaring
    if (!p.funn.some((f) => f.fase >= 6)) for (const f of p.funn) if (f.fase === 5 && f.dato && f.dato >= fersk) { f.apen = true; f.tekst += '. Ingen norsk sak funnet'; }
    const omr = new Map<string, number>();
    for (const f of p.funn) { const o = f.indikasjon ? terapiomrade(f.indikasjon) : 'Annet'; if (o !== 'Annet') omr.set(o, (omr.get(o) || 0) + 1); }
    p.omrade = [...omr].sort((a, b) => b[1] - a[1])[0]?.[0] || 'Annet';
    p.funn.sort((a, b) => b.fase - a.fase || Number(!!b.apen) - Number(!!a.apen) || (b.dato || '').localeCompare(a.dato || ''));
    p.apenFase = Math.max(0, ...p.funn.filter((f) => f.apen).map((f) => f.fase));
    p.siste = p.funn.filter((f) => !f.planlagt && f.dato && f.dato <= idag).map((f) => f.dato!).sort().at(-1) || '';
    p.norge = p.funn.some((f) => f.norge);
  }
  // Nærmest en norsk beslutning først
  return [...ut.values()].sort((a, b) => b.apenFase - a.apenFase || b.siste.localeCompare(a.siste) || a.virkestoff.localeCompare(b.virkestoff, 'nb'));
}

/** Kommende datoer for produktene: planlagt ferdigstillelse av primært endepunkt, nærmest først. */
export function milepaeler(p: Produkt[]) {
  const idag = new Date().toISOString().slice(0, 10);
  return p.flatMap((x) => x.funn.filter((f) => f.fase === 2 && f.planlagt && f.dato! >= idag).map((f) => ({ ...f, produkt: x }))).sort((a, b) => a.dato!.localeCompare(b.dato!));
}
export { kortDato };
