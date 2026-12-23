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
        { key: 'Content-Security-Policy', value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
      ],
    }];
  },
  outputFileTracingIncludes: { '/api/intern/nyheter': ['./generert/nyheter/*.json'], '/api/sok': ['./generert/nyheter/*.json'], '/api/pa/radar': ['./data/pa/radar/**/*', './data/pa/marked.json', './data/ki/**/*'], '/api/maritim/radar': ['./data/pa/radar/**/*', './data/pa/marked.json', './data/ki/**/*'], '/api/pa/marked': ['./data/pa/marked.json', './data/pa/radar/**/*'], '/api/data': ['./data/dashboard.json'], '/api/innspill': ['./data/innspill.json'], '/api/debatter': ['./data/debatter.json'] },
};
export default nextConfig;
