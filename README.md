# WA-dashbord

Felles arbeidsplattform for Wergeland Apenes, med fire fagområder i én kodebase. Alle sidene har samme hovedmeny
(`components/plattform/Topp.tsx`):

| Del | Adresse | Passord (miljøvariabel) |
|---|---|---|
| Plattformen (oversikt, kunder og salg, prosjekter, nyheter, byrået) | `/intern` | `DASHBOARD_PASSWORD` |
| WA Helse | `/helse` (gamle lenker til `/#…` sendes hit) | `DASHBOARD_PASSWORD` |
| WA Maritim | `/maritim` | `DASHBOARD_PASSWORD` |
| WA Kritisk infrastruktur | `/kritisk` | `DASHBOARD_PASSWORD` |
| WA Public Affairs | `/pa` | `DASHBOARD_PASSWORD` |

Produksjon: https://helsedashbord.vercel.app (Vercel-prosjektet «wergelandapenes», team WergelandApenes).

Tekst i grensesnittet følger [`WA-SPRAKGUIDE.md`](WA-SPRAKGUIDE.md). Regler for utvikling står i [`CLAUDE.md`](CLAUDE.md).

## Oppbygging

```
GitHub Actions ──► scripts/ henter offentlige data ──► data/*.json ──► commit ──► Vercel bygger
                                                                                     │
Nettleser ──► middleware (innlogging) ──► app/api/* ──► data/ (bygget inn) + lagring (Blob / Supabase)
```

- **Frontend og backend:** Next.js 15 på Vercel. API-rutene ligger i `app/api/`, grensesnittet i `components/`,
  felles logikk i `lib/`.
- **Offentlige data** (Stortinget, regjeringen.no, høringer, nyheter, Brønnøysund, SSB, anbud) hentes av skriptene i
  `scripts/` og committes til `data/`. De bygges inn i API-rutene ved hver publisering.
- **Egne data** (kunder, møter, notater, overvåking, tilbakemeldinger, KI-analyser) lagres i Vercel Blob gjennom
  `lib/blobJson.ts`. Kode for Supabase er klar (`lib/supabase.ts`), men slås først på med `LAGRING=supabase`.
  Egne data skal aldri ligge i repoet.

### Datainnhenting (`.github/workflows/`)

| Arbeidsflyt | Når (UTC) | Hva |
|---|---|---|
| `oppdater-data.yml` | 05:17 og 10:30 (bare 05:17 i helgene) | Alle fire dashbord etter tur: Stortinget, regjeringen, høringsinnspill, nyheter, marked, tidlige signaler og anbud |
| `pa-nyheter.yml` | Hver time 05–22 (annenhver time i helgene) | Nyheter for WA Public Affairs |
| `radar.yml` | 13:07 og 20:07 (bare 13:07 i helgene) | Politisk radar (signaler, saker, selskapskoblinger) |
| `pa-selskaper.yml` | Mandag 04:23 | Markedsregisteret for WA Public Affairs |
| `ki-test.yml`, `probe.yml` | Manuelt | KI-test på historiske caser og sjekk av kilder |

Tidene startes av Vercel Cron (`vercel.json`), som kaller `/api/cron/<jobb>/<ttmm>`. Ruten starter jobben i GitHub med
`workflow_dispatch`, med mindre den allerede kjører eller står i kø. GitHubs egen planlegging er tatt ut,
fordi den startet jobbene timevis for sent. `GITHUB_DISPATCH_TOKEN` utløper 18.12.2027 og må fornyes før det. Tidene står i `lib/utlosere.ts` og må stemme med `vercel.json`.

Endringer i `scripts/` og `config/` starter ikke dataoppdateringen. Kjør den under Actions → Oppdater data → Run workflow,
gjerne for bare ett dashbord. Et privat repo har en månedlig kvote med kjøreminutter hos GitHub, og hver jobb rundes opp til hele minutter.

Hvert dashbord konfigureres i `config/` (`config/maritim/`, `config/kritisk/`, `config/pa/`, og roten for WA Helse).

### Første lasting

Dashbordet henter først den gjeldende stortingsperioden (`/api/data`, `/api/<sektor>/data`). Voteringer og saker
fra tidligere perioder hentes etterpå fra `…/data/voteringer` og `…/data/eldre` (`lib/delData.ts`, `lib/sektorData.ts`).

## KI

- KI-agenten bruker Anthropic (`lib/ki/agent.ts`). Instruksene står i `PRINSIPPER`.
- Kostnadsgrensen er 0,50 USD per kjøring og 20 USD per måned, felles for alle dashbord. Den håndheves i
  `lib/ki/budsjett.ts`.
- KI kjøres aldri ved sidevisning, søk eller filtrering. Analysene lagres og gjenbrukes.

## Sikkerhet

- **Innlogging:** ett felles passord for alle dashbordene (`DASHBOARD_PASSWORD`), satt som miljøvariabel. Passordet gir en signert informasjonskapsel
  som bare serveren kan lese (httpOnly) og som utløper etter 30 dager. Nytt passord logger alle ut. Mangler variabelen, slipper ingen inn.
- **Middleware** (`middleware.ts`) stenger alle sider og API-ruter for dem som ikke er innlogget på riktig dashbord.
  API-ruter svarer 401.
- **Sperre mot gjetting** (`lib/innloggingsvern.ts`): etter 10 feil forsøk fra samme nett på 15 minutter
  stenges innloggingen for adressen ut perioden. IP-adressen lagres ikke, bare en hash.
- **Sikkerhetshoder** (`next.config.mjs`): siden kan ikke bygges inn i andre nettsider, og nettleseren gjetter ikke
  filtyper. Siden henter bare data fra seg selv, og HSTS er på.
- **Kundedata:** rutene kontrollerer tilgangen selv (`sperr` i `lib/tilgangServer.ts`), og skriving godtas bare fra egne sider. Status vises under Byrået › Administrasjon.
- **Hemmeligheter** står bare i Vercel-miljøvariabler og GitHub-secrets, aldri i koden. Repoet er offentlig.
- **Personlig innlogging** med Microsoft (`lib/sso.ts`) virker når variablene er satt. Når alle bruker den, stenges passordene med `PASSORD_AV=1`.

### Identitet og tilgang på plattformen

`lib/tilgang/modell.ts` skiller mellom bruker, rolle, fagområder og tilgang til kunder og prosjekter. `lib/tilgangServer.ts` lager profilen
på serveren, og alle rutene under `/api/intern` og `/api/sok` bruker den. Med Microsoft-innlogging
kommer både identiteten og fagområdene fra kontoen, «Du er» forsvinner, og navnet på endringer settes av serveren. Med det felles passordet ser
man alle fagområdene, og navnet kommer fra «Du er» eller den personlige koden i WA Public Affairs.

### Innlogging med Microsoft (`lib/sso.ts`)

1. Registrer en app i Microsoft Entra: «Accounts in this organizational directory only», plattform Web, og svaradresse
   `https://<adressen>/api/sso/svar`. Lag en «client secret».
2. Sett `SSO_TENANT_ID`, `SSO_KLIENT_ID` og `SSO_KLIENT_HEMMELIGHET` i Vercel og publiser på nytt.
3. Logg inn med minst to kontoer og kontroller navn, møter og oppgaver. Passordet virker ved siden av i testperioden.
4. Sett `SSO_ADMINISTRATORER`, for eksempel `geiro;karen` (id-ene i `lib/team.ts`). Bare de kan hente inn filer, slå sammen
   registreringer, se sikkerhetsoppsettet og bruke sikkerhetskopiene, og bare når de er logget inn med Microsoft. Det felles passordet gir aldri
   administratortilgang, heller ikke før dette er satt opp.
5. Når alle kommer inn, settes `PASSORD_AV=1`. Da virker bare Microsoft-innloggingen.

Endringer får merket «innlogget» når navnet kommer fra Microsoft-kontoen. Navn valgt i «Du er» og personlige koder lagres uten merket.

Bare kontoer på wask.no slipper inn. Adressen kobles til rådgiveren på navn, og alle som er med i et team i `lib/team.ts`, får alle fire fagområdene. Den som ikke er med i noe team, slipper ikke inn.
Avvik settes i `SSO_BRUKERE`, for eksempel `geiro=geiro:helse,pa;karen.g=karen:alle`. Personen etter likhetstegnet må finnes i `lib/team.ts`. Tom liste etter kolon sperrer kontoen
når endringen er publisert. Økten varer i ett døgn.

### Menyer

Alle sidene bruker toppen i `components/plattform/Topp.tsx`: søk, bruker, hovedmenyen (Oversikt, Kunder og salg, Oppdrag, Arendalsuka, Byrået)
og de fire fagområdene. Undermenyene i WA Intern står i `components/intern/Intern.tsx`, og fanene i fagområdene i `lib/faner.ts`. En side med `skjult`
har ingen egen fane, men adressen virker. Gamle adresser sendes videre av `nyAdresse` i `Intern.tsx` og `nyPaAdresse` i `lib/faner.ts`.
Duplikat-, konflikt- og fagområdekontrollen, filinnhenting og markedsregisteret ligger på `/intern#administrasjon`.

### Kunder og salg

WA Intern viser registreringene fra de fire fagdashbordene og har ingen egen pitchliste. Reglene for salgsfase, møtestatus og oppfølging står i
`lib/salgsregler.ts` og brukes både av fagdashbordene og av Salgsoversikten, så tallene og listene de åpner, er like. Et tall åpner for eksempel
`/helse#kunder/pitch/tilbud~Geiro` eller `/pa#marked/pselskaper/oppfolging`. «Møte avtalt» regnes som «Møte avholdt» når møtet er bekreftet gjennomført.
Den lagrede verdien endres ikke. Kundestatus og salgsfase er to felt. «Kunde» er bare en kundestatus. Den eldre fasen `vunnet` vises der den er lagret,
men kan ikke velges på nytt, og kundestatusen følger med når fasen byttes ut (`endre` i `lib/kunderRute.ts`).
Salget i de fire fagområdene følges opp i fagdashbordene. WA Intern viser samlet oversikt og brukes til salg for Arendalsuka og virksomheter uten fagområde.
Tjenester som er registrert på kunder tidligere, ligger fortsatt lagret.

### Kompetanse, erfaring og team

- **Kompetanse** (`#kapasitet/kompetanse`): tjenester og fag med nivå og hvem som vil jobbe mer med dem, og hvem som har
  jobbet for hvilke kunder. Listen samler oppdrag, kundeansvar og erfaring ført på rådgiveren (`jobbet`).
  CV-banken gir forslag til tjenester ut fra fagkompetansen, og kunder nevnt i CV-en tas med.
- **Hent inn timeliste** (Kompetanse): leser Excel eller CSV i nettleseren (`lib/intern/timeliste.ts`). Rådgiver, kunde, prosjekt og årstall lagres, timer lagres ikke. Samme fil kan hentes inn flere ganger uten dubletter.
- **Casebank** (Byrået): hentes fra PowerPoint (`lib/intern/casebank.ts`) og lagres privat. Resultater som ikke er fylt ut («XX»), hentes ikke inn. Relevante caser vises i Finn team, på tjenestene og på kundeprofilen.
- **Finn team** (`#kapasitet/team/<kunde>~<salgsmulighet>`): foreslår team ut fra kunde, tjenester, fag, ord og ledig tid.
  Faste regler i `lib/intern/team.ts`, ingen KI. Hver rådgiver vises med grunnene, og teamet kan gjøres om til et oppdrag.
- Erfaring vises bare for dem som har tilgang til fagområdet. Uten planlagte timer er kapasiteten ukjent, ikke ledig.
- Timer, fakturering og økonomi ligger i Tripletex og føres ikke her.

### Rådgivere og CV-bank

Stillingstitlene står i `lib/team.ts`. En tittel som er registrert i profilen, går foran. Resten av profilen hentes inn fra CV-banken (PowerPoint) med
«Hent inn CV-bank» og lagres i `intern/data.json` i det private lageret. Innlesingen ligger i `lib/intern/cvbank.ts`. Telefonnumre og e-postadresser tas ikke med,
og filen skal ikke ligge i repoet. Bare tomme felt fylles ut, med mindre brukeren velger å erstatte. Setninger som navngir kunder, sendes bare til dem som
har tilgang til alle fagområdene.

### Nyheter

Artiklene lagres per fagområde. `npm run build` slår dem sammen én gang (`scripts/nyheter-bygg.ts`) og skriver `generert/nyheter/`, delt etter hvilke
fagområder artiklene gjelder. `/api/intern/nyheter` og søket leser bare delene som trengs (`lib/nyheter/les.ts`). Uten filene beregnes listen ved første kall.

### Forsiden

Bildene på fagkortene ligger i `public/omrade/<id>.jpg` (960 × 600). Bruk bare bilder vi har rett til å bruke.
Møtestatistikken beregnes i `lib/intern/moter.ts`. Hvert møte har egne felt for hvem som booket (`booketAv`), når (`booketDato`) og om det er gjennomført (`gjennomfort`).
Møtet telles én gang, på den som booket. For møter uten `booketAv` brukes feltet «ansvarlig» på møtet, som i fagdashbordene. Kundeansvarlig brukes aldri.
Et møte er gjennomført bare når en rådgiver har bekreftet det. «Deltatt» teller gjennomførte møter per registrert deltaker. Den som står som ansvarlig, telles ikke med uten å være ført som deltaker.
«Neste steg» i Mine oppgaver lagres på salgsmuligheten, eller på virksomheten når oppgaven ikke gjelder et salg. Oppgavene ligger på
rådgiverprofilen. Oppdateringer om kundene ligger under Kunder og hentes med `/api/intern/forslag?del=kunder`. De er regelbaserte.

### Arendalsuka

`/intern#arendalsuka` viser dreieboken. Den hentes inn fra Excel med «Hent inn dreiebok» og kan redigeres på siden etterpå. Innlesingen
ligger i `lib/intern/arendalsuka.ts`, og innholdet lagres i `intern/data.json` i det private lageret. Excel-filen skal ikke ligge i repoet.
Ny innhenting erstatter det som står der, og det tas sikkerhetskopi først. Koblingene til kunderegisteret beholdes.

Dagsprogrammet viser statusene Til salgs, Reservert, Booket og Ikke til salgs. De lagrede verdiene er de samme som i Excel-filen (`TID_VALG`).
Hver arrangementstid har feltet `salgsmaal`, som sier om den inngår i salgsmålet. Mangler verdien, teller tider før `KVELD` som er til salgs, reservert eller booket (`iMaalet`), og siden viser at målet ikke er bekreftet. Ny innhenting fra Excel endrer ikke feltet. Budsjettet merkes som ufullstendig når priser eller beløp mangler. Logoer på pitchlisten hentes fra selskapsregistrene ved visning.

En tid eller rad i Pitchliste Arendalsuka kan legges i salgsprosessen. Da lagres bare en kobling til virksomheten og salgsmuligheten, og ansvarlig, status
og neste steg leses derfra. Når en koblet tid får tilbud eller blir booket, oppdateres salget. Den som mangler tilgang til fagområdet, ser ikke oppfølgingen.
Tider uten pris og booking regnes som «Ikke til salgs». Salgspresentasjon og intern plan ligger i Ressurser.

Dokumenter legges inn som lenke eller fil (`components/intern/Dokumentvalg.tsx`). Filer lastes opp i deler til `intern/filer/` i det private lageret
(`app/api/intern/fil`) og kan bare åpnes av innloggede med tilgang til stedet dokumentet er lagt inn. Grensen er 100 MB.

### Kunder og salg

Registreringene ligger fortsatt i kunderegisteret til hvert fagområde. Plattformen samler dem på organisasjonsnummer når de leses.
Salgsmuligheter, koblinger til org.nr., oppdrag og ressurser ligger i `intern/data.json` i det private lageret. En bekreftet sammenslåing
lagrer bare koblingen, tar sikkerhetskopi først og kan oppheves. Forslag fra politisk overvåking bruker sakene i `lib/radar/saker.ts`.

Kunder er virksomheter med status «Kunde» eller «Tidligere kunde». Pitchlisten er de andre registrerte virksomhetene. Markedsregisteret ligger på egen side.
Salgsoppfølging samler salgsprosess, tilbud og oppfølging. Et vunnet salg kan bli et oppdrag, og salget og oppdraget knyttes sammen på serveren.
Oppdrag heter fortsatt `prosjekter` i adresser og lagring. Statusene er Planlagt, Pågår, På pause og Avsluttet (`PROSJEKT_VALG`). `irute` og `risiko` er eldre verdier som vises som Pågår.
Forsinkelser regnes fra leveransene (`forsinkede`) og vises for seg.

### Tjenester

Referansekunder, casebeskrivelser og salgsmateriell lagres på tjenesten i `intern/data.json`. Kunden i et case vises bare for dem som har tilgang til kunden.

## Sikkerhetskopi

`lib/sikkerhetskopi.ts` kopierer alle registrene hver natt (`/api/cron/sikkerhetskopi`), før første endring hver dag og før hver sammenslåing, import
og gjenoppretting. Opplastede dokumenter kopieres én gang, for en lagret fil endres aldri.

- **I hovedlageret** ligger de siste 60 kopiene. De hjelper mot feilregistrering, men forsvinner hvis lageret slettes.
- **I et eget lager** ligger de siste 120 og alle dokumentene. Opprett et nytt privat Blob-lager i Vercel, helst i et annet prosjekt med få
  brukere, og legg nøkkelen i `SIKKERHETSKOPI_READ_WRITE_TOKEN`. Første natt fylles det opp.

En administrator som er logget inn med Microsoft, kan ta kopi, prøve kopien og sette tilbake registre og dokumenter under Byrået › Administrasjon.
Ingen rute gir nedlasting av kundedata eller kopier samlet. Trengs en fil ut av kopien, hentes den i Vercel av den som har tilgang til lageret.
`npx tsx scripts/sikkerhetskopi-test.ts` prøver hele veien: kopi, tap av hovedlageret og gjenoppretting, byte for byte.

## Miljøvariabler

Settes i Vercel (Settings → Environment Variables). Skriptene i Actions bruker GitHub-secrets med samme navn.

| Variabel | Brukes til |
|---|---|
| `DASHBOARD_PASSWORD` | Felles passord for hele plattformen |
| `DASHBOARD_PASSWORD_PA` | Inngår i nøkkelen til de personlige kodene i WA Public Affairs. Skal ikke slettes eller endres, for da slutter innloggingen med kodene å virke |
| `DASHBOARD_EGNE_PASSORD`, `DASHBOARD_PASSWORD_MARITIM`, `…_KRITISK`, `…_INTERN` | Valgfritt: med `DASHBOARD_EGNE_PASSORD=1` får hvert dashbord sitt eget passord, og man ser bare innhold fra dashbordene man er logget inn på |
| `AUTH_SECRET` | Salt for innloggingen. Byttes den, logges alle ut |
| `SSO_TENANT_ID`, `SSO_KLIENT_ID`, `SSO_KLIENT_HEMMELIGHET` | Innlogging med Microsoft |
| `SSO_ADMINISTRATORER` | Hvem som er administrator. Uten den er ingen det |
| `SSO_BRUKERE`, `SSO_DOMENE`, `SSO_ADRESSE`, `PASSORD_AV` | Valgfritt: avvik i tilgang, domene (wask.no), fast adresse, og sperre for passord |
| `BLOB_READ_WRITE_TOKEN` | Vercel Blob (egne data) |
| `SIKKERHETSKOPI_READ_WRITE_TOKEN` | Eget Blob-lager for sikkerhetskopien. Må være et annet lager enn hovedlageret |
| `ANTHROPIC_API_KEY` | KI-agenten |
| `KI_MAANED_USD`, `KI_KJORING_USD` | Overstyrer KI-grensene (valgfritt) |
| `SUPABASE_URL`, `SUPABASE_SECRET_KEY`, `NEXT_PUBLIC_SUPABASE_*` | Supabase (settes av Vercel-integrasjonen) |
| `LAGRING` | `supabase` flytter egne data fra Blob til Supabase. Uten den brukes Blob |
| `CRON_SECRET` | Vercel sender den med hvert cron-kall. Uten den avviser `/api/cron` alle kall |
| `GITHUB_DISPATCH_TOKEN` | Finkornet GitHub-token som bare kan starte jobber i dette repoet (Actions: lese og skrive) |
| `DOFFIN_API_KEY` | GitHub-secret for norske anbud i WA Maritim og WA Kritisk infrastruktur |

## Lokalt

```bash
npm install
npm run data -- --sektor=maritim   # henter data for ett dashbord (helse, maritim, kritisk eller pa)
```

```bash
echo 'DASHBOARD_PASSWORD=test' > .env.local
echo 'AUTH_SECRET=en-lang-tilfeldig-tekst' >> .env.local
npm run dev                        # http://localhost:3000
```

Bak en proxy: `NODE_USE_ENV_PROXY=1 npm run data`. Uten `BLOB_READ_WRITE_TOKEN` virker ikke kunder, møter og
overvåking lokalt, men resten av dashbordet gjør det.

## Tester

```bash
npx tsc --noEmit                       # typekontroll
npx tsx scripts/radar-kvalitetstest.ts # signaler, saksmodell og selskapskoblinger mot historiske caser
npx tsx scripts/access-test.ts         # Access-modellen i WA Helse
npx tsx scripts/ki-budsjett-test.ts    # KI-budsjettet
npx tsx scripts/intern-test.ts         # kapasitet, sammenslåing, tilgang og nyhetsfilene på plattformen
```

## Design

Dashbordet bruker WA-designsystemet fra nettsiden. `app/tokens.css` er kopiert uendret derfra, og fontene i
`public/fonts/` er DM Sans og Source Serif 4 (SIL Open Font License). Endres merkevaren, kopieres `tokens.css` på nytt.

## Data og personvern

- Ingen kundenotater, kontaktpersoner, møte- eller pitchdata i repoet.
- Offentlige jobbadresser fra Stortinget og publiserte høringsinnspill ligger i dataene, slik kildene publiserer dem.
- Ingen e-postutsendelser, og ingen selskaper kontaktes automatisk.
