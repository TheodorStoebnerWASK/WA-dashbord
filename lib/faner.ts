// Fanene i fagområdene. Menyen, søket og adressene bruker den samme listen.
import type { SektorId } from './sektor';

// Seks hovedfaner med få undervalg. Nært beslektede visninger deler et undervalg og byttes med knapper øverst.
// Adressen er #hovedfane/visning.
// Oversikt for de andre dashbordene: sammendrag, kalender og temaer
const OVERSIKT_UNDER = [
  { id: 'sammendrag', navn: 'Oversikt', skjult: true }, { id: 'kalender', navn: 'Kalender' },
  { id: 'temaer', navn: 'Politikkområder', deler: [{ id: 'temaer', navn: 'Politikkområder' }, { id: 'endringer', navn: 'Store endringer' }] },
] as const;
// Politikk slik den var før forenklingen. Ingen dashbord har disse fanene lenger; listen gir bare navnene på de gamle visningene.
const POLITIKK_FELLES = [
  { id: 'polsammendrag', navn: 'Oversikt' },
  { id: 'kalender', navn: 'Kalender' },
  { id: 'temaer', navn: 'Temaer og store endringer', deler: [{ id: 'temaer', navn: 'Temaer' }, { id: 'endringer', navn: 'Store endringer' }] },
  { id: 'sporsmal', navn: 'Spørsmål' },
  { id: 'saker', navn: 'Saker og høringer', deler: [{ id: 'saker', navn: 'Saker og høringer' }, { id: 'innspill', navn: 'Høringsinnspill' }] },
  { id: 'debatter', navn: 'Debatter' },
  { id: 'komite', navn: 'Komiteen og regjeringen', deler: [{ id: 'komite', navn: 'Komiteen' }, { id: 'regjeringen', navn: 'Regjeringen' }] },
  { id: 'etater', navn: 'Etater' },
  { id: 'spstat', navn: 'Statistikk', deler: [{ id: 'spstat', navn: 'Spørsmål' }, { id: 'sakstat', navn: 'Saker og høringer' }, { id: 'debstat', navn: 'Debatter' }, { id: 'voteringer', navn: 'Voteringer' }] },
] as const;
// WA Helse: fem hovedfaner med få underfaner. Nært beslektede visninger deler en underfane og byttes med knapper øverst.
// «skjult» er sider uten egen fane (selskapsprofilen og Min oversikt). En del med «i» hører til delen den peker på,
// og vises som et ekstra valg inne i den (for eksempel Bestillerforum inne i Nye metoder).
const FANER = [
  { id: 'oversikt', navn: 'Oversikt', under: [{ id: 'sammendrag', navn: 'Sammendrag' }] },
  { id: 'kunder', navn: 'Salgsmuligheter og kunder', under: [
    { id: 'salg', navn: 'Salgsmuligheter', deler: [{ id: 'salg', navn: 'Salgsmuligheter' }, { id: 'regulatorisk', navn: 'Regulatoriske saker' }, { id: 'lister', navn: 'Egne søkelister' }] },
    { id: 'pitch', navn: 'Salgsoppfølging' },
    { id: 'kontakter', navn: 'Pitchliste' },
    { id: 'moter', navn: 'Møteoversikt' },
    { id: 'profil', navn: 'Selskapsprofil', skjult: true, fane: 'kontakter' },
    { id: 'mitt', navn: 'Min oversikt', skjult: true },
  ] },
  { id: 'marked', navn: 'Marked og legemidler', under: [
    { id: 'markedsoversikt', navn: 'Markedsoversikt', deler: [{ id: 'markedsoversikt', navn: 'Oversikt' }, { id: 'selskaper', navn: 'Selskaper' }, { id: 'sammenlign', navn: 'Sammenlign' }] },
    { id: 'kommer', navn: 'EMA', deler: [{ id: 'kommer', navn: 'Anbefalt eller godkjent i EU' }, { id: 'ema', navn: 'Alle EMA-vedtak' }] },
    { id: 'faser', navn: 'Legemidler på vei til Norge', deler: [{ id: 'faser', navn: 'Status per legemiddel' }, { id: 'pipeline', navn: 'Kliniske studier (fase 3)' }] },
    { id: 'beslutning', navn: 'Nye metoder og blå resept', deler: [
      { id: 'beslutning', navn: 'Nye metoder', delNavn: 'Beslutningsforum' }, { id: 'bestilling', navn: 'Bestillerforum', i: 'beslutning' }, { id: 'metode', navn: 'Finn metode', i: 'beslutning' },
      { id: 'blaresept', navn: 'Blå resept' },
    ] },
  ] },
  { id: 'nyheter', navn: 'Nyheter', under: [] },
  // Politikk: fem faner pluss Statistikk. Statistikken vises også på sidene den hører til.
  { id: 'politikk', navn: 'Politikk', under: [
    { id: 'polsammendrag', navn: 'Oversikt' },
    { id: 'utvikling', navn: 'Politikk under utvikling', deler: [{ id: 'utvikling', navn: 'Prosesser' }, { id: 'temaer', navn: 'Temaer' }] },
    { id: 'kalender', navn: 'Kalender' },
    { id: 'polalle', navn: 'Politiske saker' },
    { id: 'komite', navn: 'Politikere og aktører' },
    { id: 'polstat', navn: 'Statistikk', deler: [
      { id: 'polstat', navn: 'Aktivitet over tid' }, { id: 'spstat', navn: 'Spørsmål' }, { id: 'sakstat', navn: 'Saker og høringer' },
      { id: 'debstat', navn: 'Debatter' }, { id: 'voteringer', navn: 'Voteringer' },
    ] },
  ] },
] as const;
// WA Maritim og WA Kritisk infrastruktur: samme politikkvisninger, eget marked, egen pitch og (for kritisk infrastruktur) anbud
// Maritim og kritisk har salgsforsiden på Oversikt, som WA Helse, og politikkoversikten under Politikk
// Politikk er bygd likt WA Helse. Gamle adresser (#politikk/sporsmal, #politikk/saker osv.) sendes til Politiske saker.
const politikk = { id: 'politikk', navn: 'Politikk', under: [
  { id: 'polsammendrag', navn: 'Oversikt' },
  { id: 'kalender', navn: 'Kalender' },
  { id: 'polalle', navn: 'Politiske saker' },
  { id: 'temaer', navn: 'Politiske temaer' },
  { id: 'komite', navn: 'Politikere og aktører' },
  { id: 'polstat', navn: 'Statistikk', deler: [
    { id: 'polstat', navn: 'Aktivitet over tid' }, { id: 'spstat', navn: 'Spørsmål' }, { id: 'sakstat', navn: 'Saker og høringer' },
    { id: 'debstat', navn: 'Debatter' }, { id: 'voteringer', navn: 'Voteringer' },
  ] },
] } as const;
// WA Maritim: Kunder og salg bygger på PA-radaren og KI-agenten (Salgsmuligheter, Tidlige signaler, Kundeoppfølging).
// Møteoversikten ligger i Salgsoppfølging. Gamle adresser (#signaler, #kunder/moter, #marked/kundekort osv.) virker fortsatt.
const KUNDER_SEKTOR = { id: 'kunder', navn: 'Salgsmuligheter og kunder', under: [
  { id: 'salg', navn: 'Salgsmuligheter', deler: [{ id: 'salg', navn: 'Salgsmuligheter' }, { id: 'kundeoversikt', navn: 'Aktuelt om selskapene' }] },
  { id: 'pitch', navn: 'Salgsoppfølging' },
  { id: 'kontakter', navn: 'Pitchliste' },
  { id: 'moter', navn: 'Møteoversikt' },
  { id: 'profil', navn: 'Selskapsprofil', skjult: true, fane: 'kontakter' },
  { id: 'mitt', navn: 'Min oversikt', skjult: true },
] } as const;
const FANER_MARITIM = [
  { id: 'oversikt', navn: 'Oversikt', under: [{ id: 'sammendrag', navn: 'Sammendrag' }] },
  { id: 'kunder', navn: 'Salgsmuligheter og kunder', under: [
    { id: 'salg', navn: 'Salgsmuligheter' },
    { id: 'ksammendrag', navn: 'Sammendrag' },
    { id: 'signaler', navn: 'Tidlige signaler' },
    { id: 'pitch', navn: 'Salgsoppfølging', deler: [{ id: 'pitch', navn: 'Salgsoppfølging' }, { id: 'moter', navn: 'Møteoversikt' }] },
    { id: 'kontakter', navn: 'Pitchliste', deler: [{ id: 'kontakter', navn: 'Pitchliste' }, { id: 'kundeoversikt', navn: 'Aktuelt om selskapene' }] },
    { id: 'kundeoppf', navn: 'Kundeoppfølging' },
    { id: 'profil', navn: 'Selskapsprofil', skjult: true, fane: 'kontakter' },
    { id: 'mitt', navn: 'Min oversikt', skjult: true },
  ] },
  { id: 'marked', navn: 'Marked', under: [
    { id: 'selskaper', navn: 'Markedsoversikt', deler: [{ id: 'selskaper', navn: 'Største selskaper' }, { id: 'sammenlign', navn: 'Sammenlign' }] },
  ] },
  { id: 'anbud', navn: 'Anbud', under: [] },
  { id: 'nyheter', navn: 'Nyheter', under: [] },
  politikk,
] as const;
const FANER_KRITISK = [FANER_MARITIM[0], KUNDER_SEKTOR, FANER_MARITIM[2], FANER_MARITIM[3], FANER_MARITIM[4], FANER_MARITIM[5]] as const;
// WA Public Affairs: hele norsk politikk, markedet og de politiske signalene. Salgsoppfølgingen skjer i Kunder og salg.
// Hovedfanene åpner på en forside (første side, uten egen fane). «skjult» er sider som åpnes fra forsiden, en liste eller profilmenyen.
const FANER_PA = [
  { id: 'oversikt', navn: 'Oversikt', under: OVERSIKT_UNDER },
  { id: 'marked', navn: 'Marked', under: [
    { id: 'pmarked', navn: 'Markedsoversikt' },
    { id: 'pselskaper', navn: 'Selskaper' },
    { id: 'pprofil', navn: 'Selskapsprofil', skjult: true, fane: 'pselskaper' },
    { id: 'pteam', navn: 'Rådgiveroversikt', skjult: true, fane: 'pselskaper' },
  ] },
  { id: 'signaler', navn: 'Politiske signaler', under: [
    { id: 'ovsignaler', navn: 'Prioriterte saker' },
    { id: 'ovalle', navn: 'Alle saker' },
    { id: 'ovmuligheter', navn: 'Salgsmuligheter' },
    { id: 'ovkunder', navn: 'Kundesaker', deler: [{ id: 'ovkunder', navn: 'Saker per kunde' }, { id: 'ovselskaper', navn: 'Kunde- og selskapsprofiler' }] },
    { id: 'ovmin', navn: 'Overvåking', deler: [{ id: 'ovmin', navn: 'Min overvåking' }, { id: 'ovsaker', navn: 'Saker jeg følger' }, { id: 'ovsok', navn: 'Overvåkingssøk' }, { id: 'ovfelles', navn: 'Felles overvåking' }] },
    { id: 'ovrapporter', navn: 'Rapporter og varsling', deler: [{ id: 'ovrapporter', navn: 'Ukesrapport' }, { id: 'ovvarsling', navn: 'Varsling' }, { id: 'ovkilder', navn: 'Kilder og kjøringer' }, { id: 'ovki', navn: 'KI-agent' }] },
  ] },
  { id: 'nyheter', navn: 'Nyheter', under: [] },
  { id: 'stortinget', navn: 'Stortinget', under: [
    { id: 'ssammendrag', navn: 'Oversikt', skjult: true },
    { id: 'komiteer', navn: 'Komiteene' },
    { id: 'representanter', navn: 'Representantene' },
    { id: 'partier', navn: 'Partiene' },
    { id: 'saker', navn: 'Saker og vedtak' },
    { id: 'horinger', navn: 'Høringer' },
    { id: 'sporsmal', navn: 'Spørsmål' },
    { id: 'adagsorden', navn: 'Politisk analyse', deler: [{ id: 'adagsorden', navn: 'Politisk dagsorden' }, { id: 'aaktivitet', navn: 'Parlamentarisk aktivitet' }, { id: 'avoteringer', navn: 'Voteringer og samarbeid' }, { id: 'ahoringer', navn: 'Høringer og deltakelse' }, { id: 'aregjering', navn: 'Regjeringen og Stortinget' }] },
  ] },
  { id: 'regjering', navn: 'Regjeringen', under: [
    { id: 'rsammendrag', navn: 'Oversikt', skjult: true },
    { id: 'etater', navn: 'Departementene' },
    { id: 'rledelse', navn: 'Politisk ledelse' },
    { id: 'rforvaltning', navn: 'Statsforvaltningen' },
    { id: 'rhoringer', navn: 'Høringer' },
    { id: 'rutredninger', navn: 'Utredninger og strategier' },
    { id: 'rpubliseringer', navn: 'Publiseringer' },
  ] },
  { id: 'okonomi', navn: 'Økonomi', under: [
    { id: 'osammendrag', navn: 'Oversikt', skjult: true },
    { id: 'budsjett', navn: 'Statsbudsjettet', deler: [{ id: 'budsjett', navn: 'Budsjettoversikt' }, { id: 'bendring', navn: 'Endringer og historikk' }, { id: 'bpost', navn: 'Kapitler og poster' }, { id: 'bprosess', navn: 'Budsjettprosessen' }] },
    { id: 'prioriteringer', navn: 'Politiske prioriteringer', deler: [{ id: 'pregjering', navn: 'Regjeringenes budsjetter' }, { id: 'prioriteringer', navn: 'Per politikkområde' }] },
    { id: 'finanspolitikk', navn: 'Finanspolitikk' },
    { id: 'skatt', navn: 'Skatt og avgift' },
    { id: 'naering', navn: 'Næringsliv' },
    { id: 'nokkeltall', navn: 'Norsk økonomi', deler: [{ id: 'nokkeltall', navn: 'Konjunkturer' }, { id: 'noff', navn: 'Offentlige finanser' }, { id: 'nhus', navn: 'Husholdninger' }, { id: 'narbeid', navn: 'Arbeidsmarked' }, { id: 'nnaering', navn: 'Næringsliv' }, { id: 'nlang', navn: 'Langsiktige utviklingstrekk' }, { id: 'nint', navn: 'Internasjonalt' }, { id: 'nprognose', navn: 'Prognoser' }] },
  ] },
  { id: 'opinion', navn: 'Opinion', under: [
    { id: 'msammendrag', navn: 'Oversikt', skjult: true },
    { id: 'mparti', navn: 'Målinger', deler: [{ id: 'mparti', navn: 'Nasjonalt' }, { id: 'mlokal', navn: 'Kommune' }, { id: 'mfylke', navn: 'Fylke' }, { id: 'markiv', navn: 'Målingsarkiv' }] },
    { id: 'mmandat', navn: 'Mandater og flertall' },
    { id: 'vsaker', navn: 'Saker og sakseierskap', deler: [{ id: 'vsaker', navn: 'Viktighet og sakseierskap' }, { id: 'vsakmaling', navn: 'Målinger om enkeltsaker' }] },
    { id: 'vvandring', navn: 'Velgeratferd', deler: [{ id: 'vvandring', navn: 'Velgervandringer' }, { id: 'vprofil', navn: 'Velgerprofiler' }, { id: 'vholdning', navn: 'Politiske holdninger' }] },
    { id: 'vhistorikk', navn: 'Historikk', deler: [{ id: 'vhistorikk', navn: 'Valgresultater' }, { id: 'mhistorisk', navn: 'Målinger og valgkamper' }, { id: 'vkilder', navn: 'Kilder og metode' }] },
  ] },
  { id: 'lokal', navn: 'Lokalpolitikk', under: [
    { id: 'kommuner', navn: 'Kommunene' },
    { id: 'fylker', navn: 'Fylkene' },
  ] },
] as const;
type AlleFaner = typeof FANER[number] | typeof FANER_MARITIM[number] | typeof FANER_KRITISK[number] | typeof FANER_PA[number];
export type Hoved = AlleFaner['id'];
// Den gamle politikkinndelingen har ingen faner lenger, men adressene og visningene finnes fortsatt (WA Public Affairs og gamle lenker)
type UnderValg = AlleFaner['under'][number] | typeof POLITIKK_FELLES[number];
type DelIder<T> = T extends { deler: readonly { id: infer I }[] } ? I : never;
export type Visning = Hoved | UnderValg['id'] | DelIder<UnderValg>;
type Del = { id: string; navn: string; i?: string; delNavn?: string };
export type Gruppe = { id: string; navn: string; deler?: readonly Del[]; skjult?: boolean; fane?: string };
export type Fane = { id: Hoved; navn: string; under: readonly Gruppe[] };

export const FANER_FOR: Record<SektorId, readonly Fane[]> = {
  helse: FANER as unknown as readonly Fane[],
  maritim: FANER_MARITIM as unknown as readonly Fane[],
  kritisk: FANER_KRITISK as unknown as readonly Fane[],
  pa: FANER_PA as unknown as readonly Fane[],
};

/** Gamle adresser i WA Public Affairs (#kunder/…, #pamarked, #overvak) → siden innholdet ligger på nå. */
const GAMMEL_PA: Record<string, string> = { kunder: 'sammendrag', pamarked: 'pselskaper', overvak: 'ovsignaler', malinger: 'msammendrag', velgere: 'msammendrag', ovsammendrag: 'sammendrag', psammenlign: 'pselskaper' };
/** Adressen til en side i WA Public Affairs, med hovedfanen den ligger under. */
export function paSti(side: string, id = '') {
  // En sak åpnet fra det gamle sammendraget ligger i saksprofilen
  const s = side === 'ovsammendrag' && id ? 'ovsignaler' : GAMMEL_PA[side] || side;
  const f = FANER_FOR.pa.find((x) => x.under.some((u) => u.id === s || u.deler?.some((d) => d.id === s)));
  return `${f ? `${f.id}/` : ''}${s}${id && s !== 'pselskaper' ? `/${id}` : ''}`;
}
/** Den nye adressen når adressen er en av de gamle, ellers undefined. */
export function nyPaAdresse(a: string, b?: string, id?: string) {
  if (!(a in GAMMEL_PA) && !(b && GAMMEL_PA[b])) return undefined;
  const ny = b ? paSti(b, id) : '';
  return ny.includes('/') ? ny : paSti(a);
}
