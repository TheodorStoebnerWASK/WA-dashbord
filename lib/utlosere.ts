// Faste utløsere: Vercel Cron starter GitHub-jobbene til fast tid, fordi GitHubs egen planlegging
// starter dem mange timer for sent eller hopper over dem. Tidene er UTC, som i arbeidsflytene.
// Tidene er valgt slik at alt går innenfor de 2000 kjøreminuttene et privat repo har på GitHub Free, med anslagsvis 1700 i måneden.
// Midt på dagen hentes ikke WA Public Affairs, som tar lengst tid og har egne jobber for nyheter og radar. Radar går bare på hverdager.
// Tidene må stemme med vercel.json (én oppføring per tid, sti /api/cron/<jobb>/<ttmm>).
export const JOBBER = {
  data: { fil: 'oppdater-data.yml', tider: ['05:17'] },
  fagdata: { fil: 'oppdater-data.yml', tider: ['10:30'], valg: { sektor: 'fag' } },
  nyheter: { fil: 'pa-nyheter.yml', tider: Array.from({ length: 9 }, (_, i) => `${String(i * 2 + 5).padStart(2, '0')}:23`) },
  radar: { fil: 'radar.yml', tider: ['13:07', '20:07'] },
  selskaper: { fil: 'pa-selskaper.yml', tider: ['04:23'], ukedag: 1 },
} as const;

export type Jobb = keyof typeof JOBBER;
export const REPO = 'TheodorStoebnerWASK/WA-dashbord';
