// WA Kritisk infrastruktur bruker PA-radaren (lib/radar) direkte: samme saker, analyser og vurderinger.
// Her avgrenses radaren til forsvar, energi og samferdsel. Ingen egen analysemodell.
import cfg from '@/config/kritisk/selskaper.json';
import taks from '@/config/kritisk/taksonomi.json';
import { lagOrdtreff } from '@/lib/nyheter/ordtreff';

type CfgSelskap = { id: string; orgnr?: string; kategori: string };
const SELSKAPER = (cfg as unknown as { selskaper: CfgSelskap[] }).selskaper;

/** Hovedsektorene i PA-radaren som vises i WA Kritisk infrastruktur */
export const KRITISKE_SEKTORER = ['forsvar', 'energi', 'transport'];
/** Organisasjonsnumrene til forsvarsselskapene i registeret */
const FORSVAR_ORGNR = new Set(SELSKAPER.filter((s) => s.kategori === 'forsvar-og-sikkerhet' && s.orgnr).map((s) => s.orgnr!));

type SakLik = { tittel: string; hva: string; sektorer: string[]; selskaper: { orgnr: string; status: string }[] };
/** En sak hører til når forsvar er hovedsektoren eller står i tittelen, eller når et forsvarsselskap i registeret er bekreftet
 *  eller sannsynlig berørt og saken ikke bare gjelder andre sektorer. Forsvar som bisektor alene (deltid, utlendingsrett) er ikke nok. */
const erForsvar = (s: SakLik) => s.sektorer[0] === 'forsvar' || /(?<!\p{L})forsvar(?!lig)/iu.test(s.tittel)
  || ((!s.sektorer.length || s.sektorer.includes('forsvar')) && s.selskaper.some((x) => x.status !== 'uavklart' && FORSVAR_ORGNR.has(x.orgnr)));

const temaord = (kategori: string) => lagOrdtreff((taks as { temaer: { kategori: string; ord: string[] }[] }).temaer.filter((t) => t.kategori === kategori).flatMap((t) => t.ord));
const ENERGI = temaord('energi'), SAMFERDSEL = temaord('transport');
/** Radarens sektormerking er bred (skatt, utlendingsrett og oljeleting får også energi eller samferdsel). Saken må derfor i
 *  tillegg nevne et av temaene i dette dashbordet. */
const nevner = (treff: ReturnType<typeof lagOrdtreff>, s: SakLik) => treff(`${s.tittel}. ${s.hva}`.toLowerCase()).size > 0;

export type Omrade = 'forsvar' | 'energi' | 'samferdsel';
/** Området saken vises under i WA Kritisk infrastruktur, eller undefined når den ikke hører til */
export const omradeFor = (s: SakLik): Omrade | undefined => (erForsvar(s) ? 'forsvar'
  : s.sektorer[0] === 'energi' && nevner(ENERGI, s) ? 'energi' : s.sektorer[0] === 'transport' && nevner(SAMFERDSEL, s) ? 'samferdsel' : undefined);
export const erKritisk = (s: SakLik) => !!omradeFor(s);

/** Organisasjonsnummer → nøkkelen selskapsprofilen i WA Kritisk infrastruktur bruker (#kunder/profil/<nøkkel>) */
export const NOKLER: Record<string, string> = Object.fromEntries(SELSKAPER.filter((s) => s.orgnr).map((s) => [s.orgnr!, s.id]));
