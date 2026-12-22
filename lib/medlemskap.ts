// Medlemskap i bransjeorganisasjoner og helseklynger, koblet til selskapsregisteret (org.nr. eller intern id).
import liste from '@/config/helse/medlemskap.json';

export const ORGANISASJONER = liste.organisasjoner;
const PER_SELSKAP = new Map<string, string[]>();
for (const o of ORGANISASJONER) for (const n of o.medlemmer) PER_SELSKAP.set(n, [...(PER_SELSKAP.get(n) || []), o.id]);

export const medlemAv = (nokkel?: string) => (nokkel && PER_SELSKAP.get(nokkel)) || [];
