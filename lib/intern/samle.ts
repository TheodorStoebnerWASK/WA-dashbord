// Slår sammen kunderegistrene i dashbordene til én virksomhet per org.nr. (eller navn der org.nr. mangler).
// Ren funksjon uten lesing og skriving, så den kan testes for seg.
import type { KundeInfo, KundeStatus, PitchFase } from '../types';
import { bookerAv, bookingdato, deltakereFra, erGjennomfort } from './moter';
import { erHoldt, erKommende, gjeldendeFase, iUtvalg, kundestatus, oppgave, uavklartMote, UTVALG } from '../salgsregler';
import type { Del, InternLager, InternSektor, Virksomhet } from './typer';

export interface Oppslag { orgnr?: string; navn?: string; logo?: string; bransje?: string }
export interface Kilde { sektor: InternSektor; kunder: Record<string, KundeInfo> }

const STATUS_REKKE: KundeStatus[] = ['tidligere', 'prospekt', 'kunde'];
const FASE_REKKE: PitchFase[] = ['ikke-na', 'vent', 'aktuell', 'kontaktet', 'mote', 'avholdt', 'tilbud', 'vunnet'];
const hoyest = <T,>(rekke: T[], v: (T | undefined)[]) => v.filter((x): x is T => x !== undefined).sort((a, b) => rekke.indexOf(b) - rekke.indexOf(a))[0];
const seneste = (v: (string | undefined)[]) => v.filter(Boolean).sort().pop();
const tidligste = (v: (string | undefined)[]) => v.filter(Boolean).sort()[0];
const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^\wæøå]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);

const navneId = (navn: string, sammeNavn: (s?: string) => string) => `n-${slug(sammeNavn(navn) || navn)}`;

/** Har noen registrert noe om selskapet, så det hører hjemme i kunderegisteret? */
export const erRegistrert = (k: KundeInfo) => !!(k.status || k.fase || k.ansvarlig || k.nesteSteg || k.nesteDato || k.avtaltMote || k.sistKontakt || k.moter?.length || k.kontakter?.length || k.notater?.length);

export function samle(kilder: Kilde[], slaaOpp: (sektor: InternSektor, nokkel: string, navn?: string) => Oppslag, lager: Pick<InternLager, 'virksomheter' | 'koblinger'>, sammeNavn: (s?: string) => string, idag: string): Virksomhet[] {
  const rader = kilder.flatMap(({ sektor, kunder }) => Object.entries(kunder).filter(([, k]) => erRegistrert(k)).map(([nokkel, k]) => {
    const o = slaaOpp(sektor, nokkel, k.navn);
    const kobling = lager.koblinger[`${sektor}:${nokkel}`];
    return { sektor, nokkel, k, orgnr: kobling || o.orgnr, navn: o.navn || k.navn || nokkel.replace(/^egen-/, '').replace(/-/g, ' '), logo: o.logo, bransje: o.bransje, uten: !o.orgnr };
  }));
  // Uten org.nr.: samme virksomhet som en annen rad når navnet er likt og bare passer til ett org.nr.
  const perNavn = new Map<string, Set<string>>();
  for (const r of rader) if (r.orgnr) perNavn.set(sammeNavn(r.navn), (perNavn.get(sammeNavn(r.navn)) || new Set()).add(r.orgnr));
  const grupper = new Map<string, typeof rader>();
  for (const r of rader) {
    const treff = perNavn.get(sammeNavn(r.navn));
    if (!r.orgnr && treff?.size === 1) r.orgnr = [...treff][0];
    const id = r.orgnr || navneId(r.navn, sammeNavn);
    grupper.set(id, [...(grupper.get(id) || []), r]);
  }
  return [...grupper].map(([id, g]) => {
    const deler: Del[] = g.map(({ sektor, nokkel, k }) => {
      const moter = k.moter || [], fase = gjeldendeFase(k, idag), uavklart = uavklartMote(k, idag);
      return {
        sektor, nokkel, status: kundestatus(k), fase, ansvarlig: k.ansvarlig,
        sistKontakt: seneste([k.sistKontakt, ...moter.filter((m) => erHoldt(m, idag)).map((m) => m.dato)]),
        nesteMote: tidligste([...moter.filter((m) => erKommende(m, idag)).map((m) => m.dato), k.avtaltMote && k.avtaltMote >= idag ? k.avtaltMote : undefined]),
        nesteSteg: k.nesteSteg, nesteDato: k.nesteDato, notater: k.notater?.length || 0,
        utvalg: UTVALG.filter((u) => iUtvalg(k, u, idag)), oppgave: oppgave(k, idag) || undefined,
        motestatus: k.fase && (fase !== k.fase || uavklart?.dato) ? { lagret: k.fase, dato: uavklart?.dato || moter.filter((m) => erHoldt(m, idag)).map((m) => m.dato).sort().pop(), avholdt: fase !== k.fase } : undefined,
      };
    });
    // Fikk virksomheten org.nr. etter at noe ble lagret her, ligger tillegget fortsatt på navnet
    const tidligere = [...new Set(g.filter((x) => x.uten).map((x) => navneId(x.navn, sammeNavn)))].filter((x) => x !== id);
    const t = lager.virksomheter[id] || tidligere.map((x) => lager.virksomheter[x]).find(Boolean) || {};
    // Neste steg følger den delen som skal følges opp først
    const neste = deler.filter((x) => x.nesteSteg || x.nesteDato).sort((a, b) => (a.nesteDato || '9999').localeCompare(b.nesteDato || '9999'))[0];
    const kontakter = g.flatMap(({ sektor, k }) => (k.kontakter || []).map((x) => ({ ...x, sektor })));
    return {
      id, orgnr: g[0].orgnr, navn: g.find((x) => !x.nokkel.startsWith('egen-'))?.navn || g[0].navn, logo: g.find((x) => x.logo)?.logo, bransje: g.find((x) => x.bransje)?.bransje, deler,
      tidligere,
      status: hoyest(STATUS_REKKE, deler.map((x) => x.status)), fase: hoyest(FASE_REKKE, deler.map((x) => x.fase)),
      // Den som er ansvarlig der virksomheten er kunde, står først
      ansvarlige: [...new Set([...deler].sort((a, b) => STATUS_REKKE.indexOf(b.status!) - STATUS_REKKE.indexOf(a.status!)).map((x) => x.ansvarlig).filter((x): x is string => !!x))],
      sistKontakt: seneste(deler.map((x) => x.sistKontakt)), nesteMote: tidligste(deler.map((x) => x.nesteMote)),
      avtaltMote: seneste(g.map((x) => x.k.avtaltMote)), nesteSteg: neste?.nesteSteg, nesteDato: neste?.nesteDato, endret: seneste(g.map((x) => x.k.endret)),
      kontakter: kontakter.filter((x, i) => kontakter.findIndex((y) => y.navn.toLowerCase() === x.navn.toLowerCase()) === i),
      moter: g.flatMap(({ sektor, nokkel, k }) => (k.moter || []).map((m) => ({ id: m.id, dato: m.dato, tid: m.tid, tema: m.tema, deltakere: deltakereFra(m), eksterne: m.eksterne, ansvarlig: m.ansvarlig, sted: m.sted, nesteSteg: m.nesteSteg, sektor, nokkel, booketAv: bookerAv(m), booketDato: bookingdato(m), gjennomfort: erGjennomfort(m), moteansvarlig: m.moteansvarlig, felles: m.felles, ulike: m.ulike, utfall: m.utfall })))
        .sort((a, b) => (b.dato + (b.tid || '')).localeCompare(a.dato + (a.tid || ''))),
      tilbudsverdi: t.tilbudsverdi, tilbudsfrist: t.tilbudsfrist, tjenester: t.tjenester || [], aktuelle: t.aktuelle || [],
    };
  }).sort((a, b) => a.navn.localeCompare(b.navn, 'nb'));
}
