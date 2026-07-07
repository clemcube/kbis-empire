# ÉTAT DU PROJET — KBIS : EMPIRE

Dernière mise à jour : 2026-07-07 — démarrage P0/P1.

## Phases

- [ ] **P0** Scaffold (Vite/TS strict/Vitest/Tailwind, CI Pages, agents, /audit-legal) — en cours
- [ ] **P1** Moteur fiscal/social FR : legalFR2026.ts + engine/fiscal|social + golden T1-T10 — en cours
- [ ] P2 Simulation actes I-II (marché, concurrents heuristiques, tréso/BFR, saves IndexedDB)
- [ ] P3 Phase 0 + simulateur de statut + cockpit jouable (mode Sprint finissable)
- [ ] P4 Acte III (seuils sociaux, participation, NAO, délégation, CAC, export UE)
- [ ] P5 Acte IV (holding, intégration fiscale, M&A, LBO, consolidation)
- [ ] P6 Acte V (9 pays, prix de transfert, change, Pilier 2, CBAM, IPO, worker)
- [ ] P7 Couche IA (providers + 11 personas + garde-fous Zod)
- [ ] P8 Contenu (200+ événements, codex, achievements, tutoriel) + DA + PWA
- [ ] P9 Équilibrage (/simulate 100), Lighthouse ≥ 90, déploiement

## Notes de séquencement

- Les commandes `/simulate` et `/balance-report` seront créées avec P2 (elles nécessitent le
  turnResolver headless) — seul `/audit-legal` existe dès P0, entièrement fonctionnel.
- Aucune UI de jeu avant golden tests verts (R5) : `src/App.tsx` est un écran d'attente.

## Deltas

(chaque phase ajoute son delta ici)
