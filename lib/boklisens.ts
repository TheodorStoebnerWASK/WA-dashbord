// Tall fra forskningsbøkene «Konflikt og mobilisering» og «Lokalvalgene 2023» (CC BY-NC-ND 4.0, ikke til kommersiell bruk).
// Kopiering og eksport krever at brukeren har bekreftet at vilkårene er forstått.
export const BOK_MERKNAD = 'Ikke til kommersiell bruk (CC BY-NC-ND 4.0).';
const BOK = /Konflikt og mobilisering|Lokalvalgene 2023/i;
export const erFraBok = (spec: { kilde?: string }) => BOK.test(spec.kilde || '');

const NOKKEL = 'wa-bokvilkar-forstatt';
let forstatt = false;
export const harForstatt = () => { try { return forstatt || sessionStorage.getItem(NOKKEL) === 'ja'; } catch { return forstatt; } };
export const settForstatt = () => { forstatt = true; try { sessionStorage.setItem(NOKKEL, 'ja'); } catch { /* gjelder da bare til siden lastes på nytt */ } };

export const BOK_HENDELSE = 'bokvilkar';
/** Kjører handlingen med en gang når vilkårene er bekreftet. Ellers vises dialogen, og handlingen kjøres når brukeren bekrefter. */
export function krevForstatt(handling?: () => void) {
  if (harForstatt()) handling?.();
  else window.dispatchEvent(new CustomEvent(BOK_HENDELSE, { detail: handling }));
}
