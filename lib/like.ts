/** Sammenligner to tekster uten at tiden avslører hvor mange tegn som stemmer. */
export function likeTekster(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a), y = new TextEncoder().encode(b);
  let ulik = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) ulik |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return ulik === 0;
}
