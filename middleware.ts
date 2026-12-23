import { NextResponse, type NextRequest } from 'next/server';
import { tilgangFor, tilganger } from './lib/auth';

export async function middleware(req: NextRequest) {
  // Skriving godtas bare fra våre egne sider. Kommer i tillegg til SameSite på kapslene.
  const fra = req.headers.get('origin');
  if (fra && !['GET', 'HEAD'].includes(req.method) && fra.replace(/^https?:\/\//, '') !== (req.headers.get('x-forwarded-host') || req.headers.get('host'))) return new NextResponse('Ikke tillatt', { status: 403 });
  const har = await tilganger((n) => req.cookies.get(n)?.value);
  const trenger = tilgangFor(req.nextUrl.pathname);
  if (trenger ? har.includes(trenger) : har.length > 0) return NextResponse.next();
  if (req.nextUrl.pathname.startsWith('/api/')) return new NextResponse('Ikke innlogget', { status: 401 });
  const url = req.nextUrl.clone();
  url.search = '';
  url.pathname = '/login';
  if (trenger && trenger !== 'intern') url.searchParams.set('til', trenger);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ['/((?!login|api/login|api/sso/|api/cron/|_next/static|_next/image|favicon|wa-mark|wa-logo|fonts|team/|hod/|ledelse/|omrade/|logo/|parti/|kart/).*)'],
};
