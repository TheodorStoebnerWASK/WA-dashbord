export interface KildeDef { id: string; navn: string; type?: string; gruppe?: string }
export const KILDER: KildeDef[];
export const KILDER_PER_SEKTOR: Record<'maritim' | 'kritisk' | 'pa', KildeDef[]>;
