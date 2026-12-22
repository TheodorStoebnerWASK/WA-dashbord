import { NextResponse } from 'next/server';
import { TILGANGER } from '@/lib/auth';
import { COOKIE_SSO, signer, ssoOppsett, svaradresse, tilfeldig, utfordring } from '@/lib/sso';

// Sender brukeren til Microsoft. Verdiene som skal kontrolleres når brukeren kommer tilbake, ligger signert i en kapsel i ti minutter.
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const o = ssoOppsett(), adresse = svaradresse(req);
  if (!o) return NextResponse.redirect(new URL('/login?feil=oppsett', adresse));
  const t = new URL(req.url).searchParams.get('til') || '';
  const til = (TILGANGER as string[]).includes(t) ? t : '';
  const state = tilfeldig(), nonce = tilfeldig(), bevis = tilfeldig();
  const u = new URL(o.autoriser);
  u.search = new URLSearchParams({ client_id: o.klient, response_type: 'code', response_mode: 'query', redirect_uri: adresse, scope: 'openid profile', state, nonce, code_challenge: await utfordring(bevis), code_challenge_method: 'S256', domain_hint: o.domene }).toString();
  const res = NextResponse.redirect(u);
  res.headers.set('Cache-Control', 'no-store');
  res.cookies.set(COOKIE_SSO, await signer('start', { state, nonce, bevis, til }, 600), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/sso', maxAge: 600 });
  return res;
}
