// Navn og farger på salgsfasene, felles for dashbordene og WA Intern.
import type { PitchFase } from './types';
export const FASE_NAVN: Record<PitchFase, string> = { aktuell: 'Skal kontaktes', kontaktet: 'Kontaktet', mote: 'Møte avtalt', avholdt: 'Møte avholdt', tilbud: 'Tilbud sendt', vunnet: 'Vunnet (eldre registrering)', vent: 'På vent', 'ikke-na': 'Avslag' };
export const FASE_FARGE: Record<PitchFase, string> = { aktuell: '#6F6B62', kontaktet: '#22709E', mote: '#9A5C0E', avholdt: '#B0601A', tilbud: '#7A4FB0', vunnet: '#1F7A52', vent: '#756B3C', 'ikke-na': '#77736A' };
