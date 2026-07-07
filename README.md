# KBIS : EMPIRE

> Mois 1 : tu déclares ton auto-entreprise sur le guichet INPI. Mois 300 : ton groupe coté publie
> ses comptes consolidés et l'OCDE vérifie ton taux effectif d'impôt. Entre les deux : l'URSSAF,
> le BFR, un syndicat, trois VC et un journaliste.

Jeu web tycoon par tours, 100 % gratuit à produire, héberger et jouer, où l'on part d'une
**auto-entreprise française** pour finir à la tête d'une **multinationale cotée** — en traversant
les vraies règles juridiques, fiscales et sociales de 2026.

## Principes non négociables

1. **Réalisme légal** : trois fichiers de vérité (`src/data/legalFR2026.ts`, `growth2026.ts`,
   `countries2026.ts`), zéro chiffre légal ailleurs (`npm run audit-legal`).
2. **Le moteur calcule, l'IA raconte** : les personnages (banquier, VC, syndicat, journaliste…)
   sont animés par une IA gratuite (WebLLM par défaut) mais ne produisent jamais un montant légal.
3. **Jouable hors-ligne, sans IA**, sur mobile, en français.
4. **Déterminisme** : même seed ⇒ même empire.

## Démarrage

```bash
npm install
npm test          # golden tests annexe B + unitaires + propriétés
npm run dev       # serveur de développement
npm run build     # typecheck + build production
```

## État

Voir `docs/ETAT.md` (phases P0 → P9) et `LIMITES.md` (approximations assumées).

## Licence

MIT — projet open source, hébergé gratuitement sur GitHub Pages.
