// Nøkkelen som signerer innloggingen. AUTH_SECRET skal være satt i Vercel. Mangler den, brukes en annen hemmelighet som bare
// finnes på serveren, aldri en fast verdi: koden er offentlig, og med en kjent nøkkel kunne kapselen gjettes utenom sperren.
// Skrevet ut for hver variabel, så de også leses riktig i middleware.
export const hemmelighet = (): string =>
  process.env.AUTH_SECRET || process.env.CRON_SECRET || process.env.BLOB_READ_WRITE_TOKEN || (process.env.NODE_ENV === 'production' ? '' : 'bare-lokalt');
