/* eslint-disable @typescript-eslint/no-explicit-any */
// Hindrer at TypeScript utleder typen av hele datafilen, som tok flere minutter. Formen står i lib/types.ts.
declare const data: { [felt: string]: any };
export default data;
