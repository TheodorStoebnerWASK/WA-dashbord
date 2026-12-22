// Finner virksomheter fra selskapsregistrene i en tekst. Bare direkte navnetreff med riktig stor forbokstav.
// Ett ord fra det brede markedsregisteret kan være et etternavn eller et sted, og må derfor stå med selskapsform.
import type { KatalogRad } from '../intern/lager';

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const utenForm = (n: string) => n.replace(/\s*\((.*?)\)\s*/g, ' ').replace(/(?<![\p{L}\d])(AS|ASA|SA|NUF|AB|KS|DA|ANS)(?![\p{L}\d])\.?/gu, '').replace(/\s+/g, ' ').trim();
/** Navnet slik det brukes i omtale: «Novartis Norge AS» → «Novartis», men «Space Norway» beholdes, siden «Space» alene ikke er et navn. */
export const renNavn = (n: string) => { const hel = utenForm(n), kort = hel.replace(/\s+(Norge|Norway|Norsk avdeling|Holding|Group|Gruppen)$/u, '').trim(); return kort.length < 4 || VANLIGE.has(kort.toLowerCase()) ? hel : kort; };
const ORD = /[\p{L}\d]+/gu;
// Selskapsnavn som også er vanlige ord først i en setning
const VANLIGE = new Set(['space', 'health tech', 'norsk', 'norges', 'green yard', 'nordic', 'access', 'first', 'fjord', 'nord', 'vest', 'helse', 'maritime', 'marine', 'power', 'energi', 'vann', 'sjøfart', 'ruter', 'orion', 'spir', 'sats', 'boots', 'entra', 'europris', 'kompass', 'pilot', 'statens', 'oslo', 'bergen', 'trondheim', 'stavanger', 'tromsø', 'ålesund', 'bodø', 'drammen', 'kristiansand']);

export interface NavneTreff { finn: (tekst: string) => KatalogRad[] }
export function lagNavnesok(rader: KatalogRad[], utelat: Set<string> = new Set()): NavneTreff {
  const per = new Map<string, { rad: KatalogRad; rx: RegExp }[]>();
  for (const rad of rader) {
    const ren = renNavn(rad.navn);
    if (ren.length < 4 || utelat.has(ren.toLowerCase())) continue;
    const ettOrd = !/\s/.test(ren);
    if (ettOrd && (VANLIGE.has(ren.toLowerCase()) || !/^\p{Lu}/u.test(ren))) continue;
    const bareMarked = Object.keys(rad.nokler).every((k) => k === 'pa');
    const form = ettOrd && bareMarked ? '\\s+(?:AS|ASA|SA)' : '';
    // «Storebrands» og «Storebrand-sjefen» er samme virksomhet, «Storebrandsen» er det ikke
    const rx = new RegExp(`(?<![\\p{L}\\d])${esc(ren).replace(/\s+/g, '\\s+')}s?${form}(?![\\p{L}\\d])`, 'u');
    const forste = ren.match(ORD)?.[0].toLowerCase();
    if (!forste) continue;
    for (const f of [forste, `${forste}s`]) per.set(f, [...(per.get(f) || []), { rad, rx }]);
  }
  return {
    finn(tekst) {
      const ut = new Set<KatalogRad>();
      const sett = new Set<string>();
      for (const o of tekst.match(ORD) || []) {
        const l = o.toLowerCase();
        if (sett.has(l)) continue; sett.add(l);
        for (const x of per.get(l) || []) if (!ut.has(x.rad) && x.rx.test(tekst)) ut.add(x.rad);
      }
      return [...ut];
    },
  };
}
