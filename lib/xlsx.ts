// Leser cellene i en Excel-fil (.xlsx) uten formler og formatering. Tekst beholdes ordrett, datoer er Excel-tall.
export type Ark = Record<string, string | number>;
const avkod = (s: string) => s.replace(/&#x([\da-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16))).replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(+x)).replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const rik = (x: string) => avkod([...x.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]).join(''));
function lesArk(xml: string, delte: string[]): Ark {
  const ut: Ark = {};
  for (const m of xml.matchAll(/<c r="([A-Z]+\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const type = /\bt="(\w+)"/.exec(m[2])?.[1], v = /<v>([\s\S]*?)<\/v>/.exec(m[3] || '')?.[1];
    const x = type === 's' ? delte[Number(v)] : type === 'inlineStr' ? rik(m[3] || '') : type === 'str' ? avkod(v || '') : type === 'e' ? '' : v != null ? Number(v) : '';
    if (typeof x === 'string' ? x.trim() : Number.isFinite(x)) ut[m[1]] = typeof x === 'string' ? x.trim() : x;
  }
  return ut;
}
export interface Zip { file(n: string): { async(t: 'string'): Promise<string> } | null }
/** Arkene i den rekkefølgen de står i filen. Navnet er med små bokstaver. */
export async function lesArkene(zip: Zip): Promise<{ navn: string; celler: () => Promise<Ark> }[]> {
  const les = async (n: string) => (await zip.file(n)?.async('string')) || '';
  const delte = [...(await les('xl/sharedStrings.xml')).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => rik(m[1].replace(/<rPh[\s\S]*?<\/rPh>/g, '')));
  const rels = Object.fromEntries([...(await les('xl/_rels/workbook.xml.rels')).matchAll(/<Relationship\b[^>]*>/g)].map((m) => [/\bId="([^"]+)"/.exec(m[0])?.[1], /\bTarget="([^"]+)"/.exec(m[0])?.[1]]));
  const arkene = [...(await les('xl/workbook.xml')).matchAll(/<sheet\b[^>]*>/g)].map((m) => ({ navn: avkod(/\bname="([^"]*)"/.exec(m[0])?.[1] || '').toLowerCase(), sti: rels[/\br:id="([^"]+)"/.exec(m[0])?.[1] || ''] }));
  return arkene.map((x) => ({ navn: x.navn, celler: async () => (x.sti ? lesArk(await les(x.sti.startsWith('/') ? x.sti.slice(1) : `xl/${x.sti}`), delte) : {}) }));
}
