# DA-LISIBILITE.md — Charte de confort visuel et de profondeur

> Directive (2026-07-10) : « le jeu fait mal aux yeux ». Diagnostic, prescription, et verdict 3D.
> La DA « paperasse française gamifiée » est conservée — c'est son exécution qui est corrigée :
> l'identité vient du tampon, des cadres Cerfa et du ton, pas de la dureté des contrastes.

## 1. Diagnostic (pourquoi ça fatigue)

1. **Halation en mode sombre** : texte `#F2F1EC` (≈ blanc) sur `#0E0E14` (≈ noir) ≈ 17:1.
   Au-delà de ~14:1, le texte clair « bave » sur fond sombre (halation) — fatigue rapide.
   Il faut du contraste AA/AAA, pas du contraste maximal.
2. **Bruit de traits** : chaque `Carte` = bordure 2px + libellé souligné pointillé + badge de
   coin bordé. La hiérarchie repose à 100 % sur des lignes → l'œil balaie un quadrillage.
3. **Accents non adaptés au sombre** : Marianne `#000091` et tampon `#E1000F` sont calibrés
   pour le papier. Sur fond nuit, le bleu disparaît et le rouge vibre.
4. **Micro-typographie dense** : beaucoup de `text-sm`/`text-xs`, petites capitales espacées
   `0.08em` partout, interlignage par défaut — la texture du texte est fatigante en lecture longue.

## 2. Prescription (les principes, école lisibilité Nintendo)

- **P1 — Un focal par écran.** Le regard doit savoir où aller : le pli à traiter, le bouton
  FIN DU MOIS. Tout le reste recule (bordures adoucies, sous-titres calmés).
- **P2 — La hiérarchie par l'élévation, plus par la bordure.** Les cartes deviennent des
  feuilles posées sur le bureau : ombre douce + bordure 1px discrète. Le trait recule, le
  contenu avance.
- **P3 — Contraste plafonné.** Sombre : texte `#D9D7D0` sur fond `#14141b`, cartes `#1e1e28`
  (~11:1 — AAA sans halation). Clair : carte `#FFFEF9` (blanc chaud) sur papier, traits allégés.
- **P4 — Accents par mode.** En sombre : Marianne → `#8f8fff`, tampon → `#ff5a5f`,
  valide → `#4cc47e`, surligneur inchangé. Le rouge est réservé aux VRAIES alertes.
- **P5 — Respiration.** `line-height` 1.55, petites capitales à `0.05em`, corps par défaut
  jamais sous 14px pour du texte de lecture.
- **P6 — Le mouvement au service du sens.** Le tampon frappe, le pli se soulève — rien d'autre
  ne bouge. `prefers-reduced-motion` coupe tout (déjà en place).

## 3. Verdict 3D (demandé : « si cela ne consomme pas trop »)

**Non à la 3D WebGL, oui à la profondeur papier CSS.**

- Une vraie 3D (three.js/WebGL) coûterait : **+600 kB** de bundle (Lighthouse ≥ 90 mobile
  intenable, budget spec), batterie mobile, accessibilité dégradée, et surtout **ne sert pas
  le gameplay** : KBIS est un jeu de dossiers et de décisions — sa « caméra » est un bureau,
  pas un espace. Les tycoons 3D (Two Point Hospital…) sont 3D parce que leur ESPACE est le
  jeu ; ici c'est le PAPIER.
- À la place, la **profondeur papier** en CSS 3D natif (0 Ko de dépendance, composité GPU) :
  1. Cartes = feuilles avec ombre portée douce (fait dans ce lot).
  2. Plis de la bannette qui se **soulèvent** au survol/focus (`translateY` + ombre qui grandit).
  3. Tampon qui frappe avec perspective (déjà animé — accentuer l'écrasement).
  4. Parapheur en **pile de dossiers** (léger décalé des feuilles sous la première).
  5. Carte du monde acte V : relief isométrique léger en SVG (pas de globe).
  Le tout coupé par `prefers-reduced-motion`.

## 4. Réalisé dans ce lot (jetons — src/index.css + Carte.tsx)

- Mode sombre recalibré : fond `#14141b`, carte `#1e1e28`, texte `#d9d7d0`, traits `#3f3f4c`.
- Accents remappés en sombre (`.dark` rescope `--color-marianne/tampon/valide`).
- Mode clair : carte `#fffef9`, traits `#9a9aa4` (reculent), ombre douce translucide.
- `Carte` : bordure 2px → 1px + ombre feuille `--ombre-douce`, badge de coin apaisé.
- Corps : `line-height` 1.55 ; petites capitales `0.08em` → `0.05em`.

## 5. Backlog du pass complet (lot DA, après P6 — à exécuter par da-ui)

- Audit écran par écran du focal (P1) : wizard, cockpit (5 cadres), Direction, Groupe, Monde, FinDeRun.
- Plis qui se soulèvent + pile du parapheur (profondeur papier §3.2/3.4).
- Rouge réservé aux alertes réelles : recenser les usages de `tampon` et rétrograder les décoratifs.
- Densité : les cadres secondaires du cockpit se replient (`<details>` stylé) sous 768px ET au-delà.
- Tailles : bannir `text-xs` du texte de lecture (le garder pour les badges).
- Vérifier chaque paire fond/texte au contraste AA — et au PLAFOND de 14:1 en sombre.
- Capture avant/après par écran dans le rapport du lot.
