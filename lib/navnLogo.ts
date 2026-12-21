// Logoer for selskaper som er lagt inn av teamet (egne selskaper eller hentet fra Brønnøysund) og mangler logo
// eller har feil logo fra nettstedet. Treffer på navn, så de virker uansett nøkkel. Filene ligger i public/logo/navn.
const NAVNLOGO: [RegExp, string][] = [
  [/revolution medicines/i, '/logo/navn/revolution-medicines.png'],
  [/^vilje\b/i, '/logo/navn/vilje.png'],
  [/kiropraktorforening|^nkf$/i, '/logo/navn/nkf.png'],
];
export const navnLogo = (navn?: string) => (navn ? NAVNLOGO.find(([rx]) => rx.test(navn.trim()))?.[1] : undefined);
