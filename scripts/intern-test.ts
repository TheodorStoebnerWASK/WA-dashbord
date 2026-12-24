// Kontroll av WA Intern: kapasitetsberegning og sammenslåing av kunderegistrene. Kjør: npx tsx scripts/intern-test.ts
import { innloggetMerke, kanAdministrere, passordprofil } from '../lib/tilgang/modell';
import { INTERN_SEKTORER, TOMT_LAGER } from '../lib/intern/typer';
import { kanApne } from '../lib/intern/fillager';
import { alleCaser, relevanteCaser, tilUtklipp, tolkCase } from '../lib/intern/casebank';
import { finnAnsatt, lesCsv, samleTimer } from '../lib/intern/timeliste';
import { arbeidsdager, helligdager, kapasitet, mandag, niva, samlet, tilstrekkelig, ukeFor, ukenr, ukerFra } from '../lib/intern/kapasitet';
import { kjernenavn, kontroller } from '../lib/intern/kontroll';
import { samle } from '../lib/intern/samle';
import { kanSeOmrade, kanSeProsjekt, passordprofil } from '../lib/tilgang/modell';
import { behovsliste, erArbeid, perArt, erfaringer, finnKandidater, foreslaTeam, kompetanser, utsnitt } from '../lib/intern/team';
import type { InternSektor, Prosjekt, Radgiver, Virksomhet } from '../lib/intern/typer';
import { forsinkede, kundeansvarlige } from '../lib/intern/typer';
import { endre } from '../lib/kunderRute';
import { pitchlisteFase } from '../lib/newbiz';
import { fellesNyheter, type FellesNyhet } from '../lib/nyheter/felles';
import { lesNyeste, lesNyheter } from '../lib/nyheter/les';
import type { KundeInfo } from '../lib/types';
import { gjeldendeFase, iUtvalg, kundestatus, lesUtvalg, oppgave, sisteKontakt, uavklartMote } from '../lib/salgsregler';
import { bookerAv, bookingdato, erGjennomfort, finnNavn, motestatistikk, motestatus, muligDobbelt, periodeFra, slaSammen } from '../lib/intern/moter';
import { lesCvbank, tjenesterFraFag, tolkCv, utenKontakt } from '../lib/intern/cvbank';
import { vaskDreiebok, foreslaEndringer, brukEndringer, beholdKoblinger, lesDreiebok, iMaalet, riggSum, summer, tidstype, vaskRad } from '../lib/intern/arendalsuka';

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
lik('uten planlagte timer er ikke registrert, selv med kjent arbeidstid', k.map((x) => x.registrert), [true, false, false]);
lik('samlet bare for registrerte', samlet(k, 0), 0.8);
lik('ingen registrert gir ikke 0 prosent', samlet(kapasitet([r()], ['2027-01-11'], []), 0), null);
lik('grenser', [0.79, 0.8, 1, 1.01].map(niva), ['ledig', 'hoy', 'hoy', 'over']);

// Sammenslåing
const n = (s?: string) => (s || '').toLowerCase().replace(/\b(as|asa)\b/g, '').trim();
const kunde = (x: Partial<KundeInfo>): KundeInfo => ({ notater: [], ...x });
const navn: Record<string, { orgnr?: string; navn: string }> = { 'helse:111111111': { orgnr: '111111111', navn: 'Alfa AS' }, 'maritim:alfa': { orgnr: '111111111', navn: 'Alfa' }, 'helse:222222222': { orgnr: '222222222', navn: 'Beta' }, 'pa:333333333': { orgnr: '333333333', navn: 'Beta' } };
const v = samle([
  { sektor: 'helse', kunder: { 111111111: kunde({ status: 'prospekt', fase: 'tilbud', ansvarlig: 'Geiro', nesteDato: '2027-02-01', nesteSteg: 'Sen' }), 222222222: kunde({ status: 'kunde' }), 'tom': kunde({}) } },
  { sektor: 'maritim', kunder: { alfa: kunde({ status: 'kunde', ansvarlig: 'Rune', nesteDato: '2027-01-05', nesteSteg: 'Tidlig', moter: [{ id: 'm', dato: '2026-12-01', tema: 'x', av: '', opprettet: '', gjennomfort: true }] }), 'egen-alfa-as': kunde({ navn: 'Alfa AS', notater: [{ id: '1', tekst: 'x', av: '', dato: '' }] }) } },
  { sektor: 'pa', kunder: { 333333333: kunde({ status: 'prospekt' }), 'egen-beta': kunde({ navn: 'Beta', status: 'tidligere' }) } },
], (s, nokkel, t) => navn[`${s}:${nokkel}`] || { navn: t }, { virksomheter: { 111111111: { tilbudsverdi: 5 } }, koblinger: {} }, n, '2026-12-22');
const alfa = v.find((x) => x.id === '111111111')!;
lik('én virksomhet per org.nr., uten tomme rader', v.map((x) => x.id).sort(), ['111111111', '222222222', '333333333', 'n-beta']);
lik('alle registreringene følger med', alfa.deler.map((x) => x.sektor), ['helse', 'maritim', 'maritim']);
lik('høyeste status og fase', [alfa.status, alfa.fase, alfa.ansvarlige], ['kunde', 'tilbud', ['Rune', 'Geiro']]);
lik('neste steg er det som kommer først', [alfa.nesteSteg, alfa.nesteDato, alfa.sistKontakt], ['Tidlig', '2027-01-05', '2026-12-01']);
lik('tillegg følger org.nr.', alfa.tilbudsverdi, 5);

// Kontroll av duplikater: bare forslag, og aldri på tvers av ulike org.nr.
lik('selskapsform og landsnavn skiller ikke', [kjernenavn('Alfa Norge AS'), kjernenavn('ALFA'), kjernenavn('Asker Maritime ASA')], ['alfa', 'alfa', 'asker maritime']);
const navngi = { status: (x: string) => x, fase: (x: string) => x };
const ko = kontroller(v, new Map([['beta', [{ orgnr: '222222222', navn: 'Beta' }, { orgnr: '333333333', navn: 'Beta' }]]]), () => ['helse'], { virksomheter: {}, koblinger: {}, ikkeSamme: ['n-beta~333333333'] }, navngi);
lik('forslag uten den som er avvist', ko.sammenslaing.map((x) => [x.id, x.kandidater.map((y) => y.orgnr)]), [['n-beta', ['222222222']]]);
lik('ulik status og ansvarlig er en konflikt', ko.konflikter.filter((x) => x.id === '111111111').map((x) => x.felt), ['Kundestatus', 'Ansvarlig']);
lik('likt navn med ulikt org.nr. slås ikke sammen', ko.naerNavn.length, 1);

// Tilgang
const pr = passordprofil(['maritim'], null);
lik('passordtilgang følger fagområdet', [kanSeOmrade(pr, 'maritim'), kanSeOmrade(pr, 'helse'), kanSeProsjekt(pr, p({ sektor: 'helse' })), kanSeProsjekt(pr, p({ sektor: 'maritim' }))], [true, false, false, true]);
// Dreieboken, med oppdiktet innhold
const dreiebokTest = async () => {
  const c = (r: string, v: string | number) => (typeof v === 'number' ? `<c r="${r}"><v>${v}</v></c>` : `<c r="${r}" t="inlineStr"><is><t>${v}</t></is></c>`);
  const ark = (o: Record<string, string | number>) => `<sheetData>${Object.entries(o).map(([r, v]) => c(r, v)).join('')}<c r="Z99" s="4"/></sheetData>`;
  const navn = ['Lokaler', 'Hus', 'Arendalsukebudsjett', 'Muligheter'];
  const filer: Record<string, string> = {
    'xl/workbook.xml': navn.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="r${i}"/>`).join(''), 'xl/_rels/workbook.xml.rels': navn.map((_, i) => `<Relationship Id="r${i}" Target="worksheets/s${i}.xml"/>`).join(''),
    'xl/worksheets/s0.xml': ark({ A1: 'Scene', A3: 'Når', B3: 'Hvem', E3: 'Status', F3: 'Pris', A4: 0.375, B4: 'Alfa &amp; Beta', E4: 'Bekreftet', F4: 1000, A5: 0.40625, B5: 'Nedrigg og opprigg', A6: 0.75, E6: 'Ledig', F6: 500, A7: 0.8, B7: 'Gamma', E7: 'Bekreftet', A8: 0.9, A9: 0 }),
    'xl/worksheets/s1.xml': ark({ A2: 'Hvem', B2: 'Mandag', C2: 'Tirsdag', A3: 'Kari', C3: 'x', A4: 'Antall som sover der', B4: 0, A6: 'Når', A7: 'Frokost', C7: 'Møte' }),
    'xl/worksheets/s2.xml': ark({ A3: 'Utgift', B3: 'Type', C3: 'Hva', A4: 200, B4: 'Leie', C4: 'Hus', C5: 'Tog', B6: 'Sum utgifter', A13: 'Bekreftet inntekt', B13: 'Type', C13: 'Hva', G13: 'Status', I13: 'Pris', C14: 'Kl. 09.00–09.45', G14: 'Bekreftet', I14: 1000, C15: 'Kurs', G15: 'Bekreftet', I15: 50, B16: 'Sum bekreftet' }),
    'xl/worksheets/s3.xml': ark({ A3: 'Hvem', B3: 'Forslag til tema', A4: 'Delta', B4: 'Tema' }),
  };
  const d = await lesDreiebok({ file: (n) => (filer[n] ? { async: async () => filer[n] } : null) }), s = summer(d);
  lik('dreiebok: tidspunkter', d.tider.map((x) => [x.start, x.slutt, x.hvem]), [['09:00', '09:45', 'Alfa & Beta'], ['18:00', '19:12', null], ['19:12', '24:00', 'Gamma']]);
  lik('dreiebok: huset', [d.overnatting.map((x) => [x.hvem, x.netter]), d.huset[0].dager[1]], [[['Kari', ['Tirsdag']]], 'Møte']);
  lik('dreiebok: tidene telles ikke to ganger i budsjettet', d.inntekter.map((x) => x.hva), ['Kurs']);
  lik('dreiebok: summer', [s.solgt, s.ledigVerdi, s.bekreftet, s.altSolgt, s.utgifter, s.utenBelop, s.utenPris, s.ledige], [1000, 500, 1050, 1550, 200, 1, 1, 1]);
  const tider = [{ status: 'Ledig', pris: 5 }, { status: 'Ledig' }, { status: 'Tilbud sendt', pris: 7 }, { status: 'Bekreftet' }].map((x, i) => ({ id: String(i), start: '09:00', slutt: '10:00', ...x }));
  lik('dreiebok: ledig, ikke til salgs, tilbud og booket', tider.map(tidstype), ['ledig', 'ikke', 'tilbud', 'booket']);
  const v2 = summer({ ...d, tider, inntekter: [] }); lik('dreiebok: tilbud er ikke ledig tid', [v2.ledigVerdi, v2.tilbudVerdi, v2.utenPris, v2.bekreftet], [5, 7, 1, 0]);
  const dag = [{ status: 'Ledig', pris: 5 }, { status: 'Ledig' }, { status: 'Tilbud sendt', pris: 5 }, { status: 'Bekreftet', pris: 5 }, { status: 'Ikke til salgs', pris: 5 }, { status: 'Bekreftet', start: '18:00', slutt: '19:00' }].map((x, i) => ({ id: String(i), start: '09:00', slutt: '10:00', ...x }));
  const v3 = summer({ ...d, tider: dag, inntekter: [] }); lik('dreiebok: salgsmålet gjelder tidene på dagtid', [v3.mal, v3.malSolgt, v3.malReservert, v3.tiderUtenPris, v3.bekreftet, v3.altSolgt], [3, 1, 1, 1, 5, 15]);
  const ny = () => ({ ...d, muligheter: [{ id: 'mu1', hvem: 'Epsilon' }, { id: 'mu2', hvem: 'Delta AS', mulighet: 'fra-fil' }] });
  const valgt = summer({ ...d, tider: dag.map((t, i) => ({ ...t, salgsmaal: i === 0 ? false : t.salgsmaal })), inntekter: [] }); lik('dreiebok: registrert valg styrer salgsmålet', valgt.mal, v3.mal - (iMaalet(dag[0]) ? 1 : 0));
  lik('dreiebok: tid tatt ut av salg er ikke i målet', iMaalet({ id: 'x', start: '10:00', slutt: '11:00', status: 'Ikke til salgs', salgsmaal: true }), false);
  lik('dreiebok: kveldstid kan velges inn', iMaalet({ id: 'x', start: '19:00', slutt: '20:00', status: 'Ledig', pris: 1, salgsmaal: true }), true);
  lik('dreiebok: valget beholdes når raden vaskes', [true, 'nei', undefined].map((x) => (vaskRad('tider', { start: '09:00', slutt: '10:00', salgsmaal: x }, '1') as { salgsmaal?: boolean }).salgsmaal), [true, false, undefined]);
  { const gml = { ...d, tider: d.tider.map((t) => ({ ...t, salgsmaal: false })) }, f = foreslaEndringer(gml, d); brukEndringer(gml, f.endringer, () => 'n1'); lik('dreiebok: ny innhenting endrer ikke salgsmålet', gml.tider.every((t) => t.salgsmaal === false), true); }
  lik('dreiebok: koblingen følger navnet ved ny innhenting', beholdKoblinger(ny(), { ...d, muligheter: [{ id: 'mu1', hvem: 'Delta', virksomhet: '1', mulighet: 's-1' }] }).muligheter.map((x) => x.mulighet), [undefined, 's-1']);
  lik('dreiebok: rigg uten pris får ingen sum', riggSum({ id: '1', hva: 'x', antall: 2, dager: 1 }) === undefined, true);
  lik('dreiebok: usikker lenke fjernes', (vaskRad('tider', { start: '09:00', slutt: '10:00', lenke: 'javascript:alert(1)' }, '1') as { lenke?: string }).lenke === undefined, true);
};
// Nyhetsfilene: samme artikler i samme rekkefølge som den fulle sammenslåingen, for alle utvalg av fagområder
async function nyhetTest() {
  const alle = fellesNyheter(), uten = (l: (FellesNyhet & { nr?: number })[]) => l.map(({ nr: _, ...n }) => n);
  const O: InternSektor[] = ['helse', 'maritim', 'kritisk', 'pa'];
  for (const omr of [['helse'], ['maritim'], ['kritisk', 'pa'], O] as InternSektor[][]) {
    const fasit = alle.filter((n) => n.omrader.some((o) => omr.includes(o)));
    const s = await lesNyeste(omr, 0, 40), langt = await lesNyeste(omr, 600, 640);
    lik(`nyheter ${omr.join('+')}`, [JSON.stringify(uten(await lesNyheter(omr))) === JSON.stringify(fasit), s.antall, JSON.stringify(uten(s.liste)) === JSON.stringify(fasit.slice(0, 40)), JSON.stringify(uten(langt.liste)) === JSON.stringify(fasit.slice(600, 640))], [true, fasit.length, true, true]);
  }
}
// Salgsreglene som fagdashbordene og WA Intern deler
{
  const idag = '2026-12-23', k = (x: Partial<KundeInfo>) => ({ notater: [], ...x }) as KundeInfo, m = (dato: string, gjennomfort?: boolean) => ({ id: dato, dato, tema: 'x', av: 'x', opprettet: '', gjennomfort });
  lik('fase: bare bekreftet møte er avholdt', [true, undefined, false].map((x) => gjeldendeFase(k({ fase: 'mote', moter: [m('2026-12-01', x)] }), idag)), ['avholdt', 'mote', 'mote']);
  lik('fase: møte registrert i etterkant er ikke bekreftet av seg selv', gjeldendeFase(k({ fase: 'mote', moter: [{ ...m('2026-12-01'), opprettet: '2026-12-02T10:00:00Z' }] }), idag), 'mote');
  lik('siste kontakt: bare gjennomførte møter', [true, undefined, false].map((x) => sisteKontakt(k({ sistKontakt: '2026-11-01', moter: [m('2026-12-01', x)] }), idag)), ['2026-12-01', '2026-11-01', '2026-11-01']);
  lik('oppfølging: ubekreftet møte kalles ikke avholdt', [true, undefined, false].map((x) => /er avholdt/.test(oppgave(k({ status: 'kunde', ansvarlig: 'A', moter: [m('2026-12-01', x)] }), idag)?.tekst || '')), [true, false, false]);
  lik('oppfølging: ubekreftet møte må avklares', oppgave(k({ status: 'kunde', ansvarlig: 'A', moter: [m('2026-12-01')] }), idag)?.type, 'etter-mote');
  lik('uavklart møte får datoen til møtet', uavklartMote(k({ fase: 'mote', moter: [m('2026-12-01')] }), idag), { dato: '2026-12-01' });
  lik('fase: nytt møte er fortsatt avtalt', gjeldendeFase(k({ fase: 'mote', moter: [m('2026-12-01'), m('2027-01-05')] }), idag), 'mote');
  lik('fase: passert dato uten registrert møte endres ikke', gjeldendeFase(k({ fase: 'mote', avtaltMote: '2026-12-01' }), idag), 'mote');
  lik('utvalg: passert møte vises ikke som kommende', iUtvalg(k({ fase: 'mote', status: 'prospekt', moter: [m('2026-12-01')] }), 'moter', idag), false);
  lik('kundestatus og salgsfase er to felt', [kundestatus(k({ status: 'kunde', fase: 'tilbud' })), iUtvalg(k({ status: 'kunde', fase: 'tilbud' }), 'kunde', idag), iUtvalg(k({ status: 'kunde', fase: 'tilbud' }), 'tilbud', idag)], ['kunde', true, true]);
  lik('utvalg i adressen', lesUtvalg('tilbud~Geiro'), { utvalg: 'tilbud', ansvarlig: 'Geiro' });
}
// CV-banken: fiktive personer
async function cvTest() {
  const c = tolkCv('Kari Fiktiv', 'SENIORRÅDGIVER', ['+47 900 00 000 · kari@example.com · Les mer', 'Kari er rådgiver med kjernekompetanse innen analyse. Hun har bakgrunn fra Avisen.', 'Hun har jobbet med kunder som Alfa og Beta. Her ga hun råd om strategi. Før Wergeland Apenes hadde hun kunder innen helse.', 'Kari har en årsenhet i økonomi. I tillegg har hun et årsstudium i språk ved Chr. Fiktivs Institutt.', 'KJERNEKOMPETANSE', 'Analyse · PR'], ['https://eksempel.no/ansatte/']);
  lik('cv: tittel, og uenighet meldes', [c.tittel, c.bekreft.length], ['Seniorrådgiver', 1]);
  lik('cv: omtale og fag', [c.omtale, c.fag], ['Kari er rådgiver med kjernekompetanse innen analyse.', ['Analyse', 'PR']]);
  lik('cv: erfaring', c.erfaring, 'Hun har bakgrunn fra Avisen. Før Wergeland Apenes hadde hun kunder innen helse.');
  lik('cv: setninger som navngir kunder skilles ut', c.kundeerfaring, 'Hun har jobbet med kunder som Alfa og Beta. Her ga hun råd om strategi.');
  lik('cv: utdanning', c.utdanning, 'Kari har en årsenhet i økonomi. I tillegg har hun et årsstudium i språk ved Chr. Fiktivs Institutt.');
  lik('cv: generell ansattside er ikke en CV', c.cv === undefined, true);
  lik('cv: telefon og e-post fjernes', [utenKontakt('Kort tekst. Ring 900 00 000.'), /900|@/.test(JSON.stringify(c))], ['Kort tekst.', false]);
  const p = (t: string) => `<a:p>${t.split('|').map((x) => `<a:r><a:t>${x}</a:t></a:r>`).join('')}</a:p>`, sp = (n: string, ...a: string[]) => `<p:sp><p:cNvPr id="1" name="${n}"/>${a.map(p).join('')}</p:sp>`;
  const filer: Record<string, string> = { 'ppt/slides/slide1.xml': sp('Title 1', 'CV-bank'), 'ppt/slides/slide2.xml': sp('Title 2', 'Ola Fiktiv') + sp('Content Placeholder 3', 'Ola |er| rådgiver.', 'KJERNEKOMPETANSE', 'A &amp; B · C') + sp('Subtitle 4', 'RÅDGIVER'), 'ppt/slides/_rels/slide2.xml.rels': '<Relationship Target="https://eksempel.no/ansatte/ola-fiktiv/" />' };
  const l = await lesCvbank({ file: (n) => (filer[n] ? { async: async () => filer[n] } : null) });
  lik('cv: lysbildet leses', l.map((x) => [x.navn, x.tittel, x.omtale, x.fag, x.cv, x.bekreft]), [['Ola Fiktiv', 'Rådgiver', 'Ola er rådgiver.', ['A & B', 'C'], 'https://eksempel.no/ansatte/ola-fiktiv/', []]]);
}
{ // Ny innhenting av dreieboken: bare foreslåtte endringer, og ingenting forsvinner
  const bok = (x: object) => vaskDreiebok({ tider: [{ start: '09:00', slutt: '09:45', status: 'Ledig', pris: 70000 }], muligheter: [], utgifter: [], inntekter: [], rigg: [], overnatting: [], huset: [], rom: [], ...x })!;
  const g = bok({ tider: [{ start: '09:00', slutt: '09:45', status: 'Bekreftet', hvem: 'Alfa AS', pris: 60000 }, { start: '10:00', slutt: '10:45', status: 'Ledig' }], muligheter: [{ hvem: 'Alfa', status: 'Kontaktet', nesteSteg: 'Ring' }, { hvem: 'Beta', tema: 'Eget tema' }], utgifter: [{ hva: 'Mat', hvem: 'A', belop: 100 }, { hva: 'Mat', hvem: 'B', belop: 200 }] });
  g.tider[0].mulighet = 's1'; g.tider[0].virksomhet = 'v1'; g.muligheter[0].mulighet = 's1';
  const ny = bok({ tider: [{ start: '09:00', slutt: '09:45', status: 'Ledig', pris: 70000 }], muligheter: [{ hvem: 'ALFA AS', status: 'Nei', tema: 'Tema' }, { hvem: 'Gamma' }], utgifter: [{ hva: 'Mat', hvem: 'B', belop: 250 }] });
  const f = foreslaEndringer(g, ny), kort = f.endringer.map((x) => [x.type, x.navn, x.felt || '', x.fra || '', x.til].join('|'));
  lik('import: foreslåtte endringer', [kort, f.beholdes], [['endre|Kl. 09.00, Alfa AS|Status|Booket|Til salgs', `endre|Kl. 09.00, Alfa AS|Pris|${(60000).toLocaleString('nb-NO')}|${(70000).toLocaleString('nb-NO')}`, 'fyll|Alfa|Tema||Tema', 'ny|Gamma|||', 'endre|Mat, B|Beløp|200|250'], 3]);
  const a = structuredClone(g), salg = brukEndringer(a, f.endringer.filter((x) => x.type !== 'endre'), () => 'ny1');
  lik('import: registrerte verdier består når de ikke velges', [salg, a.tider, a.muligheter.map((x) => [x.hvem, x.status, x.tema, x.nesteSteg, x.mulighet]), a.utgifter], [[], g.tider, [['Alfa', 'Kontaktet', 'Tema', 'Ring', 's1'], ['Beta', undefined, 'Eget tema', undefined, undefined], ['Gamma', undefined, undefined, undefined, undefined]], g.utgifter]);
  const c = structuredClone(g); lik('import: valgt bookingendring følges opp i salget', [brukEndringer(c, f.endringer.filter((x) => x.felt === 'Pris'), () => 'x'), c.tider[0].pris, c.tider[0].status], [['s1'], 70000, 'Bekreftet']);
  lik('import: samme fil gir ingen endringer', foreslaEndringer(g, structuredClone(g)), { endringer: [], beholdes: 0 });
  lik('import: låste rader foreslås ikke', foreslaEndringer(g, ny, (r) => r.mulighet === 's1').endringer.map((x) => x.navn), ['Gamma', 'Mat, B']);
}
{ // Roller og filtilgang
  const alle = INTERN_SEKTORER.map((s) => s.id), bruker = (id: string, kilde: 'kode' | 'epost') => ({ id, navn: id, fullt: id, kilde });
  const adm = (...a: Parameters<typeof passordprofil>) => { const p = passordprofil(...a); return kanAdministrere(p); };
  lik('roller: ingen er administrator før de er satt opp', [adm(alle, null), adm(alle, bruker('a', 'epost'))], [false, false]);
  lik('merket «innlogget» krever Microsoft-kontoen', [innloggetMerke(bruker('a', 'epost')), innloggetMerke(bruker('a', 'kode')), innloggetMerke(null)], [true, undefined, undefined]);
  lik('roller: administrator må være logget inn med Microsoft', [adm(alle, bruker('a', 'epost'), ['a']), adm(alle, bruker('a', 'kode'), ['a']), adm(alle, bruker('b', 'epost'), ['a']), adm(alle, null, ['a'])], [true, false, false, false]);
  const url = '/api/intern/fil/11111111-1111-4111-8111-111111111111/CV.pdf', l = (x: object) => ({ ...structuredClone(TOMT_LAGER), ...x }), nei = () => false;
  lik('filer: opplastet CV krever alle fagområdene', [kanApne(l({ radgivere: { a: { cv: url } } }), url, alle, nei), kanApne(l({ radgivere: { a: { cv: url } } }), url, ['helse', 'annet'], nei)], [true, false]);
  lik('filer: case knyttet til en kunde', [kanApne(l({ tjenester: { a: { lenker: [{ id: '1', tittel: '', url, kunde: 'k' }] } } }), url, alle, nei, (k) => k === 'k'), kanApne(l({ tjenester: { a: { lenker: [{ id: '1', tittel: '', url, kunde: 'k' }] } } }), url, alle, nei, nei)], [true, false]);
}
{ // Møtestatistikken
  const gammel = { dato: '2026-12-15', ansvarlig: 'Ola', opprettet: '2026-12-10T10:00:00Z' };
  lik('møter: «Booket av» i eldre registreringer', bookerAv(gammel), 'Ola');
  lik('møter: ansvarlig for møtet er booker, unntatt da feltet kunne være fylt ut med kundeansvarlig', [bookerAv({ ...gammel, opprettet: '2026-12-22T20:00:00Z' }), bookerAv({ ...gammel, opprettet: '2026-12-04T10:00:00Z' }), bookerAv({ ...gammel, opprettet: '2027-01-04T10:00:00Z' })], [undefined, 'Ola', 'Ola']);
  const folk = [{ navn: 'Ola', fullt: 'Ola Fiktiv Normann' }], sok = (x: string) => folk.find((y) => [y.navn, y.fullt].some((z) => z.toLowerCase() === x.toLowerCase()));
  lik('møter: navn med etternavn eller initial', ['Ola', 'Ola N.', 'ola normann', 'Ola Hansen', 'Per'].map((x) => finnNavn(sok, x)?.navn), ['Ola', 'Ola', 'Ola', undefined, undefined]);
  lik('møter: bookingdato', [bookingdato(gammel), bookingdato({ ...gammel, dato: '2026-12-09' }), bookingdato({ ...gammel, booketDato: '2026-12-01' })], ['2026-12-10', undefined, '2026-12-01']);
  lik('møter: verken passert dato eller registrering i etterkant er gjennomført', [erGjennomfort(gammel), erGjennomfort({ ...gammel, dato: '2026-12-09' }), erGjennomfort({ ...gammel, dato: '2026-12-09', gjennomfort: true }), erGjennomfort({ ...gammel, dato: '2026-12-09', gjennomfort: false })], [undefined, undefined, true, false]);
  lik('møter: registrert som ikke bekreftet', erGjennomfort({ ...gammel, dato: '2026-12-09', gjennomfort: null }), undefined);
  const m = (x: object) => ({ id: 'a', dato: '2026-12-15', tema: 'Tema', sektor: 'helse' as InternSektor, ...x }), tall = (x: object) => ({ fremover: 0, booket: 0, utenDato: 0, gjennomfort: 0, ubekreftet: 0, avlyst: 0, deltatt: 0, ...x });
  const stat = (...moter: ReturnType<typeof m>[]) => motestatistikk([{ moter }], (n) => n, '2026-12-01', '2026-12-23');
  lik('møter: samme møte i to fagområder', slaSammen([m({ tid: '10:00', deltakere: 'Ola N' }), m({ sektor: 'pa', tid: '10:00', tema: 'Annet', booketAv: 'Ola' })]).map((x) => [x.sektorer, x.booketAv, x.foringer.length]), [[['helse', 'pa'], 'Ola', 2]]);
  lik('møter: ulike klokkeslett er to møter', [slaSammen([m({ tid: '10:00' }), m({ sektor: 'pa', tid: '13:00' })]).length, muligDobbelt([m({ tid: '10:00' }), m({ sektor: 'pa', tid: '13:00' })]).length], [2, 0]);
  lik('møter: to møter i ett fagområde', [slaSammen([m({}), m({ id: 'b', tema: 'Annet' })]).length, muligDobbelt([m({}), m({ id: 'b', tema: 'Annet' })]).length], [2, 0]);
  const usikre = [m({}), m({ id: 'b', sektor: 'pa', tema: 'Annet', tid: '10:00' })];
  lik('møter: usikker dobbeltføring er et forslag, ikke en sammenslåing', [slaSammen(usikre).length, muligDobbelt(usikre).length], [2, 1]);
  lik('møter: felles møte-ID, også når datoene er ulike', [slaSammen([m({ felles: 'm-1' }), m({ id: 'b', sektor: 'pa', dato: '2026-12-16', felles: 'm-1' })]).length, slaSammen([m({ felles: 'm-1' }), m({ id: 'b', sektor: 'pa', felles: 'm-2' })]).length], [1, 2]);
  lik('møter: avklart som to ulike', [slaSammen([m({ tid: '10:00', tema: 'X', ulike: ['b'] }), m({ id: 'b', sektor: 'pa', tid: '10:00', tema: 'X' })]).length, muligDobbelt([m({ ulike: ['b'] }), m({ id: 'b', sektor: 'pa' })]).length], [2, 0]);
  lik('møter: likt klokkeslett uten felles tema eller deltakere er usikkert', [slaSammen([m({ tid: '10:00', deltakere: 'Ola' }), m({ id: 'b', sektor: 'pa', tid: '10:00', tema: 'Annet', deltakere: 'Kari' })]).length, slaSammen([m({ tid: '10:00', tema: 'Møte' }), m({ id: 'b', sektor: 'pa', tid: '10:00', tema: 'Møte' })]).length], [2, 2]);
  lik('møter: telles én gang, på den som booket, og på alle som deltok', stat(m({ tid: '09:00', booketAv: 'Ola', booketDato: '2026-12-01', gjennomfort: true, deltakere: 'Ola, Kari' }), m({ sektor: 'pa', tid: '09:00', booketAv: 'Kari', booketDato: '2026-12-02' }), m({ dato: '2027-01-05', booketAv: 'Kari', booketDato: '2026-12-20' }), m({ dato: '2026-12-16', booketDato: '2026-11-30' }), m({ dato: '2026-12-17', booketDato: '2026-12-10', gjennomfort: false })),
    { ...tall({ fremover: 1, booket: 3, gjennomfort: 1, ubekreftet: 1, avlyst: 1 }), ukjent: tall({ booket: 1, ubekreftet: 1, avlyst: 1 }), utenDeltakere: 0, per: { Ola: tall({ booket: 1, gjennomfort: 1, deltatt: 1 }), Kari: tall({ booket: 1, fremover: 1, deltatt: 1 }) } });
  lik('møter: status', [m({}), m({ gjennomfort: true }), m({ gjennomfort: false }), m({ dato: '2026-12-23' }), m({ dato: '2027-01-05', gjennomfort: false }), m({ dato: '2026-12-23', gjennomfort: true })].map((x) => motestatus(x, '2026-12-23')), ['ubekreftet', 'gjennomfort', 'avlyst', 'kommende', 'avlyst', 'gjennomfort']);
  lik('møter: ukjent bookingdato telles for seg, avlyst er ikke kommende', stat(m({ dato: '2027-01-05', booketAv: 'Ola' }), m({ dato: '2027-01-06', booketAv: 'Ola', booketDato: '2026-12-20', gjennomfort: false })).per.Ola, tall({ fremover: 1, booket: 1, utenDato: 1, avlyst: 1 }));
  lik('møter: møteansvarlig er verken booker eller deltaker', stat(m({ moteansvarlig: 'Ola', deltakere: 'Kari', gjennomfort: true })), { ...tall({ utenDato: 1, gjennomfort: 1 }), ukjent: tall({ utenDato: 1, gjennomfort: 1 }), utenDeltakere: 0, per: { Kari: tall({ deltatt: 1 }) } });
  lik('møter: bare møteansvarlig ført, da mangler deltakerne', (({ per, utenDeltakere }) => [Object.keys(per), utenDeltakere])(stat(m({ moteansvarlig: 'Ola', gjennomfort: true }))), [[], 1]);
  lik('møter: uten deltakere får ikke bookeren deltakelse', (({ per, utenDeltakere }) => [per.Ola.deltatt, utenDeltakere])(stat(m({ booketAv: 'Ola', gjennomfort: true }))), [0, 1]);
  lik('møter: booket før perioden, holdt i perioden', stat(m({ booketAv: 'Ola', booketDato: '2026-11-10', gjennomfort: true })).per.Ola, tall({ gjennomfort: 1 }));
  lik('møter: perioder', (['maned', 'kvartal', 'ar', 'ar12'] as const).map((p) => periodeFra(p, '2026-12-23')), ['2026-12-01', '2026-10-01', '2026-01-01', '2025-12-23']);
  lik('utvalg: møte som ikke ble holdt, er ikke avholdt', gjeldendeFase({ fase: 'mote', moter: [{ id: 'x', dato: '2026-12-01', tema: '', av: '', opprettet: '', gjennomfort: false }] }, '2026-12-23'), 'mote');
}
dreiebokTest().then(cvTest).then(nyhetTest).then(() => {
// Erfaring og teamvalg
{
  const v = (x: Partial<Virksomhet>): Virksomhet => ({ id: 'v1', navn: 'Testfisk AS', bransje: 'Havbruk', deler: [], ansvarlige: [], kontakter: [], moter: [], tjenester: [], aktuelle: [], ...x });
  const rg = [r({ id: 'a', navn: 'Anne', fullt: 'Anne A', kompetanse: ['pr'], niva: { pr: 3 } }), r({ id: 'b', navn: 'Bo', fullt: 'Bo B', kompetanse: ['pr', 'pa'], niva: { pr: 1 }, erfaring: 'Rådgiver i havbruksnæringen', vil: ['krise'] }), r({ id: 'c', navn: 'Cis', fullt: 'Cis C', kundeerfaring: 'Strategi for Testfisk og andre.' }), r({ id: 'x', navn: 'Xan', fullt: 'Xan X' })];
  rg[0].jobbet = [{ id: 'j1', kunde: 'v2', kundeNavn: 'Annenfisk', sektor: 'maritim', hva: 'Mediestrategi', fra: '2023', til: '2025', tjenester: ['krise'] }];
  const del = (sektor: InternSektor, ansvarlig: string, status: 'kunde' | 'prospekt') => ({ sektor, nokkel: 'x', ansvarlig, status, notater: 0, utvalg: [] });
  const kunder = [v({ ansvarlige: ['Bo'], deler: [del('maritim', 'Bo', 'prospekt')], status: 'prospekt', moter: [{ id: 'm', dato: '2026-12-01', tema: 'M', deltakere: 'Bo, Cis', sektor: 'maritim' }, { id: 'm2', dato: '2027-01-20', tema: 'M', deltakere: 'Anne', sektor: 'maritim' }] }), v({ id: 'v2', navn: 'Annenfisk AS' })];
  const pr = [p({ team: [{ r: 'b', timer: 37.5 }], kunde: 'v2', kundeNavn: 'Annenfisk', navn: 'Kampanje', start: '2027-01-11', slutt: '2027-02-05' })];
  const uker = ukerFra('2026-12-22', 12), tj = [['pr', 'PR'], ['pa', 'PA'], ['krise', 'Krise']].map(([id, navn]) => ({ id, navn, beskrivelse: '', ikon: '', farge: '', referanser: [], lenker: [] }));
  const d = { virksomheter: kunder, prosjekter: pr, radgivere: rg, tjenester: tj, idag: '2026-12-22', kapasitet: kapasitet(rg, uker, pr) };
  const e = erfaringer(d, (t) => rg.find((x) => x.id === t || x.navn === t || x.fullt === t));
  const delt = v({ status: 'kunde', ansvarlige: ['Anne', 'Bo'], deler: [del('helse', 'Anne', 'kunde'), del('pa', 'Bo', 'prospekt')] });
  lik('kundeansvarlig følger statusen i eget fagområde', [erfaringer({ ...d, virksomheter: [delt], prosjekter: [] }, (t) => rg.find((x) => x.navn === t)).filter((x) => x.v === 'v1' && x.type !== 'cv').map((x) => `${x.r}:${x.hva}`), kundeansvarlige(delt), kundeansvarlige({ ...delt, status: 'prospekt' })], [['a:Kundeansvarlig', 'b:Ansvarlig i salgsarbeidet'], ['Anne'], ['Anne', 'Bo']]);
  lik('erfaring: ubekreftet møte teller ikke', e.map((x) => `${x.r}:${x.type}:${x.navn}`).sort(), ['a:erfaring:Annenfisk AS', 'b:oppdrag:Annenfisk AS', 'b:salg:Testfisk AS', 'c:cv:Testfisk AS']);
  const finnR = (t?: string) => rg.find((x) => x.id === t || x.navn === t || x.fullt === t);
  const holdt = erfaringer({ ...d, virksomheter: [{ ...kunder[0], moter: [{ ...kunder[0].moter[0], gjennomfort: true }, { ...kunder[0].moter[0], id: 'm3', tid: '13:00', tema: 'Annet', gjennomfort: true }] }, kunder[1]] }, finnR);
  lik('erfaring: bekreftede møter telles hver for seg', holdt.filter((x) => x.type === 'mote').map((x) => `${x.r}:${x.hva}`), ['b:2 møter siste 12 md.', 'c:2 møter siste 12 md.']);
  const plan = erfaringer({ ...d, prosjekter: [{ ...pr[0], status: 'planlagt' }] }, finnR);
  lik('erfaring: planlagt oppdrag er ikke gjennomført arbeid', [plan.find((x) => x.prosjekt)!.type, erArbeid(plan.find((x) => x.prosjekt)!)], ['planlagt', false]);
  lik('erfaring: kundeoppdrag skilles fra møter og salg', perArt(holdt.filter((x) => x.r === 'b')).map((x) => x.id), ['oppdrag', 'salg']);
  const baresalg = finnKandidater({ ...d, radgivere: [r({ id: 'b', navn: 'Bo', fullt: 'Bo B' })] }, holdt.filter((x) => x.type === 'mote' || x.type === 'salg'), { kunde: kunder[0], tjenester: [], fag: [], sektor: '', ord: [], fra: 8, uker: 4 });
  lik('møter og salg vises, men gir ikke teamforslag', [baresalg.length, foreslaTeam(baresalg, [], 3)], [1, []]);
  const delvis = kapasitet(rg, uker, [...pr, { ...pr[0], id: 'p9', navn: 'Uten timer', team: [{ r: 'b', timer: 0 }, { r: 'a', timer: 10 }] }]);
  lik('kapasitet: manglende timer gir ikke tilstrekkelig grunnlag', [tilstrekkelig(delvis[0]), tilstrekkelig(delvis[1]), samlet(delvis, 3)], [true, false, 10 / 37.5]);
  const med = finnKandidater({ ...d, kapasitet: kapasitet(rg, uker, [{ ...pr[0], team: [{ r: 'b', timer: 10 }] }, { ...pr[0], id: 'p9', team: [{ r: 'b', timer: 0 }] }]) }, e, { kunde: undefined, tjenester: ['pr'], fag: [], sektor: '', ord: [], timer: 10, fra: 3, uker: 4 });
  lik('ledig tid er usikker når timer mangler', (({ ledig, nokTid, usikker }) => [ledig, nokTid, usikker])(med.find((x) => x.r.id === 'b')!), [27.5, null, true]);
  lik('tjenester fra fag', [tjenesterFraFag(['Myndighetskontakt', 'Pressearbeid']), tjenesterFraFag(['Strategisk analyse', 'Prosjektledelse']), tjenesterFraFag(['Krisehåndtering', 'Helse og markedstilgang'])], [['public-affairs', 'pr'], [], ['access', 'krise']]);
  lik('periode', e.find((x) => x.r === 'a')!.periode, '2023–2025');
  const behov = { kunde: kunder[0], tjenester: ['pr', 'pa', 'krise'], fag: [], sektor: '' as const, ord: ['havbruk'], timer: 10, fra: 3, uker: 4 };
  const k = finnKandidater(d, e, behov);
  const k1 = (id: string) => k.find((x) => x.r.id === id)!;
  lik('uten treff er ikke med', k.some((x) => x.r.id === 'x'), false);
  lik('kundenavnet i CV-en teller', k1('c').grunner[0], 'Testfisk AS er nevnt i kundeerfaringen');
  lik('fullbooket har ikke tid, uregistrert er ukjent', [k1('b').ledig, k1('b').nokTid, k1('a').ledig, k1('a').nokTid], [0, false, null, null]);
  lik('levert tjenesten teller som dekket', k1('a').dekker.includes('t:krise'), true);
  lik('begynnelsen av ordet holder', k1('b').grunner.some((g) => g.includes('«havbruk» står i tidligere erfaring')), true);
  lik('pågående arbeid i samme bransje varsles', [k1('b').merknader.length, k1('a').merknader.length], [1, 0]);
  const id = behovsliste(behov, d).map((x) => x.id);
  lik('fullbooket foreslås ikke', foreslaTeam(k, id, 3).includes('b'), false);
  lik('teamet dekker behovene når alle har tid', foreslaTeam(finnKandidater(d, e, { ...behov, fra: 8 }), id, 3).sort(), ['a', 'b']);
  lik('bare kunde valgt fyller teamet', foreslaTeam(finnKandidater(d, e, { ...behov, tjenester: [], ord: [], fra: 8 }), [], 2).length, 2);
  lik('ett navn i begynnelsen av et annet er ikke treff', finnKandidater({ ...d, radgivere: [r({ id: 'q', kundeerfaring: 'Testfiskeren' })] }, [], { ...behov, tjenester: [], ord: [] }).length, 0);
  lik('høyest nivå først', kompetanser(d)[0].hvem.map((x) => x.r), ['a', 'b']);
  lik('kapasitetsutsnitt', [utsnitt(d.kapasitet[1], 0, 3).registrert, utsnitt(d.kapasitet[1], 3, 4).registrert], [false, true]);
}
{
  const enc = new TextEncoder();
  const csv = lesCsv(enc.encode('Timeliste 2025;;;;;\nAnsatt;Kundenr;Kunde;Prosjektleder;Prosjekt;Dato;Timer\nBo Midt Berg;1;10001 Testfisk AS;X;12 Kampanje vår;03.02.2025;7,5\n"Berg, Bo";1;10001 Testfisk AS;X;"12 Kampanje";2024-11-01;2\nBo Berg;2;10002 24SevenOffice AS;X;13 PR;45700;1\nBo Berg;;;X;14 Internt;45700;9\nSum;;;;;;19,5'))!;
  lik('kolonner i timeliste', csv.valg, { ansatt: 0, kunde: 2, prosjekt: 4, dato: 5, timer: 6 });
  lik('linjer i timeliste', samleTimer(csv, csv.valg).map((x) => [x.ansatt, x.kunde, x.prosjekt, x.fra, x.timer]), [['Bo Midt Berg', 'Testfisk AS', 'Kampanje vår', '2025', 7.5], ['Berg, Bo', 'Testfisk AS', 'Kampanje', '2024', 2], ['Bo Berg', '24SevenOffice AS', 'PR', '2025', 1]]);
  const sitat = lesCsv(enc.encode('Ansatt,Kunde,Prosjekt,Måned,Antall timer\nBo Berg,"Fisk, Salt AS","Si ""hei"" nå",2025-03,"1 200,5"\nBo Berg,24SevenOffice,PR,mars 2024,1'))!;
  lik('sitattegn, komma og tusenskille', samleTimer(sitat, sitat.valg).map((x) => [x.kunde, x.prosjekt, x.fra, x.timer]), [['Fisk, Salt AS', 'Si "hei" nå', '2025', 1200.5], ['24SevenOffice', 'PR', '2024', 1]]);
  lik('eldre tegnsett', lesCsv(new Uint8Array([...'Ansatt;Kunde\nBj'].map((c) => c.charCodeAt(0)).concat(0xf8, ...[...'rn Li;Fisk'].map((c) => c.charCodeAt(0)))))!.rader[0][0], 'Bjørn Li');
  lik('uten overskrifter', lesCsv(enc.encode('a;b\n1;2')), null);
  const folk = [{ fullt: 'Bo Midt Berg' }, { fullt: 'Bo Hansen' }];
  lik('ansatt kjennes igjen på første og siste navn', ['Bo Berg', 'Berg, Bo Midt', 'Bo', 'Bo Dahl'].map((n) => finnAnsatt(folk, n)?.fullt), ['Bo Midt Berg', 'Bo Midt Berg', undefined, undefined]);
}
{
  const c = tolkCase('Testcase', [['Kort om saken.'], ['Utfordringen'], ['Kort om problemet.'], ['Slik gjorde vi det'], ['01'], ['Innsikt', 'Første tiltak.'], ['02'], ['Krisehåndtering', 'Andre tiltak.'], ['Nøkkelen til suksess'], ['Første punkt'], ['Bildet viser noe.'], ['Resultatet'], ['7 %'], ['av noe'], ['XX mill.'], ['av noe annet']], 'helse')!;
  lik('case fra lysbilde', c, { tittel: 'Testcase', sektor: 'helse', ingress: 'Kort om saken.', utfordring: 'Kort om problemet.', tiltak: [{ navn: 'Innsikt', tekst: 'Første tiltak.' }, { navn: 'Krisehåndtering', tekst: 'Andre tiltak.' }], nokler: ['Første punkt'], resultater: [{ tall: '7 %', tekst: 'av noe' }], mangler: true });
  lik('skilleark er ikke en case', tolkCase('WA Helse - Casebank', [['Bedre helse']]), null);
  lik('uferdige tall kopieres ikke', tilUtklipp(c).includes('XX'), false);
  const caser = [{ ...c, id: '1', kunde: 'v1', tjenester: ['krise'] }, { ...c, id: '2', tittel: 'B', sektor: 'pa' as const, kunde: 'v2', tjenester: ['pr'] }, { ...c, id: '3', tittel: 'C', sektor: undefined }];
  lik('arkiverte caser foreslås ikke, og casene på tjenestene er med', alleCaser([{ ...caser[0], arkivert: true }, caser[1]], [{ id: 'pr', navn: 'PR', lenker: [{ id: 'l1', tittel: 'Skrevet case', url: '', type: 'case', tekst: 'T', kunde: 'v1' }, { id: 'l2', tittel: 'b', url: '', type: 'case' }, { id: 'l3', tittel: 'Plansje', url: 'x', type: 'presentasjon' }] }], () => 'Kunde').map((x) => [x.id, x.kundeNavn]), [['2', undefined], ['pr:l1', 'Kunde']]);
  lik('relevante caser', relevanteCaser(caser, { kunde: { id: 'v2', navn: 'x', bransje: 'Havbruk' }, bransjeFor: (id) => (id === 'v1' ? 'Havbruk' : 'Annet'), tjenester: ['krise'], navnFor: (x) => x }).map((x) => [x.c.id, x.grunner]), [['2', ['Samme kunde']], ['1', ['Samme bransje: Havbruk', 'krise']]]);
}
{
  const k = (start: KundeInfo, felt: Record<string, unknown>) => { const x = { ...start }; endre(x, { felt }, 'Test', '1'); return [x.status ?? null, x.fase ?? null]; };
  lik('Kunde er ikke en salgsfase', [k({}, { fase: 'vunnet' }), k({ fase: 'tilbud' }, { fase: 'vunnet' })], [['kunde', null], ['kunde', 'tilbud']]);
  lik('eldre fase beholdes, og kundestatus følger med når den byttes', [k({ fase: 'vunnet' }, { fase: 'vunnet' }), k({ fase: 'vunnet' }, { fase: 'aktuell' }), k({ fase: 'vunnet', status: 'tidligere' }, { fase: '' })], [[null, 'vunnet'], ['kunde', 'aktuell'], ['tidligere', null]]);
  lik('pitchlisten gir kundestatus uten fase', pitchlisteFase('Eksisterende kunde'), { kunde: true });
  const l = [{ id: '1', tittel: 'A', dato: '2026-01-01' }, { id: '2', tittel: 'B', dato: '2026-01-01', ferdig: true }, { id: '3', tittel: 'C', dato: '2026-03-01' }, { id: '4', tittel: 'D' }];
  lik('forsinkede leveranser', [forsinkede({ status: 'pagar', leveranser: l }, '2026-02-01').map((x) => x.id), forsinkede({ status: 'pause', leveranser: l }, '2026-02-01')], [['1'], []]);
}
console.log(feil ? `${feil} feil` : 'Alle kontroller bestått'); process.exit(feil ? 1 : 0);
});
