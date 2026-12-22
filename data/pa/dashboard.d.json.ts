/* eslint-disable @typescript-eslint/no-explicit-any */
// Hindrer at TypeScript utleder typen av hele datafilen, som tok flere minutter. Formen står i lib/types.ts.
declare const data: { meta: any; taksonomi: any; [felt: string]: any };
export default data;
