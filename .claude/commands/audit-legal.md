---
description: Vérifie qu'aucun littéral légal (taux, seuil, montant) n'existe hors de src/data/ (règle R1)
---

Exécute `npm run audit-legal` et rapporte le résultat.

Si des violations sont trouvées :
1. Pour chaque violation, identifie le paramètre correspondant dans `src/data/legalFR2026.ts`,
   `src/data/growth2026.ts` ou `src/data/countries2026.ts` (l'y ajouter s'il manque, avec
   `// APPROX` + entrée LIMITES.md si la valeur est incertaine).
2. Remplace le littéral par l'import du paramètre.
3. Relance `npm run audit-legal` puis `npm test` jusqu'à zéro violation et tests verts.

N'utilise `audit-legal-ignore` qu'en dernier recours, avec justification en commentaire.
