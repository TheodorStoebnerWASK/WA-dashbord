// WA Maritim bruker PA-radaren (lib/radar) direkte: samme saker, analyser, KI-agent og vurderinger.
// Her avgrenses radaren til det som er maritimt relevant. Ingen egen analysemodell.
import cfg from '@/config/maritim/selskaper.json';

/** Hovedsektorene i PA-radaren som hører til WA Maritim */
export const MARITIME_SEKTORER = ['maritim', 'sjomat'];

/** Organisasjonsnumrene i WA Maritims selskapsregister */
export const MARITIME_ORGNR = new Set(((cfg as unknown as { selskaper: { orgnr?: string }[] }).selskaper).map((s) => s.orgnr).filter((x): x is string => !!x));

type SakLik = { sektorer: string[]; selskaper: { orgnr: string; status: string }[] };
/** En sak er maritim når den er klassifisert i en maritim sektor, eller når et selskap i WA Maritims register er
 *  bekreftet eller sannsynlig berørt (ikke bare bransjetreff). */
export const erMaritim = (s: SakLik) => s.sektorer.some((x) => MARITIME_SEKTORER.includes(x)) || s.selskaper.some((x) => x.status !== 'uavklart' && MARITIME_ORGNR.has(x.orgnr));

/** Organisasjonsnummer → nøkkelen selskapsprofilen i WA Maritim bruker (#kunder/profil/<nøkkel>) */
export const NOKLER: Record<string, string> = Object.fromEntries(((cfg as unknown as { selskaper: { id: string; orgnr?: string }[] }).selskaper).filter((s) => s.orgnr).map((s) => [s.orgnr!, s.id]));
