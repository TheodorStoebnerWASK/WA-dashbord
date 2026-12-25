// WA Kritisk infrastruktur › Salgsmuligheter: samme radar, saksmodell og analyser som WA Public Affairs, avgrenset til
// forsvar, energi og samferdsel (lib/kritisk/radar.ts). Beskyttet av middleware (tilgangen til WA Kritisk infrastruktur).
export { GET, POST } from '@/app/api/pa/radar/route';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
