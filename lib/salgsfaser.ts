// Navn og farger på salgsfasene, felles for dashbordene og WA Intern.
import type { PitchFase } from './types';
export const FASE_NAVN: Record<PitchFase, string> = { aktuell: 'Skal kontaktes', kontaktet: 'Kontaktet', mote: 'Møte avtalt', avholdt: 'Møte avholdt', tilbud: 'Tilbud sendt', vunnet: 'Vunnet (eldre registrering)', vent: 'På vent', 'ikke-na': 'Avslag' };
export const FASE_FARGE: Record<PitchFase, string> = { aktuell: '#8A877F', kontaktet: '#2F86B8', mote: '#C77D1A', avholdt: '#B0601A', tilbud: '#7A4FB0', vunnet: '#2E9E6E', vent: '#9A8F5C', 'ikke-na': '#B4B0A6' };
