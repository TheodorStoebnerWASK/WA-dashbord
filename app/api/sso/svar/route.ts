import { NextResponse, type NextRequest } from 'next/server';
import { STI, type Tilgang } from '@/lib/auth';
import { COOKIE_OKT, COOKIE_SSO, kontrollerToken, les, OKT_SEKUNDER, omraderFor, personFor, signer, ssoOppsett, svaradresse } from '@/lib/sso';

// Microsoft sender brukeren hit med en engangskode. Koden byttes i et ID-token, og kontoen kobles til rådgiveren.
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const adresse = svaradresse(req), q = req.nextUrl.searchParams;
  const ferdig = (sti: string) => { const r = NextResponse.redirect(new URL(sti, adresse)); r.headers.set('Cache-Control', 'no-store'); r.cookies.set(COOKIE_SSO, '', { path: '/api/sso', maxAge: 0 }); return r; };
  const o = ssoOppsett();
  if (!o) return ferdig('/login?feil=oppsett');
  const s = await les<{ state: string; nonce: string; bevis: string; til: string }>('start', req.cookies.get(COOKIE_SSO)?.value);
  if (q.get('error')) { console.error('SSO: Microsoft svarte', q.get('error')?.slice(0, 80)); return ferdig('/login?feil=avbrutt'); }
  const kode = q.get('code');
  if (!s || !kode || q.get('state') !== s.state) return ferdig('/login?feil=utlopt');
  let token = '';
  try {
    const r = await fetch(o.token, { method: 'POST', signal: AbortSignal.timeout(10000), body: new URLSearchParams({ client_id: o.klient, client_secret: o.hemmelighet, grant_type: 'authorization_code', code: kode, redirect_uri: adresse, code_verifier: s.bevis }) });
    const d = await r.json();
    if (!r.ok) console.error('SSO: kunne ikke hente token:', r.status, String(d.error).slice(0, 80), (d.error_codes || []).join());
    token = r.ok ? d.id_token || '' : '';
  } catch (e) { console.error('SSO: Microsoft svarte ikke:', (e as Error).name); }
  if (!token) return ferdig('/login?feil=microsoft');
  const epost = kontrollerToken(token, o, s.nonce);
  if (!epost) return ferdig('/login?feil=microsoft');
  const id = personFor(epost), lokal = epost.split('@')[0].toLowerCase();
  const omrader = id ? omraderFor(id, lokal) : [];
  if (!id || !omrader.length) return ferdig('/login?feil=tilgang');
  const til = s.til === 'intern' || (omrader as string[]).includes(s.til) ? STI[s.til as Tilgang] : STI.intern;
  const res = ferdig(til);
  res.cookies.set(COOKIE_OKT, await signer('okt', { id, lokal }, OKT_SEKUNDER), { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: OKT_SEKUNDER });
  return res;
}
