// Access-vurdering av én anledning (WA Helse): fase i tilgangsløpet, kategori for salgsoppfølging, hvorfor kontakte nå og
// hva WA konkret kan tilby (høyst tre tjenester fra Access-modellen, config/ki/access-modell.json). Ren regelkode: brukes
// på hver sidevisning uten KI. KI-agenten kan senere skrive mer presise formuleringer for de viktigste selskapene, men
// regelvurderingen står alltid som grunnlag.
import modell from '@/config/ki/access-modell.json';
import type { Anledning } from './selskapsanalyse';

export type AccessFase = 'pre' | 'under' | 'etter' | 'politisk';
export type Kategori = 'kontakt' | 'tidlig' | 'politisk' | 'folg';
export const FASE_NAVN: Record<AccessFase, string> = modell.faser as Record<AccessFase, string>;
export const KATEGORI_NAVN: Record<Kategori, string> = modell.kategorier as Record<Kategori, string>;
/** Rekkefølge i rangeringen: tidlige muligheter kan gå foran gamle avslag */
export const KATEGORI_VEKT: Record<Kategori, number> = { kontakt: 4, tidlig: 3, politisk: 3, folg: 1 };

/** Alle tjenestenavn i katalogen, for validering av forslag fra KI-agenten */
export const TJENESTER = new Set(Object.values(modell.tjenester).flatMap((t) => t.liste));

export interface AccessVurdering { fase: AccessFase; kategori: Kategori; hvorforNa: string; tilbud: string[]; tilgangslop: string }

const DAG = 864e5;
const dager = (iso: string) => (iso ? Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(new Date().toISOString().slice(0, 10))) / DAG) : NaN);
const mnd = (iso: string) => new Date(iso).toLocaleDateString('nb-NO', { month: 'long', year: 'numeric' });

/** Hva som er kjent om norsk tilgang når EU-prosessen er ferdig eller nær ferdig */
const norskSak = (a: Anledning, ledd: string) => (a.sak === 'nm' ? 'Legemiddelet har sak i Nye metoder. Følg vurderingsløpet der.'
  : a.sak === 'bla' ? 'Legemiddelet har sak om blå resept hos DMP. Følg den videre behandlingen.'
  : a.sak === 'vaksine' ? `${ledd} Avklar om vaksinen er aktuell for et offentlig vaksinasjonsprogram, og hvem som skal finansiere den.`
  : `${ledd} Vi finner ingen norsk sak. Avklar om selskapet planlegger Nye metoder eller blå resept, og når.`);

export function accessVurdering(a: Anledning): AccessVurdering {
  const d = dager(a.dato);
  const siden = -d;
  const t = a.type;
  if (t === 'Fase 3-resultat snart') {
    const passert = d < 0;
    // Uten norske studiesentre er det bare nær forestående resultater som gir grunn til kontakt
    const aktuell = !passert && (a.vekt > 1.5 || d <= 120);
    return { fase: 'pre', kategori: aktuell ? 'tidlig' : 'folg', tilgangslop: 'Før markedsføringstillatelse',
      hvorforNa: passert
        ? `Forventet ferdigdato (${mnd(a.dato)}) er passert. Resultat ikke registrert. Følg resultatpublisering og eventuell EMA-søknad.`
        : `Resultatet ventes ${mnd(a.dato)}. Avklar norske tilgangsplaner før eventuell søknad og bestilling.`,
      tilbud: ['Kartlegging av norsk klinisk praksis', 'KOL-kartlegging', 'Kjernebudskap om sykdom og pasientbehov'] };
  }
  if (t === 'Anbefalt av CHMP') {
    // CHMP er en anbefaling, ikke markedsføringstillatelse. Etter ca. 67 dager er EU-vedtaket normalt fattet.
    const fersk = siden <= 90;
    const kontakt = a.vekt >= 2 && fersk;
    return { fase: 'pre', kategori: kontakt ? 'kontakt' : 'folg', tilgangslop: 'Positiv CHMP-anbefaling, ikke markedsføringstillatelse ennå',
      hvorforNa: a.vekt < 2 || fersk
        ? norskSak(a, 'EU-vedtak ventes normalt om lag to måneder etter CHMP-anbefalingen.')
          : 'CHMP-anbefalingen er over tre måneder gammel. EU-vedtak og norsk tilgangsstatus må kontrolleres.',
      tilbud: a.vekt >= 2 ? ['Analyse av tidligere metodevurderinger og avslagsbegrunnelser', 'Interessentkartlegging', 'Saksmonitorering'] : ['Saksmonitorering'] };
  }
  if (t === 'Ny EU-godkjenning') {
    const fersk = siden <= 120;
    return { fase: 'pre', kategori: a.vekt >= 2 && fersk ? 'kontakt' : 'folg', tilgangslop: 'Markedsføringstillatelse i EU, norsk tilgangsløp ikke kjent',
      hvorforNa: norskSak(a, 'Legemiddelet kan markedsføres, men finansieringen i Norge er ikke avklart.'),
      tilbud: a.vekt >= 2 ? ['Analyse av tidligere metodevurderinger og avslagsbegrunnelser', 'Interessentkartlegging', 'Samarbeid med selskapets ansvarlige for markedsadgang'] : ['Saksmonitorering'] };
  }
  if (t.startsWith('På sakslisten')) {
    const bf = /Beslutningsforum/.test(t);
    return { fase: 'under', kategori: 'kontakt', tilgangslop: 'Sykehuslegemiddel i Nye metoder',
      hvorforNa: bf ? `Beslutningsforum behandler saken ${new Date(a.dato).toLocaleDateString('nb-NO')}. Avklar beredskap for utfallet.` : `Saken er på sakslisten i Bestillerforum ${new Date(a.dato).toLocaleDateString('nb-NO')}. Avklar planlagt vurderingsløp.`,
      tilbud: bf ? ['Kommunikasjonsberedskap og politisk plan ved avslag', 'Kronikker og medieinnsalg', 'Dialog med pasientorganisasjoner'] : ['Analyse av tidligere metodevurderinger og avslagsbegrunnelser', 'Saksmonitorering', 'Samarbeid med selskapets ansvarlige for markedsadgang'] };
  }
  if (t === 'Venter på beslutning') {
    return { fase: 'under', kategori: 'folg', tilgangslop: 'Sykehuslegemiddel i Nye metoder',
      hvorforNa: 'Metodevurderingen pågår. Avklar om norsk klinisk praksis og pasientbehov er tilstrekkelig belyst.',
      tilbud: ['Kjernebudskap om sykdom og pasientbehov', 'Roundtable', 'Saksmonitorering'] };
  }
  if (t === 'Blå resept under behandling') {
    return { fase: 'under', kategori: 'folg', tilgangslop: 'Blå resept (DMP)',
      hvorforNa: 'Refusjonsvurdering pågår hos DMP. Klokkestopp alene gir ikke grunnlag for kontakt. Vurder finansieringsløpet og eventuelt politisk behov.',
      tilbud: ['Saksmonitorering', 'Politisk analyse'] };
  }
  if (t === 'Ikke innført') {
    const fersk = siden <= 120;
    return { fase: 'etter', kategori: fersk ? 'kontakt' : 'folg', tilgangslop: 'Sykehuslegemiddel i Nye metoder',
      hvorforNa: fersk
        ? 'Legemiddelet er ikke innført for den aktuelle indikasjonen. Avklar avslagsgrunnlaget og planene videre. Vurder behov for avslagsanalyse og kommunikasjonsberedskap.'
        : 'Avslaget er over fire måneder gammelt. Følg eventuell ny pris, indikasjon eller behandling.',
      tilbud: ['Analyse av tidligere metodevurderinger og avslagsbegrunnelser', 'Pasienthistorier', 'Kommunikasjonsberedskap og politisk plan ved avslag'] };
  }
  if (t === 'Avslag blå resept') {
    const fersk = siden <= 180;
    return { fase: 'etter', kategori: fersk ? 'politisk' : 'folg', tilgangslop: 'Blå resept (DMP)',
      hvorforNa: fersk
        ? 'Avslag på blå resept. Avklar grunnlaget og eventuell ny søknad eller politisk finansieringsprosess.'
        : 'Eldre avslag. Følg eventuell ny søknad eller politisk utvikling.',
      tilbud: ['Politisk analyse', 'Budsjettinnspill', 'Pasienthistorier'] };
  }
  if (t === 'Blå resept avgjort') return { fase: 'etter', kategori: 'folg', tilgangslop: 'Blå resept (DMP)', hvorforNa: 'Avgjort. Til orientering.', tilbud: [] };
  if (t === 'Politisk sak') return { fase: 'politisk', kategori: 'politisk', tilgangslop: 'Politisk og budsjettmessig', hvorforNa: a.tekst, tilbud: ['Politisk strategi', 'Høringsinnspill', 'Møter med beslutningstakere'] };
  return { fase: 'under', kategori: 'folg', tilgangslop: '', hvorforNa: '', tilbud: [] };
}

/** Rekkefølge for en anledning: kategori først, deretter regelvekten og hvor aktuell den er */
export function accessPoeng(a: Anledning, v: AccessVurdering) {
  const d = dager(a.dato);
  const aktuell = Number.isNaN(d) ? 1 : d >= 0 ? (d <= 60 ? 1.3 : 1) : (-d <= 30 ? 1.3 : -d <= 180 ? 1 : 0.7);
  return KATEGORI_VEKT[v.kategori] * 2 + a.vekt * aktuell;
}
