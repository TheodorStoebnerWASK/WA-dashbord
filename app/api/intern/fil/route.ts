// Tar imot dokumenter i deler og lagrer dem privat. Tilgangen til /api/intern kontrolleres i middleware.
import { DELSTORRELSE, endelse, filadresse, FILTYPER, ID, MAKS_FIL } from '@/lib/intern/fil';
import { lesInfo, skrivDel } from '@/lib/intern/fillager';
import { kunderAktivert } from '@/lib/kundeLager';
import { sperr, tilgangsprofil } from '@/lib/tilgangServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const svar = (d: unknown, status = 200) => Response.json(d, { status, headers: { 'Cache-Control': 'private, no-store' } });

export async function POST(req: Request) {
  const nei = await sperr('intern'); if (nei) return nei;
  if (!kunderAktivert()) return svar({ feil: 'Lagring er ikke aktivert' }, 503);
  const q = new URL(req.url).searchParams, id = q.get('id') || '', navn = (q.get('navn') || '').slice(0, 200), del = Number(q.get('del')), str = Number(q.get('str'));
  const deler = Math.ceil(str / DELSTORRELSE);
  if (!ID.test(id) || !FILTYPER[endelse(navn)]) return svar({ feil: 'Filtypen kan ikke lastes opp. Bruk PDF, PowerPoint, Word, Excel eller bilde.' }, 400);
  if (!Number.isInteger(str) || str < 1 || str > MAKS_FIL) return svar({ feil: 'Filen kan være på inntil 100 MB.' }, 400);
  if (!Number.isInteger(del) || del < 0 || del >= deler) return svar({ feil: 'Ugyldig filinnhold' }, 400);
  const ventet = del === deler - 1 ? str - del * DELSTORRELSE : DELSTORRELSE;
  if (Number(req.headers.get('content-length') || 0) > DELSTORRELSE) return svar({ feil: 'Ugyldig filinnhold' }, 413);
  try {
    if (await lesInfo(id)) return svar({ feil: 'Filen er allerede lastet opp' }, 409); // en lagret fil kan ikke byttes ut
    const data = Buffer.from(await req.arrayBuffer());
    if (data.length !== ventet) return svar({ feil: 'Filen ble ikke lastet opp riktig. Prøv igjen.' }, 400);
    await skrivDel(id, String(del), data);
    if (del < deler - 1) return svar({ ok: true });
    const storrelser = Array.from({ length: deler }, (_, i) => (i === deler - 1 ? ventet : DELSTORRELSE));
    await skrivDel(id, 'info.json', Buffer.from(JSON.stringify({ navn, storrelser, av: (await tilgangsprofil()).bruker?.navn, dato: new Date().toISOString() })));
    return svar({ url: filadresse(id, navn) });
  } catch (e) {
    console.error('Opplasting:', e);
    return svar({ feil: 'Kunne ikke lagre filen akkurat nå. Prøv igjen om litt.' }, 500);
  }
}
