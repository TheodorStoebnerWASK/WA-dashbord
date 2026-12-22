import { NextResponse } from 'next/server';
import { STI, TILGANGER, cookieFor, lagToken, passord, type Tilgang } from '@/lib/auth';
import { passordAv } from '@/lib/sso';
import { klientAdresse, likeTekster, nullstill, registrerFeil, sperretI } from '@/lib/innloggingsvern';

// Passordet avgjør hvilke dashbord man logges inn på. Har flere dashbord samme passord, logges man inn på alle,
// og sendes til det man kom fra («til»). Tidligere innlogginger beholdes, så man kan bytte mellom dashbordene.
export async function POST(req: Request) {
  if (!TILGANGER.some((s) => passord(s))) return NextResponse.json({ ok: false, mangler: true }, { status: 503 });
  if (passordAv()) return NextResponse.json({ ok: false }, { status: 403 });
  const ip = klientAdresse(req);
  const vent = await sperretI(ip);
  if (vent) return NextResponse.json({ ok: false, sperret: true, vent }, { status: 429, headers: { 'Retry-After': String(vent) } });
  const { pw, til } = await req.json().catch(() => ({ pw: '', til: '' }));
  const treff = typeof pw === 'string' && pw ? TILGANGER.filter((x) => passord(x) && likeTekster(pw, passord(x))) : [];
  if (!treff.length) {
    await registrerFeil(ip);
    await new Promise((r) => setTimeout(r, 600)); // bremser gjetting
    return NextResponse.json({ ok: false }, { status: 401 });
  }
  await nullstill(ip);
  // WA Intern er startsiden når man ikke kom fra et bestemt dashbord
  const intern = !passord('intern') || treff.includes('intern');
  const maal: Tilgang = treff.includes(til) ? til : intern ? 'intern' : treff.includes('helse') ? 'helse' : treff[0];
  const res = NextResponse.json({ ok: true, sti: STI[maal] });
  for (const s of treff) {
    res.cookies.set(cookieFor(s), await lagToken(pw, s), {
      httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30,
    });
  }
  return res;
}
