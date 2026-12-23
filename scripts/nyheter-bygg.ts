// Slår sammen de lagrede artiklene fra fagområdene før bygging. Kjøres av «npm run build». Henter ingenting og bruker ikke KI.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fellesNyheter, nyhetskilder } from '../lib/nyheter/felles';
import { delOpp, MAPPE } from '../lib/nyheter/les';

(async () => {
  const { indeks, deler } = delOpp(fellesNyheter(), nyhetskilder());
  await rm(MAPPE, { recursive: true, force: true });
  await mkdir(MAPPE, { recursive: true });
  await Promise.all([['indeks', indeks] as const, ...Object.entries(deler)].map(([n, x]) => writeFile(path.join(MAPPE, `${n}.json`), JSON.stringify(x))));
  console.log(`Nyheter: ${Object.values(indeks.deler).reduce((a, n) => a + n, 0)} artikler i ${Object.keys(deler).length} filer`);
})();
