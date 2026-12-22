// Forklarer status og datoer for kliniske studier (ClinicalTrials.gov) på vanlig norsk.
export const STATUS: Record<string, string> = {
  RECRUITING: 'Rekrutterer pasienter',
  ACTIVE_NOT_RECRUITING: 'Pågår, tar ikke inn flere pasienter',
  NOT_YET_RECRUITING: 'Ikke startet ennå',
  ENROLLING_BY_INVITATION: 'Rekrutterer etter invitasjon',
};

const MND = ['jan.', 'feb.', 'mars', 'apr.', 'mai', 'juni', 'juli', 'aug.', 'sep.', 'okt.', 'nov.', 'des.'];
const mnd = (d: string) => `${MND[Number(d.slice(5, 7)) - 1] || ''} ${d.slice(0, 4)}`.trim();

/**
 * Dato for primært endepunkt. «ferdig» er tidspunktet datainnsamlingen for hovedresultatet er eller ventes avsluttet, ikke
 * når resultatet foreligger. En planlagt dato som er passert, sier ikke at studien er ferdig eller at resultat er kjent.
 */
export type Studiestatus = 'resultat' | 'avsluttet' | 'planlagt' | 'passert' | 'ukjent';
export function studiedato(x: { ferdig?: string; ferdigType?: 'faktisk' | 'planlagt'; resultat?: string }): { status: Studiestatus; tekst: string; dato?: string } {
  if (x.resultat) return { status: 'resultat', dato: x.resultat, tekst: `Resultater registrert ${mnd(x.resultat)}` };
  if (!x.ferdig) return { status: 'ukjent', tekst: 'Ingen dato oppgitt' };
  const passert = x.ferdig.slice(0, 7) < new Date().toISOString().slice(0, 7);
  if (x.ferdigType === 'faktisk') return { status: 'avsluttet', dato: x.ferdig, tekst: `Datainnsamling for primært endepunkt avsluttet ${mnd(x.ferdig)}. Resultat er ikke registrert.` };
  return passert
    ? { status: 'passert', dato: x.ferdig, tekst: `Planlagt ferdigstillelse ${mnd(x.ferdig)} er passert. Resultat er ikke bekreftet.` }
    : { status: 'planlagt', dato: x.ferdig, tekst: `Primært endepunkt planlagt ferdigstilt ${mnd(x.ferdig)}` };
}

/** Studielegemidlets navn som søkenøkkel: første intervensjon, uten dose og administrasjonsform. «ianalumab s.c. q4w» → «ianalumab». */
export function legemiddelNokkel(legemiddel: string[]) {
  const forste = (legemiddel[0] || '').toLowerCase().replace(/\(.*?\)/g, ' ');
  return forste.split(/\s+|,|\/|\+/).find((o) => /^[a-z][a-z0-9-]{4,}$/.test(o) && !/^(dose|arm|cohort|tablet|injection|oral|placebo|matching)$/.test(o)) || '';
}

/**
 * Status for studien og et grovt anslag for EU-godkjenning: søknad til EMA 6–12 måneder etter hovedresultatet, og om lag
 * ett års behandling. Anslaget står i et eget felt og skal alltid vises merket som anslag.
 */
export function veienTilNorge(x: Parameters<typeof studiedato>[0]): { tekst: string; anslag?: string; aar?: number; passert: boolean; status: Studiestatus } {
  const s = studiedato(x);
  const aar = x.ferdig ? Number(x.ferdig.slice(0, 4)) : undefined;
  return { tekst: s.tekst, status: s.status, aar, passert: s.status !== 'planlagt' && s.status !== 'ukjent', anslag: s.status === 'planlagt' ? `Anslag: mulig EU-godkjenning ${aar! + 1}–${aar! + 2}` : undefined };
}

// Grove terapiområder fra sykdomsnavn (engelsk fra ClinicalTrials.gov, norsk fra Nye metoder)
const OMRADER: [string, RegExp][] = [
  ['Kreft', /cancer|carcinom|tumou?r|lymphom|lymfom|leuka?emi|myelom|neoplasm|melanom|sarcom|sarkom|glioblastom|nsclc|kreft|onkolog|hodgkin|metasta/i],
  ['Nevrologi', /(?<!athero)sclerosis|(?<!atero)sklerose|alzheimer|parkinson|migr|epilep|muscular|muskel|neuro|nevro|myasthen|huntington|amyotroph|\bals\b|demens|optikus/i],
  ['Øye', /macula|makula|retin|\beye|ocular|okul|uveit|glaukom|glaucom|øye|syn\b/i],
  ['Immunologi og betennelse', /arthrit|artritt|psoria|lupus|colitis|kolitt|crohn|dermatit|eksem|eczem|asthma|astma|urticari|urtikari|nephropath|nefropati|vaskulitt|vasculit|hidradenit|still'?s/i],
  ['Hjerte, kar og metabolsk', /cardi|kardi|heart|hjerte|hypertens|diabet|obes|fedme|lipid|cholesterol|kolesterol|kidney|renal|nyre|atrial/i],
  ['Infeksjon og vaksiner', /infect|infeksj|hiv|hepatit|influensa|influenza|covid|vaccin|vaksin|\brsv\b|pneumo|bacter|bakter|sepsis/i],
  ['Blod', /hemophil|hemofili|blødersykdom|an(a)?emi|sickle|sigdcelle|thalass|hemoglobinuri|trombocyt|thrombocyt/i],
];
export function terapiomrade(tekst: string) {
  return OMRADER.find(([, rx]) => rx.test(tekst))?.[0] || 'Annet';
}
export const OMRADE_REKKEFOLGE = [...OMRADER.map(([n]) => n), 'Annet'];
