// Siden kan bare hente data fra og sende data til seg selv. Bilder i nyhetene kommer fra nettavisene, derfor https for bilder.
const CSP = ["default-src 'self'", `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:", "font-src 'self' data:", "connect-src 'self'", "worker-src 'self' blob:", "frame-src 'none'", "frame-ancestors 'none'", "base-uri 'self'", "form-action 'self'", "object-src 'none'"].join('; ');
/** @type {import('next').NextConfig} */
const nextConfig = {
  images: { unoptimized: true },
  poweredByHeader: false,
  // Bare for lokale testbygg der «tsc --noEmit» kjøres ved siden av. Vercel kontrollerer typene som før.
  typescript: { ignoreBuildErrors: process.env.TYPER_KONTROLLERT === '1' },
  // Sikkerhetshoder: siden kan ikke bygges inn i andre nettsider, nettleseren gjetter ikke filtyper,
  // og adressen sendes ikke videre til eksterne nettsider.
  async headers() {
    return [{
      source: '/:path*',
      headers: [
        { key: 'X-Frame-Options', value: 'DENY' },
        { key: 'Content-Security-Policy', value: CSP },
        { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
      ],
    }];
  },
  outputFileTracingIncludes: { '/api/intern/nyheter': ['./generert/nyheter/*.json'], '/api/sok': ['./generert/nyheter/*.json'], '/api/pa/radar': ['./data/pa/radar/**/*', './data/pa/marked.json', './data/ki/**/*'], '/api/maritim/radar': ['./data/pa/radar/**/*', './data/pa/marked.json', './data/ki/**/*'], '/api/pa/marked': ['./data/pa/marked.json', './data/pa/radar/**/*'], '/api/data': ['./data/dashboard.json'], '/api/innspill': ['./data/innspill.json'], '/api/debatter': ['./data/debatter.json'] },
};
export default nextConfig;
