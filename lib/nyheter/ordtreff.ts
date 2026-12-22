// Rask utgave av sektorordene i klassifiseringen (scripts/lib/klassifiser.mjs), med samme skrivemåte:
// «ord» treffer starten av et ord, «*ord» hvor som helst, «ord\b» hele ordet. Vanlige ord slås opp direkte.
const GRENSE = '(?:(?<![\\p{L}\\d])(?=[\\p{L}\\d])|(?<=[\\p{L}\\d])(?![\\p{L}\\d]))';
const REN = /^[\p{L}\d -]+$/u;

export function lagOrdtreff(ord: string[]): (tekst: string) => Set<string> {
  const starter: string[] = [], inni: string[] = [], hele: string[] = [], uttrykk: { o: string; rx: RegExp }[] = [];
  for (const o of ord) {
    const l = o.toLowerCase();
    if (REN.test(l)) starter.push(l);
    else if (l.startsWith('*') && REN.test(l.slice(1))) inni.push(l.slice(1));
    else if (/^(\\b)?[^\\]+\\b$/.test(l) && REN.test(l.replace(/\\b/g, ''))) hele.push(l.replace(/\\b/g, ''));
    else uttrykk.push({ o: l, rx: new RegExp((o.startsWith('*') ? o.slice(1) : o.startsWith('\\b') ? o : '\\b' + o).replaceAll('\\b', GRENSE), 'iu') });
  }
  return (tekst) => {
    const ut = new Set<string>();
    // Alt som ikke er bokstav eller tall blir ordskille, så « ord» er et treff på starten av et ord
    const t = ` ${tekst.replace(/[^\p{L}\d]/gu, ' ')} `;
    for (const o of starter) if (t.includes(` ${o.replace(/-/g, ' ')}`)) ut.add(o);
    for (const o of inni) if (tekst.includes(o)) ut.add(o);
    for (const o of hele) if (t.includes(` ${o.replace(/-/g, ' ')} `)) ut.add(o);
    for (const x of uttrykk) if (x.rx.test(tekst)) ut.add(x.o);
    // «havn», «havne» og «havner» i samme tekst er ett treff
    const l = [...ut];
    return new Set(l.filter((o) => !l.some((x) => x !== o && x.length > o.length && x.includes(o))));
  };
}
