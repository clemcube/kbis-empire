// P5 — Valorisation d'entreprise (acte IV) : multiple d'EBITDA avec prime de contrôle /
// décote de minorité, table de multiples sectoriels. Moteur pur (R5/R6). Aucun paramètre
// légal ici : les multiples sont des conventions de MARCHÉ, portées comme DESIGN commenté
// (fourchette 4-8× de la spec) — R1 ne s'applique qu'aux valeurs légales.

// DESIGN — multiples d'EBITDA par archétype (clés de src/data/archetypes.ts), dans la
// fourchette 4-8× de la spec : récurrence des revenus et scalabilité tirent vers le haut
// (SaaS en tête), dépendance au fonds de commerce local ou aux hommes-clés vers le bas.
const MULTIPLES_SECTORIELS: Record<string, number> = {
  'saas-b2b': 8,
  'studio-jeu-video': 7,
  'marketplace-services': 7,
  greentech: 6,
  'e-commerce-niche': 5,
  'agro-bio': 5,
  'atelier-laser': 5,
  'conseil-b2b': 4.5,
  plombier: 4.5,
  boulangerie: 4,
  'salon-coiffure': 4,
  'food-truck': 4,
}

// DESIGN — multiple par défaut pour un archétype hors table : milieu de la fourchette 4-8×.
const MULTIPLE_DEFAUT = 6

/**
 * Valorisation par multiple d'EBITDA : EBITDA × multiple, majorée d'une prime de contrôle
 * (acquisition de la majorité) et/ou minorée d'une décote de minorité, toutes deux en
 * fraction de 1 et optionnelles (défaut 0). DESIGN — plancher à 0 : un EBITDA négatif ne
 * produit pas de valorisation négative, il rend l'entreprise invendable par ce critère
 * (même convention que valorisationSimple d'equity.ts).
 */
export function valorisationEbitda(input: {
  ebitdaAnnuel: number
  multiple: number
  primeControle?: number
  decoteMinoritaire?: number
}): number {
  const prime = input.primeControle ?? 0
  const decote = input.decoteMinoritaire ?? 0
  return Math.max(0, input.ebitdaAnnuel * input.multiple * (1 + prime) * (1 - decote))
}

/** Multiple d'EBITDA sectoriel d'un archétype (table de DESIGN ci-dessus, défaut 6×). */
export function multiplesSectoriels(archetypeId: string): number {
  return MULTIPLES_SECTORIELS[archetypeId] ?? MULTIPLE_DEFAUT
}
