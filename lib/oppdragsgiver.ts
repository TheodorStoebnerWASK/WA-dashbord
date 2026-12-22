// Poll of polls forkorter oppdragsgiverne ulikt fra måling til måling («Aftenp», «Aftenp.», «Aftp.»). Bare entydige
// forkortelser skrives ut. Forkortelser som kan bety flere aviser (SA, HA, RB og lignende), vises slik kilden skriver dem.
const NAVN: Record<string, string> = {
  aftenp: 'Aftenposten', aftp: 'Aftenposten', dagbl: 'Dagbladet', nat: 'Nationen', kk: 'Klassekampen', vl: 'Vårt Land', da: 'Dagsavisen',
  dn: 'Dagens Næringsliv', bt: 'Bergens Tidende', adressa: 'Adresseavisen', aftenbl: 'Stavanger Aftenblad', aftenbladet: 'Stavanger Aftenblad',
  tv2: 'TV 2', frp: 'FrP', h: 'Høyre', smp: 'Sunnmørsposten', fvn: 'Fædrelandsvennen', fevennen: 'Fædrelandsvennen', sandnesp: 'Sandnesposten',
  glomd: 'Glåmdalen', 'glåmd': 'Glåmdalen', na: 'Nettavisen', abc: 'ABC Nyheter', bygdep: 'Bygdeposten', agderp: 'Agderposten', lofotp: 'Lofotposten',
};
export function oppdragsgiver(o?: string): string | undefined {
  if (!o) return undefined;
  return o.split('/').map((x) => x.trim()).filter(Boolean).map((x) => NAVN[x.toLowerCase().replace(/\.$/, '')] || x).join(' / ') || undefined;
}
/** Samme måleserie: samme institutt og minst én felles oppdragsgiver. */
export function sammeSerie(a: { b: string; o?: string }, b: { b: string; o?: string }): boolean {
  if (a.b !== b.b) return false;
  const [x, y] = [a, b].map((m) => new Set((m.o || '').split(' / ').filter(Boolean)));
  if (!x.size || !y.size) return x.size === y.size;
  return [...x].some((n) => y.has(n));
}
