// Sikkerhetskopiene av kundedataene: GET viser oversikten (antall, ikke innhold), POST tar en ny kopi nå og krever
// administrator med Microsoft-innlogging. Innholdet i en kopi kan ikke hentes ut herfra eller fra noen annen rute.
import { NextResponse } from 'next/server';
import { kunderAktivert, lesKunder } from '@/lib/kundeLager';
import { kanAdministrere } from '@/lib/tilgang/modell';
import { sperr, tilgangsprofil } from '@/lib/tilgangServer';
import { kopier, taKopi, tell } from '@/lib/sikkerhetskopi';

export const dynamic = 'force-dynamic';

export async function GET() {
  const nei = await sperr('helse'); if (nei) return nei;
  if (!kunderAktivert()) return NextResponse.json({ aktivert: false, kopier: [] });
  try {
    const [alle, na] = await Promise.all([kopier(), lesKunder('helse')]);
    return NextResponse.json({ aktivert: true, na: tell(na), kopier: alle.slice(0, 30), antall: alle.length });
  } catch (e) { return NextResponse.json({ aktivert: true, feil: (e as Error).message.slice(0, 200), kopier: [] }, { status: 500 }); }
}

export async function POST() {
  const nei = await sperr('helse'); if (nei) return nei;
  if (!kanAdministrere(await tilgangsprofil())) return NextResponse.json({ feil: 'Dette kan bare en administrator gjøre, innlogget med Microsoft' }, { status: 403 });
  if (!kunderAktivert()) return NextResponse.json({ feil: 'Lagring er ikke aktivert' }, { status: 503 });
  try { return NextResponse.json({ ok: true, kopi: await taKopi('manuell') }); }
  catch (e) { return NextResponse.json({ feil: (e as Error).message.slice(0, 200) }, { status: 500 }); }
}
