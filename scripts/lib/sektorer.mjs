// De tre dashbordene. Hvert har egen komité, egne statsråder, eget departement og egen taksonomi.
// Helse er det opprinnelige oppsettet; maritim og kritisk infrastruktur bruker samme henting med andre filtre.
export const SEKTORER = {
  helse: {
    navn: 'WA Helse', data: 'data/', taksonomi: 'config/taksonomi.json', ledelse: 'config/hod-ledelse.json', bilder: 'hod',
    // HOD, HODH og HODE: helseministeren og eldre- og folkehelseministeren i 2017–2020
    komite: 'HELSEOMS', ministre: ['HHD', 'HOD', 'HODH', 'HODE'], depEier: 421,
    emner: [61, 188, 62, 211, 48, 65, 63, 64, 224, 66],
    ministerRx: /helse- og omsorgsminister|helseminister|eldre- og folkehelseminister/i,
  },
  maritim: {
    navn: 'WA Maritim', data: 'data/maritim/', taksonomi: 'config/maritim/taksonomi.json', ledelse: 'config/maritim/ledelse.json', bilder: 'ledelse',
    // Næringskomiteen, næringsministeren og fiskeri- og havministeren (begge i Nærings- og fiskeridepartementet)
    // Næringskomiteen og næringsministeren dekker mye mer enn maritim næring, så derfra tas bare det som treffer
    // de maritime nøkkelordene (eller som KI vurderer som maritimt). Fiskeri- og havministeren tas alltid med.
    komite: 'NÆRING', ministre: ['NFD', 'NFDFH'], komiteFiltrer: true, ministreFiltrer: ['NFD'], depEier: { id: 709, filtrer: true },
    // Fiskerier, havbruk, fangst, fiskeomsetning, sjøfart, sikkerhet til sjøs, havner, verftsindustri, ferger
    emner: [8, 92, 9, 91, 143, 146, 147, 195, 111],
    ministerRx: /næringsminister|fiskeri- og havminister/i,
  },
  kritisk: {
    navn: 'WA Kritisk infrastruktur', data: 'data/kritisk/', taksonomi: 'config/kritisk/taksonomi.json', ledelse: 'config/kritisk/ledelse.json', bilder: 'ledelse',
    // Samferdselskomiteen, samferdselsministeren og energiministeren. Justis- og beredskapsdepartementet tas med
    // når saken gjelder kritisk infrastruktur (nøkkelordene), ellers ville politi og domstoler fylt opp alt.
    // Forsvar: forsvarsministeren og Forsvarsdepartementet. Utenriks- og forsvarskomiteen dekker også utenrikspolitikk, så
    // derfra kommer sakene inn via Stortingets emner for forsvar og Nato, eller nøkkelordene.
    komite: 'SAM', ministre: ['SD', 'END', 'FD'], depEier: [791, 750, 380, { id: 463, filtrer: true }],
    // Samferdsel, ferger, vegvesen, jernbaner, vegtrafikk, havner, luftfart, kommunikasjonsteknologi, elektrisitet, samfunnssikkerhet,
    // forsvar, forsvarsmateriell, militært personell, Nato
    emner: [2, 111, 189, 107, 47, 147, 109, 179, 71, 181, 59, 60, 193, 177],
    kildeTema: { FD: 'forsvar', 380: 'forsvar' },
    ministerRx: /samferdselsminister|energiminister|forsvarsminister/i,
  },
  pa: {
    navn: 'WA Public Affairs', data: 'data/pa/', taksonomi: 'config/pa/taksonomi.json', ledelse: null, bilder: 'ledelse',
    // Hele Stortinget og hele regjeringen: alle komiteer, alle spørsmål og alle departementer. Bare inneværende
    // stortingsperiode, ellers blir dataene for store. Temaet settes etter komiteen eller statsråden.
    alt: true, komite: null, ministre: [], depEier: [], emner: [],
    ministerRx: /minister/i,
  },
};
