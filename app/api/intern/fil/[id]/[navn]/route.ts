// Åpner et opplastet dokument for den som er innlogget og har tilgang til stedet det er lagt inn.
import { endelse, filadresse, FILTYPER, ID } from '@/lib/intern/fil';
import { kanApne, lesFil, lesInfo } from '@/lib/intern/fillager';
import { samletFor } from '@/lib/intern/data';
import { lesIntern } from '@/lib/intern/lager';
import { kanSeProsjekt } from '@/lib/tilgang/modell';
import { tilgangsprofil } from '@/lib/tilgangServer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(_: Request, { params }: { params: Promise<{ id: string; navn: string }> }) {
  const { id, navn } = await params, mangler = new Response('Fant ikke dokumentet', { status: 404 });
  if (!ID.test(id)) return mangler;
  const p = await tilgangsprofil();
  const lager = await lesIntern(), url = `/api/intern/fil/${id}/${navn}`;
  const kunder = Object.values(lager.tjenester).some((t) => t.lenker?.some((x) => x.url === url && x.kunde)) ? new Set((await samletFor(p)).virksomheter.map((v) => v.id)) : undefined;
  if (!kanApne(lager, url, p.omrader, (x) => kanSeProsjekt(p, x), (k) => !!kunder?.has(k))) return mangler;
  const info = await lesInfo(id);
  if (!info || !filadresse(id, info.navn).endsWith(`/${navn}`)) return mangler;
  const type = endelse(info.navn), vis = ['pdf', 'png', 'jpg', 'jpeg'].includes(type);
  return new Response(lesFil(id, info), { headers: {
    'Content-Type': FILTYPER[type] || 'application/octet-stream', 'Content-Length': String(info.storrelser.reduce((a, x) => a + x, 0)),
    'Content-Disposition': `${vis ? 'inline' : 'attachment'}; filename="${navn}"; filename*=UTF-8''${encodeURIComponent(info.navn).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`,
    'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, no-store',
  } });
}
