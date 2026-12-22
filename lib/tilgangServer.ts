// Tilgang på serveren, felles for API-ene på plattformen.
import { cookies } from 'next/headers';
import { tilganger } from './auth';
import { INTERN_SEKTORER, type InternSektor } from './intern/typer';

/** Fagområdene den innloggede har tilgang til. */
export async function omraderMedTilgang(): Promise<InternSektor[]> {
  const c = await cookies();
  const har = await tilganger((n) => c.get(n)?.value);
  return INTERN_SEKTORER.map((s) => s.id).filter((s) => har.includes(s));
}
