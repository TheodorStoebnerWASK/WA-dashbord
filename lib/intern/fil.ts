// Opplastede dokumenter på plattformen: adresser, filtyper og grenser. Delt mellom nettleseren og serveren.
export const FILTYPER: Record<string, string> = {
  pdf: 'application/pdf', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', ppt: 'application/vnd.ms-powerpoint',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', doc: 'application/msword',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', xls: 'application/vnd.ms-excel',
};
export const AKSEPT = Object.keys(FILTYPER).map((x) => `.${x}`).join(',');
/** Vercel tar imot inntil 4,5 MB per forespørsel, så filen sendes i deler. */
export const DELSTORRELSE = 4 * 1024 * 1024, MAKS_FIL = 100 * 1024 * 1024;
export const endelse = (navn: string) => /\.([a-z]+)$/i.exec(navn)?.[1].toLowerCase() || '';
export const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FIL = /^\/api\/intern\/fil\/[0-9a-f-]{36}\/[A-Za-z0-9._-]{1,120}$/;
export const erFil = (url?: string) => !!url && FIL.test(url);
export const filId = (url: string) => (erFil(url) ? url.split('/')[4] : undefined);
export const filnavn = (url: string) => url.split('/').pop()!.replace(/_/g, ' ');
/** Filnavnet slik det står i adressen. */
export function tryggNavn(navn: string) {
  const t = endelse(navn), uten = navn.slice(0, navn.length - t.length - 1).replace(/æ/g, 'ae').replace(/Æ/g, 'Ae').replace(/ø/g, 'o').replace(/Ø/g, 'O').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return `${uten.replace(/[^A-Za-z0-9.-]+/g, '_').replace(/^[_.]+|[_.]+$/g, '').slice(0, 100) || 'dokument'}.${t}`;
}
export const filadresse = (id: string, navn: string) => `/api/intern/fil/${id}/${tryggNavn(navn)}`;
