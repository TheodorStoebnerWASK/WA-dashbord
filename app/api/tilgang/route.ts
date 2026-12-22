import { tilgangsprofil } from '@/lib/tilgangServer';

// Hvem som er logget inn, og fagområdene vedkommende har tilgang til. Brukes av hovedmenyen.
export const dynamic = 'force-dynamic';

export async function GET() {
  const { bruker, rolle, omrader } = await tilgangsprofil();
  return Response.json({ bruker, rolle, omrader }, { headers: { 'Cache-Control': 'private, no-store' } });
}
