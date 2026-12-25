import { MARITIME_SIGNALER } from '@/lib/maritim/signalfase';

// Tidlige signaler fra direktorater, EU, IMO og fagmedier, hentet av GitHub Actions. Beskyttet av middleware.
export const dynamic = 'force-static';

export function GET() {
  return Response.json(MARITIME_SIGNALER, { headers: { 'Cache-Control': 'private, max-age=300, stale-while-revalidate=86400' } });
}
