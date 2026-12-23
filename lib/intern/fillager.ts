// Opplastede dokumenter i det private lageret under intern/filer/<id>/. Filen ligger i deler, med opplysningene i info.json.
// Filer slettes ikke herfra. Fjernes den siste henvisningen til filen, kan den ikke lenger åpnes.
import { get, put } from '@vercel/blob';
import { TESTFIL } from '../kundeLager';
import { INTERN_SEKTORER, type InternLager, type InternSektor, type Prosjekt } from './typer';

export interface Filinfo { navn: string; storrelser: number[]; av?: string; dato: string }
const sti = (id: string, del: string) => `intern/filer/${id}/${del}`;
const lokal = (id: string, del: string) => `${TESTFIL}.filer-${id}-${del}`; // bare ved lokal testing

export async function skrivDel(id: string, del: string, data: Buffer) {
  if (TESTFIL) { (await import('node:fs')).writeFileSync(lokal(id, del), data); return; }
  await put(sti(id, del), data, { access: 'private', allowOverwrite: true, addRandomSuffix: false, contentType: del === 'info.json' ? 'application/json' : 'application/octet-stream' });
}
async function lesDel(id: string, del: string): Promise<ReadableStream<Uint8Array> | null> {
  if (TESTFIL) { const fs = await import('node:fs'); return fs.existsSync(lokal(id, del)) ? new Response(new Uint8Array(fs.readFileSync(lokal(id, del)))).body : null; }
  const r = await get(sti(id, del), { access: 'private', useCache: del !== 'info.json' });
  return r?.statusCode === 200 ? r.stream : null;
}
export async function lesInfo(id: string): Promise<Filinfo | null> {
  const s = await lesDel(id, 'info.json');
  return s ? new Response(s).json() : null;
}
/** Delene etter hverandre som én strøm, så store filer ikke må ligge i minnet. */
export function lesFil(id: string, info: Filinfo): ReadableStream<Uint8Array> {
  let nr = 0, leser: ReadableStreamDefaultReader<Uint8Array> | null = null;
  return new ReadableStream({
    async pull(ut) {
      for (;;) {
        if (!leser) {
          if (nr >= info.storrelser.length) { ut.close(); return; }
          const s = await lesDel(id, String(nr++));
          if (!s) throw new Error(`Mangler del ${nr} av filen`);
          leser = s.getReader();
        }
        const { done, value } = await leser.read();
        if (!done) { ut.enqueue(value); return; }
        leser = null;
      }
    },
    async cancel() { await leser?.cancel(); },
  });
}

/** Om filen er i bruk på et sted brukeren har tilgang til. Dokumenter for ett fagområde vises bare for dem som har det. */
export function kanApne(l: InternLager, url: string, har: InternSektor[], seProsjekt: (x: Prosjekt) => boolean, seKunde: (id: string) => boolean = () => true) {
  return l.ressurser.some((r) => r.url === url && (!r.sektor || har.includes(r.sektor)))
    || Object.values(l.tjenester).some((t) => t.lenker?.some((x) => x.url === url && (!x.kunde || seKunde(x.kunde))))
    || l.prosjekter.some((x) => x.lenker?.some((y) => y.url === url) && seProsjekt(x))
    // En opplastet CV kan navngi kunder fra alle fagområdene
    || (INTERN_SEKTORER.every((s) => har.includes(s.id)) && Object.values(l.radgivere).some((r) => r.cv === url))
    || !!l.arendalsuka?.tider.some((t) => t.lenke === url);
}
