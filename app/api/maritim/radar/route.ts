// WA Maritim › Kunder og salg: samme radar, saksmodell og KI-analyser som WA Public Affairs, avgrenset til maritimt
// relevante saker (lib/maritim/radar.ts). Beskyttet av middleware (passordet til WA Maritim).
export { GET, POST } from '@/app/api/pa/radar/route';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;
