/** Selskapsnavnet uten selskapsform, tegn og store bokstaver, til å kjenne igjen samme selskap. */
export const sammeNavn = (s?: string) => (s || '').toLowerCase().replace(/[^a-z0-9æøå]+/g, ' ').replace(/\b(as|asa|nuf|sa|norge|norway|norsk)\b/g, ' ').replace(/\s+/g, ' ').trim();
