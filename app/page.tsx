import { cookies } from 'next/headers';
import { STI, tilganger } from '@/lib/auth';
import { Inngang } from '@/components/plattform/Inngang';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Wergeland Apenes' };

export default async function Side() {
  const c = await cookies();
  const har = await tilganger((n) => c.get(n)?.value);
  return <Inngang start={STI[har[0] || 'intern']} />;
}
