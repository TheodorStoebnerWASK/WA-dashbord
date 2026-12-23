import { NextResponse } from 'next/server';
import { INNLOGGET_SEKUNDER, STI, TILGANGER, cookieFor, lagToken, passord, type Tilgang } from '@/lib/auth';
import { passordAv } from '@/lib/sso';
import { hemmelighet } from '@/lib/hemmelighet';
import { forsok, klientAdresse, likeTekster, nullstill, registrerFeil } from '@/lib/innloggingsvern';

// Det felles passordet logger inn på alle dashbordene (se lib/auth.ts), og man sendes til det man kom fra («til»). Tidligere innlogginger beholdes, så man kan bytte mellom dashbordene.
export async function POST(req: Request) {
  if (!hemmelighet() || !TILGANGER.some((s) => passord(s))) return NextResponse.json({ ok: false, mangler: true }, { status: 503 });
  if (passordAv()) return NextResponse.json({ ok: false }, { status: 403 });
  const ip = klientAdresse(req);
  const { pw: skrevet, til } = (await req.json().catch(() => null)) || {};
  // Skript kan sende passordet i Authorization i stedet, så det slipper å stå i forespørselen. Samme kontroll og sperre gjelder.
  const pw = skrevet ?? Buffer.from(req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1] || '', 'latin1').toString('utf8');
  const r = await forsok(ip, async () => {
    const l = typeof pw === 'string' && pw && pw.length <= 200 ? TILGANGER.filter((x) => passord(x) && likeTekster(pw, passord(x))) : [];
    if (!l.length) { await registrerFeil(ip); await new Promise((ok) => setTimeout(ok, 600)); } // bremser gjetting
    return l;
  });
  if ('vent' in r) return NextResponse.json({ ok: false, sperret: true, vent: r.vent }, { status: 429, headers: { 'Retry-After': String(r.vent) } });
  const treff = r.svar;
  if (!treff.length) return NextResponse.json({ ok: false }, { status: 401 });
  await nullstill(ip);
  // WA Intern er startsiden når man ikke kom fra et bestemt dashbord
  const intern = !passord('intern') || treff.includes('intern');
  const maal: Tilgang = treff.includes(til) ? til : intern ? 'intern' : treff.includes('helse') ? 'helse' : treff[0];
  const res = NextResponse.json({ ok: true, sti: STI[maal] });
  for (const s of treff) {
    res.cookies.set(cookieFor(s), await lagToken(pw, s), {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: INNLOGGET_SEKUNDER,
    });
  }
  return res;
}
