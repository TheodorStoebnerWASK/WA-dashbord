// Prøver hele veien: kopi av registre og dokumenter til et eget lager, tap av hovedlageret, og gjenoppretting derfra.
// Kjøres mot filer i en midlertidig mappe, aldri mot ekte data. Kjør: npx tsx scripts/sikkerhetskopi-test.ts
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { createHash, randomBytes } from 'node:crypto';
const rot = fs.mkdtempSync(path.join(os.tmpdir(), 'wa-kopi-')), hoved = path.join(rot, 'hoved'), eget = path.join(rot, 'eget');
fs.mkdirSync(hoved); process.env.KUNDER_TESTFIL = path.join(hoved, 'k.json'); process.env.SIKKERHETSKOPI_TESTMAPPE = eget;
let feil = 0; const ok = (n: string, x: unknown, e?: unknown) => { if (!x) feil++; console.log(x ? 'ok  ' : 'FEIL', n, x ? '' : JSON.stringify(e)); };
const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
/** Innholdet i hovedlageret uten kopiene */
const avtrykk = () => Object.fromEntries(fs.readdirSync(hoved).filter((x) => !x.endsWith('.lager')).sort().map((x) => [x, sha(fs.readFileSync(path.join(hoved, x)))]));
(async () => {
  const k = await import('../lib/sikkerhetskopi'), { skrivDel, lesInfo, lesFil } = await import('../lib/intern/fillager');
  const skriv = (n: string, d: object) => fs.writeFileSync(path.join(hoved, n), JSON.stringify(d));
  const mote = { id: 'm', dato: '2026-12-01', tema: 'Prøve', av: 'A', opprettet: '' };
  skriv('k.json', { 'egen-a': { navn: 'Prøve A', status: 'kunde', notater: [{ id: 'n', tekst: 'æøå', av: 'A', dato: '2026-12-01' }], moter: [mote] } });
  for (const s of ['maritim', 'kritisk', 'pa', 'annet']) skriv(`k-${s}.json`, { [`egen-${s}`]: { navn: s, notater: [] } });
  skriv('k-intern.json', { prosjekter: [{ id: 'p' }], caser: [{ id: 'c' }] });
  const id = '11111111-1111-4111-8111-111111111111', id2 = '22222222-2222-4222-8222-222222222222', deler = [randomBytes(300_000), randomBytes(1234)];
  for (const i of [id, id2]) { for (const [n, d] of deler.entries()) await skrivDel(i, String(n), d); await skrivDel(i, 'info.json', Buffer.from(JSON.stringify({ navn: 'CV.pdf', storrelser: deler.map((x) => x.length), dato: '' }))); }
  const for_ = avtrykk(), adresser = [`/api/intern/fil/${id}/CV.pdf`, `/api/intern/fil/${id2}/CV.pdf`];

  const kopi = await k.taKopi('prøve'), s = await k.speil(Date.now() + 1e4);
  ok('kopien ligger i begge lagrene', s.eget && s.rest === 0 && (await k.kopier())[0].egen && Object.keys(kopi.filer).length === 6, [s, kopi]);
  ok('dokumentene er kopiert begge steder', JSON.stringify(await k.dokumentstatus(adresser)) === JSON.stringify({ antall: 2, borte: 0, utenKopi: 0, utenEgen: 0 }), await k.dokumentstatus(adresser));
  const p = await k.provKopi(); ok('prøven av kopien består uten å endre noe', p.ok && JSON.stringify(avtrykk()) === JSON.stringify(for_), p); console.log('     ', p.tekst);

  // Hele hovedlageret går tapt, også kopiene som lå der
  fs.rmSync(hoved, { recursive: true }); fs.mkdirSync(hoved);
  ok('hovedlageret er tomt', !fs.readdirSync(hoved).length && (await k.dokumentstatus(adresser)).borte === 2);
  ok('kopien finnes fortsatt', (await k.kopier()).some((x) => x.id === kopi.id));
  for (const f of Object.keys(k.GJENOPPRETTES)) ok(`${k.GJENOPPRETTES[f]} er satt tilbake`, await k.gjenopprett(kopi.id, f));
  const d = await k.gjenopprettDokumenter(); ok('dokumentene er satt tilbake', d.rest === 0 && d.antall === 6, d);
  ok('alt er likt byte for byte', JSON.stringify(avtrykk()) === JSON.stringify(for_), [avtrykk(), for_]);
  ok('dokumentet kan åpnes', Buffer.from(await new Response(lesFil(id, (await lesInfo(id))!)).arrayBuffer()).equals(Buffer.concat(deler)));

  // En gjenoppretting kan angres, og en ødelagt kopi oppdages
  skriv('k.json', { 'egen-a': { navn: 'Endret', notater: [] } }); await k.gjenopprett(kopi.id, 'kunder/kunder.json');
  const forrige = (await k.kopier()).find((x) => x.grunn === 'før gjenoppretting')!; await k.gjenopprett(forrige.id, 'kunder/kunder.json');
  ok('gjenopprettingen kan angres', /Endret/.test(fs.readFileSync(process.env.KUNDER_TESTFIL!, 'utf8')));
  ok('ugyldige navn avvises', !(await k.gjenopprett('../../etc', 'kunder/kunder.json')) && !(await k.gjenopprett(kopi.id, 'sikkerhet/innlogging.json')));
  const siste = (await k.kopier())[0]; fs.writeFileSync(path.join(eget, 'sikkerhetskopi', siste.id, 'kunder/pa.json'), '{"ødelagt'); const q = await k.provKopi(); ok('ødelagt kopi oppdages', !q.ok && /pa\.json/.test(q.tekst), q);
  fs.rmSync(rot, { recursive: true }); console.log(feil ? `${feil} feil` : 'Sikkerhetskopi bestått'); process.exit(feil ? 1 : 0);
})();
