// WA Kritisk infrastruktur bruker PA-radaren (lib/radar) direkte: samme saker, analyser og vurderinger.
// Her avgrenses radaren til forsvar og sikkerhet. Ingen egen analysemodell.
import cfg from '@/config/kritisk/selskaper.json';

type CfgSelskap = { id: string; orgnr?: string; kategori: string };
const SELSKAPER = (cfg as unknown as { selskaper: CfgSelskap[] }).selskaper;

/** Hovedsektorene i PA-radaren som vises i WA Kritisk infrastruktur */
export const FORSVARSSEKTORER = ['forsvar'];
/** Organisasjonsnumrene til forsvarsselskapene i registeret */
const FORSVAR_ORGNR = new Set(SELSKAPER.filter((s) => s.kategori === 'forsvar-og-sikkerhet' && s.orgnr).map((s) => s.orgnr!));

type SakLik = { tittel: string; sektorer: string[]; selskaper: { orgnr: string; status: string }[] };
/** En sak hører til når forsvar er hovedsektoren eller står i tittelen, eller når et forsvarsselskap i registeret er bekreftet
 *  eller sannsynlig berørt og saken ikke bare gjelder andre sektorer. Forsvar som bisektor alene (deltid, utlendingsrett) er ikke nok. */
export const erForsvar = (s: SakLik) => FORSVARSSEKTORER.includes(s.sektorer[0]) || /(?<!\p{L})forsvar(?!lig)/iu.test(s.tittel)
  || ((!s.sektorer.length || s.sektorer.some((x) => FORSVARSSEKTORER.includes(x))) && s.selskaper.some((x) => x.status !== 'uavklart' && FORSVAR_ORGNR.has(x.orgnr)));

/** Organisasjonsnummer → nøkkelen selskapsprofilen i WA Kritisk infrastruktur bruker (#kunder/profil/<nøkkel>) */
export const NOKLER: Record<string, string> = Object.fromEntries(SELSKAPER.filter((s) => s.orgnr).map((s) => [s.orgnr!, s.id]));
