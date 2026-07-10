# KBIS : EMPIRE

> Mois 1 : tu déclares ton auto-entreprise sur le guichet INPI. Mois 300 : ton groupe coté publie
> ses comptes consolidés et l'OCDE vérifie ton taux effectif d'impôt. Entre les deux : l'URSSAF,
> le BFR, un syndicat, trois VC et un journaliste.

Jeu web tycoon par tours, 100 % gratuit à produire, héberger et jouer, où l'on part d'une
**auto-entreprise française** pour finir à la tête d'une **multinationale cotée** — en traversant
les vraies règles juridiques, fiscales et sociales de 2026.

**Version 1.0.0 — le jeu est terminé** : 5 actes jouables, 2 modes (Sprint 60 mois scoré /
Empire libre), 3 difficultés, 12 archétypes d'entreprise, 206 événements, 33 succès, tutoriel,
codex pédagogique « Permis d'entreprendre », PWA jouable hors-ligne.

## Principes non négociables

1. **Réalisme légal** : trois fichiers de vérité (`src/data/legalFR2026.ts`, `growth2026.ts`,
   `countries2026.ts`), zéro chiffre légal ailleurs (`npm run audit-legal` le garantit en CI).
2. **Le moteur calcule, l'IA raconte** : les personnages (banquier, VC, syndicat, journaliste…)
   sont animés par une IA gratuite (WebLLM en local, ou Groq/Gemini/OpenRouter/Ollama sur clé
   personnelle) mais ne produisent jamais un montant légal — toute issue de négociation est
   re-bornée par le moteur. Sans IA : fallback déterministe à base de règles, le jeu est complet.
3. **Jouable hors-ligne, sans IA**, sur mobile, en français.
4. **Déterminisme** : même seed ⇒ même empire (RNG seedé partout, testé octet à octet).

## Le jeu, en captures textuelles

**Le guichet (actes I-II)** — une bannette de courriers administratifs au ton pince-sans-rire,
un parapheur de déclarations pré-remplies (URSSAF, CA3, acomptes IS, CFE, DSN…) où *déclarer
n'est pas payer* : la signature seule arme l'échéance, l'oubli déclenche l'escalade réelle
(pénalité, relance, mise en demeure, taxation d'office). Un bouton massif : FIN DU MOIS.

**La direction (acte III)** — organigramme de directeurs, politiques de délégation, NAO avec un
délégué syndical dont les revendications sont bornées par le moteur, participation légale,
seuils sociaux 11/20/50/250, première levée de fonds et cap table.

**Le groupe (acte IV)** — holding, pipeline M&A (due diligence, earn-out, garantie
d'actif-passif), LBO à covenant testé chaque clôture, intégration fiscale, consolidation,
et le dépôt de bilan comme décision jouable.

**Le monde (acte V)** — vignettes-pays façon Cerfa : 9 juridictions, change seedé, retenues à
la source, prix de transfert, Pilier 2 OCDE, CBAM, IPO sur Euronext… et une OPA hostile en
guise de boss final.

## Démarrage

```bash
npm install
npm run dev       # serveur de développement
npm test          # 1 519 tests : goldens annexe B (T1-T22) + unitaires + propriétés fast-check
npm run build     # typecheck strict + build production (PWA)
```

Autres portes : `npm run audit-legal` (aucun littéral légal hors `src/data/`),
`npm run verifier-dist` (dist autonome), `npm run bench` (< 200 ms/tour à l'acte V),
`npm run simulate` / `npm run balance-report` (campagnes d'équilibrage headless).

## État

Projet terminé (P0 → P9) — voir `docs/ETAT.md` (journal des phases et « Reste à faire au
déploiement »), `LIMITES.md` (approximations assumées, toutes documentées) et `CHANGELOG.md`.

## Crédits

Conçu et développé par Clément, **construit avec Claude** (Anthropic — Claude Code et ses
sous-agents studio : fiscal-fr, fiscal-groupe, eco-designer, game-designer, lead-dev, da-ui,
auteur-events, qa, balance-bot, devops). Les règles fiscales et sociales simulées sont celles
de la France 2026 telles que documentées dans les fichiers de vérité — le jeu est un outil
pédagogique, pas un conseil fiscal.

## Licence

MIT — projet open source, hébergé gratuitement sur GitHub Pages.
