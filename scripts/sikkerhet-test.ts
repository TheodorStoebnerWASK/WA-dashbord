// Kontrollerer innloggingen: signatur, utløpstid, nytt passord, sperre og adresser. Kjør: npx tsx scripts/sikkerhet-test.ts
process.env.AUTH_SECRET = 'x'.repeat(32); process.env.DASHBOARD_PASSWORD = 'helse-passord'; process.env.DASHBOARD_PASSWORD_PA = 'pa-passord'; process.env.DASHBOARD_EGNE_PASSORD = '1';
import { cookieFor, lagToken, tilganger, type Tilgang } from '../lib/auth';
import { forsok, nett, registrerFeil, sperretI } from '../lib/innloggingsvern';
let feil = 0; const ok = (n: string, x: boolean) => { if (!x) feil++; console.log(x ? 'ok  ' : 'FEIL', n); };
const med = (s: Tilgang, v: string) => tilganger((n) => (n === cookieFor(s) ? v : undefined));
(async () => {
  const t = await lagToken('helse-passord', 'helse'), [ut, sig] = t.split('.');
  ok('gyldig kapsel', (await med('helse', t)).includes('helse'));
  ok('gir ikke andre dashbord', !(await med('helse', t)).includes('pa') && !(await med('pa', t)).length);
  ok('endret utløpstid avvises', !(await med('helse', `${Number(ut) + 1}.${sig}`)).length);
  const na = Date.now; Date.now = () => na() + 31 * 864e5; ok('utløpt kapsel avvises', !(await med('helse', t)).length); Date.now = na;
  delete process.env.DASHBOARD_EGNE_PASSORD; ok('felles passord: én innlogging gjelder alle dashbordene', (await med('helse', t)).join() === 'intern,helse,maritim,kritisk,pa');
  ok('felles passord: gammel innlogging med annet passord gjelder ikke', !(await med('pa', await lagToken('pa-passord', 'pa'))).length); ok('felles passord: passordet til PA virker ikke for helse', !(await med('helse', await lagToken('pa-passord', 'helse'))).length); process.env.DASHBOARD_EGNE_PASSORD = '1';
  process.env.DASHBOARD_PASSWORD = 'nytt'; ok('nytt passord logger ut', !(await med('helse', t)).length); process.env.DASHBOARD_PASSWORD = 'helse-passord';
  const gammel = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${process.env.AUTH_SECRET}:helse-passord`))).toString('hex');
  ok('gammel kapsel uten utløp avvises', !(await med('helse', gammel)).length);
  const s = process.env.AUTH_SECRET, m = process.env as Record<string, string | undefined>; delete m.AUTH_SECRET; delete m.CRON_SECRET; delete m.BLOB_READ_WRITE_TOKEN; const f = m.NODE_ENV; m.NODE_ENV = 'production';
  ok('uten hemmelighet slipper ingen inn', !(await med('helse', await lagToken('helse-passord', 'helse'))).length); m.NODE_ENV = f; m.AUTH_SECRET = s;
  ok('IPv6 samles per nett', nett('2001:db8:1:2::1') === nett('2001:0db8:1:2:ffff::9') && nett('2001:db8:1:3::1') !== nett('2001:db8:1:2::1') && nett('10.0.0.1') === '10.0.0.1' && nett('::1') === '0:0:0:0');
  const svar = await Promise.all(Array.from({ length: 50 }, () => forsok('10.9.9.9', async () => { await new Promise((r) => setTimeout(r, 5)); await registrerFeil('10.9.9.9'); return 1; })));
  ok('høyst tre samtidige forsøk', svar.filter((x) => 'svar' in x).length === 3);
  for (let i = 0; i < 10; i++) await registrerFeil('2001:db8:9:9::1'); ok('sperret etter ti forsøk, også fra nabonummer', (await sperretI('2001:db8:9:9::2')) > 0 && (await sperretI('2001:db8:9:8::1')) === 0);
  console.log(feil ? `${feil} feil` : 'Sikkerhet bestått'); process.exit(feil ? 1 : 0);
})();
