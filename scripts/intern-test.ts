// Kontroll av WA Intern: kapasitetsberegning og sammenslåing av kunderegistrene. Kjør: npx tsx scripts/intern-test.ts
import { arbeidsdager, helligdager, kapasitet, mandag, niva, samlet, ukeFor, ukenr, ukerFra } from '../lib/intern/kapasitet';
import { kjernenavn, kontroller } from '../lib/intern/kontroll';
import { samle } from '../lib/intern/samle';
import { kanSeOmrade, kanSeProsjekt, passordprofil } from '../lib/tilgang/modell';
import type { Prosjekt, Radgiver } from '../lib/intern/typer';
import type { KundeInfo } from '../lib/types';

let feil = 0;
const lik = (navn: string, fikk: unknown, ventet: unknown) => { const ok = JSON.stringify(fikk) === JSON.stringify(ventet); if (!ok) feil++; console.log(ok ? 'ok  ' : 'FEIL', navn, ok ? '' : `fikk ${JSON.stringify(fikk)}, ventet ${JSON.stringify(ventet)}`); };

// Kalender
lik('mandag i romjulen', mandag('2026-12-27'), '2026-12-21');
lik('ukenummer over nyttår', [ukenr('2026-12-31'), ukenr('2027-01-04')], [53, 1]);
lik('påske 2027', ['2027-03-25', '2027-03-26', '2027-03-29', '2027-05-06', '2027-05-17'].every((x) => helligdager(2027).has(x)), true);
lik('julaften er arbeidsdag, 1. juledag er ikke', arbeidsdager('2026-12-21').length, 4);
lik('fire uker', ukerFra('2026-12-22'), ['2026-12-21', '2026-12-28', '2027-01-04', '2027-01-11']);

// Kapasitet
const r = (x: Partial<Radgiver> = {}): Radgiver => ({ id: 'a', navn: 'A', fullt: 'A A', team: [], ...x });
const p = (x: Partial<Prosjekt> = {}): Prosjekt => ({ id: 'p', navn: 'P', sektor: 'pa', team: [{ r: 'a', timer: 30 }], status: 'pagar', leveranser: [], lenker: [], ...x });
lik('30 av 37,5 timer', ukeFor(r(), '2027-01-11', [p()]).andel, 0.8);
lik('helligdag kutter både plan og arbeidstid', ukeFor(r(), '2026-12-21', [p()]).andel, 0.8);
lik('fravær to dager gir overbooking', [ukeFor(r({ fravaer: [{ id: '1', fra: '2027-01-11', til: '2027-01-12' }] }), '2027-01-11', [p()])].map((u) => [u.tilgjengelig, niva(u.andel!)])[0], [22.5, 'over']);
lik('borte hele uken', ukeFor(r({ fravaer: [{ id: '1', fra: '2027-01-11', til: '2027-01-15' }] }), '2027-01-11', [p()]).andel, null);
lik('prosjekt som slutter tirsdag', ukeFor(r(), '2027-01-11', [p({ slutt: '2027-01-12' })]).planlagt, 12);
lik('pause og avsluttet teller ikke', ukeFor(r(), '2027-01-11', [p({ status: 'pause' }), p({ status: 'ferdig' })]).planlagt, 0);
const k = kapasitet([r(), r({ id: 'b' }), r({ id: 'c', timerUke: 37.5 })], ['2027-01-11'], [p()]);
lik('uten arbeidstid og oppdrag er ikke registrert', k.map((x) => x.registrert), [true, false, true]);
lik('samlet bare for registrerte', samlet(k, 0), 0.4);
lik('ingen registrert gir ikke 0 prosent', samlet(kapasitet([r()], ['2027-01-11'], []), 0), null);
lik('grenser', [0.79, 0.8, 1, 1.01].map(niva), ['ledig', 'hoy', 'hoy', 'over']);

// Sammenslåing
const n = (s?: string) => (s || '').toLowerCase().replace(/\b(as|asa)\b/g, '').trim();
const kunde = (x: Partial<KundeInfo>): KundeInfo => ({ notater: [], ...x });
const navn: Record<string, { orgnr?: string; navn: string }> = { 'helse:111111111': { orgnr: '111111111', navn: 'Alfa AS' }, 'maritim:alfa': { orgnr: '111111111', navn: 'Alfa' }, 'helse:222222222': { orgnr: '222222222', navn: 'Beta' }, 'pa:333333333': { orgnr: '333333333', navn: 'Beta' } };
const v = samle([
  { sektor: 'helse', kunder: { 111111111: kunde({ status: 'prospekt', fase: 'tilbud', ansvarlig: 'Geiro', nesteDato: '2027-02-01', nesteSteg: 'Sen' }), 222222222: kunde({ status: 'kunde' }), 'tom': kunde({}) } },
  { sektor: 'maritim', kunder: { alfa: kunde({ status: 'kunde', ansvarlig: 'Rune', nesteDato: '2027-01-05', nesteSteg: 'Tidlig', moter: [{ id: 'm', dato: '2026-12-01', tema: 'x', av: '', opprettet: '' }] }), 'egen-alfa-as': kunde({ navn: 'Alfa AS', notater: [{ id: '1', tekst: 'x', av: '', dato: '' }] }) } },
  { sektor: 'pa', kunder: { 333333333: kunde({ status: 'prospekt' }), 'egen-beta': kunde({ navn: 'Beta', status: 'tidligere' }) } },
], (s, nokkel, t) => navn[`${s}:${nokkel}`] || { navn: t }, { virksomheter: { 111111111: { tilbudsverdi: 5 } }, koblinger: {} }, n, '2026-12-22');
const alfa = v.find((x) => x.id === '111111111')!;
lik('én virksomhet per org.nr., uten tomme rader', v.map((x) => x.id).sort(), ['111111111', '222222222', '333333333', 'n-beta']);
lik('alle registreringene følger med', alfa.deler.map((x) => x.sektor), ['helse', 'maritim', 'maritim']);
lik('høyeste status og fase', [alfa.status, alfa.fase, alfa.ansvarlige], ['kunde', 'tilbud', ['Geiro', 'Rune']]);
lik('neste steg er det som kommer først', [alfa.nesteSteg, alfa.nesteDato, alfa.sistKontakt], ['Tidlig', '2027-01-05', '2026-12-01']);
lik('tillegg følger org.nr.', alfa.tilbudsverdi, 5);

// Kontroll av duplikater: bare forslag, og aldri på tvers av ulike org.nr.
lik('selskapsform og landsnavn skiller ikke', [kjernenavn('Alfa Norge AS'), kjernenavn('ALFA'), kjernenavn('Asker Maritime ASA')], ['alfa', 'alfa', 'asker maritime']);
const navngi = { status: (x: string) => x, fase: (x: string) => x };
const ko = kontroller(v, new Map([['beta', [{ orgnr: '222222222', navn: 'Beta' }, { orgnr: '333333333', navn: 'Beta' }]]]), { virksomheter: {}, koblinger: {}, ikkeSamme: ['n-beta~333333333'] }, navngi);
lik('forslag uten den som er avvist', ko.sammenslaing.map((x) => [x.id, x.kandidater.map((y) => y.orgnr)]), [['n-beta', ['222222222']]]);
lik('ulik status og ansvarlig er en konflikt', ko.konflikter.filter((x) => x.id === '111111111').map((x) => x.felt), ['Kundestatus', 'Ansvarlig']);
lik('likt navn med ulikt org.nr. slås ikke sammen', ko.naerNavn.length, 1);

// Tilgang
const pr = passordprofil(['maritim'], null);
lik('passordtilgang følger fagområdet', [kanSeOmrade(pr, 'maritim'), kanSeOmrade(pr, 'helse'), kanSeProsjekt(pr, p({ sektor: 'helse' })), kanSeProsjekt(pr, p({ sektor: 'maritim' }))], [true, false, false, true]);
console.log(feil ? `${feil} feil` : 'Alle kontroller bestått'); process.exit(feil ? 1 : 0);
