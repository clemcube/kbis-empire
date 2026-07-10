// ÉVÉNEMENTS DES ACTES I-II — courriers, Cerfa et dépêches, ton administratif pince-sans-rire.
// Fichier de DONNÉES : les montants d'effets sont des paramètres de design (règle R1) ;
// toute valeur LÉGALE est référencée depuis LEGAL_FR_2026, jamais recopiée en dur.
// Le pool montera à 200+ en P8 — les ids sont STABLES et ne doivent jamais être renommés.

import { LEGAL_FR_2026 } from './legalFR2026'
import { GROWTH_2026 } from './growth2026'
import { COUNTRIES_2026, FX_2026, INTL_2026 } from './countries2026'
import type { EvenementDef } from '../engine/events/eventEngine'

// ————————————————————————————————— Paramètres de design du tirage —————————————————————————————————

/** Distribution du nombre d'événements tirés par mois (le reste de la masse → deux événements). */
export const TIRAGE_EVENEMENTS = {
  /** P2 — acte dérivé de l'effectif : < 10 salariés → acte 1, sinon acte 2. */
  seuilEffectifActe2: 10,
  /** P4 — acte 3 à partir de 50 salariés (aligné sur le seuil social GROWTH_2026.seuils.s50). */
  seuilEffectifActe3: 50,
  /** P5 — acte 4 (fallback effectif) à partir de 250 salariés (aligné ETI, GROWTH_2026.seuils.s250) — l'acte RÉEL vient de sim/acte.ts. */
  seuilEffectifActe4: 250,
  /** P8 — acte 5 (fallback effectif) à partir de 1 000 salariés — DESIGN aligné sur le jalon
   * s1000 et le critère d'effectif CSRD (GROWTH_2026.seuils.csrd.employes) ; l'acte V RÉEL
   * (entrée par filiale hors-UE ou IPO) sera dérivé par sim/acte.ts au lot d'intégration P6. */
  seuilEffectifActe5: 1000,
  probaZero: 0.45,
  probaUn: 0.4,
  maxParMois: 2,
} as const

// Les ids de tags.archetypes sont les clés RÉELLES de ARCHETYPES (src/data/archetypes.ts) —
// cohérence garantie par tests/data/coherence.test.ts.

const GRATIFICATION_STAGE_MENSUELLE = LEGAL_FR_2026.salaries.gratificationStageMensuelle

// Design — nombre de factures estimées non conformes le premier mois de la réforme
// (l'amende unitaire, elle, vient de LEGAL_FR_2026.tva.facturationElectronique).
const FACTURES_NON_CONFORMES_ESTIMEES = 6

const FACTURATION_ELECTRONIQUE = LEGAL_FR_2026.tva.facturationElectronique
const TAXE_COLIS = LEGAL_FR_2026.taxePetitsColis

// ————————————————————————————————— Pool actes I-II —————————————————————————————————

export const EVENTS_ACTES_1_2: EvenementDef[] = [
  // ————— Administrations, contrôles & tentations —————
  {
    id: 'ctrl-urssaf',
    titre: `Avis de contrôle URSSAF`,
    expediteur: `URSSAF — Direction du contrôle et du recouvrement`,
    corps: `Madame, Monsieur, en application des articles R. 243-59 et suivants du code de la sécurité sociale, un inspecteur du recouvrement se présentera dans vos locaux afin de vérifier l'application de la législation sociale. Vous voudrez bien tenir à sa disposition l'intégralité de vos documents comptables et sociaux, classés par ordre chronologique. L'URSSAF vous remercie de votre coopération.`,
    tags: { actes: [1, 2] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Préparer les classeurs et accueillir l'inspecteur avec du café`,
        effets: [{ type: 'CONTROLE_URSSAF' }],
      },
      {
        libelle: `Égarer opportunément certaines pièces`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -5 },
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'CONTROLE_URSSAF' },
        ],
      },
    ],
  },
  {
    id: 'ctrl-fiscal',
    titre: `Avis de vérification de comptabilité`,
    expediteur: `DGFiP — Service de contrôle fiscal`,
    corps: `Madame, Monsieur, nous vous informons qu'une vérification de comptabilité sera engagée à l'égard de votre entreprise, conformément aux dispositions du livre des procédures fiscales. Vous disposez de la faculté de vous faire assister du conseil de votre choix. La Direction générale des Finances publiques vous remercie de votre coopération.`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Accueillir le vérificateur, expert-comptable à vos côtés`,
        effets: [
          { type: 'DEPENSE', libelle: `Honoraires d'assistance au contrôle fiscal`, montant: 600 },
          { type: 'CONTROLE_FISCAL' },
        ],
      },
      {
        libelle: `Y aller seul, en toute confiance`,
        effets: [{ type: 'ENERGIE_DELTA', delta: -3 }, { type: 'CONTROLE_FISCAL' }],
      },
    ],
  },
  {
    id: 'facturation-electronique',
    titre: `Généralisation de la facturation électronique`,
    expediteur: `DGFiP — Mission facturation électronique`,
    corps: `Madame, Monsieur, à compter du 1er septembre 2026, toute entreprise établie en France doit être en mesure de recevoir des factures électroniques via une plateforme agréée. Le défaut de conformité est passible d'une amende de ${FACTURATION_ELECTRONIQUE.amendeParFacture} € par facture, dans la limite de ${FACTURATION_ELECTRONIQUE.plafondAmendeAnnuel} € par an. La Direction générale des Finances publiques vous remercie de votre coopération.`,
    tags: { actes: [1, 2], dateExacte: '2026-09' },
    poids: 1,
    unique: true,
    negatif: true,
    choix: [
      {
        libelle: `Souscrire à une plateforme de dématérialisation partenaire`,
        effets: [
          { type: 'DEPENSE', libelle: `Abonnement plateforme de dématérialisation`, montant: 240 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Attendre que ça se tasse, comme pour le prélèvement à la source`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -5 },
          {
            type: 'DEPENSE',
            libelle: `Amendes — factures électroniques non conformes`,
            montant: FACTURATION_ELECTRONIQUE.amendeParFacture * FACTURES_NON_CONFORMES_ESTIMEES,
          },
        ],
      },
    ],
  },
  {
    id: 'denonciation-concurrent',
    titre: `Signalement reçu par nos services`,
    expediteur: `DGFiP — Cellule de traitement des signalements`,
    corps: `Madame, Monsieur, nos services ont été rendus destinataires d'un signalement émanant d'un tiers, portant sur des pratiques dont la régularité mériterait, selon son auteur, un examen attentif. Sans préjuger de la sincérité dudit tiers, qui exerce semble-t-il la même activité que vous à moins de quatre cents mètres, une vérification sera diligentée. La Direction générale des Finances publiques vous remercie de votre coopération.`,
    tags: { actes: [1, 2], scoreLegaliteMax: 70 },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Laisser la procédure suivre son cours`, effets: [{ type: 'CONTROLE_FISCAL' }] },
      {
        libelle: `Mandater un avocat fiscaliste et remettre le dossier au propre`,
        effets: [
          { type: 'DEPENSE', libelle: `Honoraires d'avocat fiscaliste`, montant: 1200 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'CONTROLE_FISCAL' },
        ],
      },
    ],
  },
  {
    id: 'client-au-black',
    titre: `Une proposition « qui arrange tout le monde »`,
    expediteur: `Un client pragmatique, rencontré sur le terrain`,
    corps: `Le client examine votre devis, hoche la tête, puis propose « un arrangement » : règlement en espèces, sans facture, « comme ça tout le monde y gagne ». Il précise que son cousin procède toujours ainsi et n'a jamais eu d'ennuis. Le cousin n'a pas laissé de coordonnées.`,
    tags: { actes: [1, 2] },
    poids: 8,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Accepter l'enveloppe`,
        effets: [
          { type: 'CA_DISSIMULE', montant: 900 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -8 },
        ],
      },
      {
        libelle: `Refuser et établir une facture en bonne et due forme`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
    ],
  },
  {
    id: 'ami-comptable-tva',
    titre: `Le conseil fiscal du repas de famille`,
    expediteur: `Votre beau-frère, conseiller fiscal non diplômé`,
    corps: `Au dessert, votre beau-frère explique qu'il « suffit de décaler un peu la TVA » pour améliorer la trésorerie, et que « tout le monde fait ça ». Il cite l'exemple d'un ami dont l'entreprise s'est d'ailleurs, précise-t-il plus tard, arrêtée en 2023 pour des raisons indépendantes de sa volonté.`,
    tags: { actes: [1, 2], regimesTVA: ['REEL_SIMPLIFIE', 'REEL_NORMAL'] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Suivre le conseil familial`,
        effets: [
          { type: 'TRESO_DELTA', montant: 1200 },
          { type: 'TVA_ELUDEE', montant: 1200 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -8 },
        ],
      },
      {
        libelle: `Resservir du gratin et changer de sujet`,
        effets: [{ type: 'SCORE_LEGALITE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'courrier-registre-arnaque',
    titre: `Facture d'inscription au « Registre Central du Commerce »`,
    expediteur: `« Registre Central du Commerce et de l'Activité » — boîte postale à l'étranger`,
    corps: `Vous êtes invité à régler sous huitaine la somme de 297 € au titre de votre « inscription annuelle obligatoire » au Registre Central du Commerce et de l'Activité. Le document, orné d'une Marianne légèrement floue, précise en corps 6 qu'il s'agit d'une offre commerciale sans caractère obligatoire.`,
    tags: { actes: [1, 2] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Payer pour être tranquille`,
        effets: [{ type: 'DEPENSE', libelle: `Inscription à un registre dépourvu d'existence légale`, montant: 297 }],
      },
      {
        libelle: `Recycler le courrier avec les papiers gras`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'enquete-insee',
    titre: `Enquête statistique obligatoire`,
    expediteur: `INSEE — Direction des statistiques d'entreprises`,
    corps: `Madame, Monsieur, votre entreprise a été sélectionnée pour l'enquête annuelle sur l'activité des petites unités légales. Votre réponse est obligatoire en vertu de la loi n° 51-711 du 7 juin 1951 ; l'absence de réponse est passible d'une amende. L'INSEE vous remercie de votre précieuse contribution à la statistique publique.`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Remplir consciencieusement les quatorze rubriques`, effets: [{ type: 'ENERGIE_DELTA', delta: -4 }] },
      { libelle: `Classer verticalement`, effets: [{ type: 'SCORE_LEGALITE_DELTA', delta: -2 }] },
    ],
  },
  {
    id: 'remboursement-credit-impot',
    titre: `Excédent de versement constaté en votre faveur`,
    expediteur: `DGFiP — Service des impôts des entreprises`,
    corps: `Madame, Monsieur, après instruction de votre dossier, il apparaît qu'un excédent de versement a été constaté en votre faveur. Le remboursement interviendra sur le compte bancaire connu de nos services, sans démarche de votre part — situation suffisamment rare pour être notifiée par courrier dédié. La Direction générale des Finances publiques vous remercie de votre coopération.`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      { libelle: `Encaisser sans poser de questions`, effets: [{ type: 'TRESO_DELTA_PCT_CA_ANNUEL', pct: 0.01 }] },
      {
        libelle: `Vérifier trois fois, puis encaisser`,
        effets: [
          { type: 'TRESO_DELTA_PCT_CA_ANNUEL', pct: 0.01 },
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
        ],
      },
    ],
  },
  {
    id: 'attestation-vigilance',
    titre: `Pièce manquante : attestation de vigilance`,
    expediteur: `Service achats d'un donneur d'ordre important`,
    corps: `Dans le cadre de son processus de référencement fournisseurs, notre service achats vous prie de bien vouloir transmettre votre attestation de vigilance URSSAF de moins de six mois, faute de quoi votre dossier sera classé sans suite. Le contrat, lui, attend votre pièce jointe.`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Télécharger l'attestation — vous êtes à jour`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 3 },
        ],
      },
      {
        libelle: `Retoucher un vieux PDF qui fera l'affaire`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -10 },
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 3 },
        ],
      },
    ],
  },
  {
    id: 'rgpd-mise-en-conformite',
    titre: `Rappel de vos obligations « Informatique et libertés »`,
    expediteur: `CNIL — Campagne de sensibilisation des TPE-PME`,
    corps: `La CNIL vous rappelle que tout organisme traitant des données personnelles doit tenir un registre des traitements et informer ses clients de leurs droits. Le guide joint, intitulé « Le RGPD en toute sérénité », compte quatre-vingt-quatre pages.`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Se mettre en conformité avec méthode`,
        effets: [
          { type: 'DEPENSE', libelle: `Mise en conformité RGPD`, montant: 350 },
          { type: 'ENERGIE_DELTA', delta: -3 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Copier-coller une politique de confidentialité trouvée en ligne`,
        effets: [{ type: 'SCORE_LEGALITE_DELTA', delta: -3 }],
      },
    ],
  },

  // ————— Clients & marché —————
  {
    id: 'client-mauvais-payeur',
    titre: `Votre facture est « en cours de circuit de validation »`,
    expediteur: `Service comptabilité de votre plus gros client`,
    corps: `Nous accusons réception de votre facture, actuellement en cours de circuit de validation. Le circuit comporte plusieurs étapes, dont certaines sont elles-mêmes en cours de validation. Aucune date prévisionnelle de règlement ne peut vous être communiquée à ce stade.`,
    tags: { actes: [1, 2] },
    poids: 9,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Attendre en relisant les conditions générales`,
        effets: [{ type: 'CLIENT_RETARD', ratioFactures: 0.4, joursRetard: 30 }],
      },
      {
        libelle: `Envoyer une relance ferme, pénalités à l'appui`,
        effets: [
          { type: 'CLIENT_RETARD', ratioFactures: 0.2, joursRetard: 30 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
    ],
  },
  {
    id: 'grand-compte-60-jours',
    titre: `Évolution de notre politique fournisseurs`,
    expediteur: `Direction des achats groupe`,
    corps: `Nous vous informons que notre politique fournisseurs évolue : l'ensemble des règlements sera désormais effectué à soixante jours fin de mois, calendrier que notre direction financière qualifie d'« optimisé ». Nous vous remercions de votre compréhension, qui n'est pas optionnelle.`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `S'incliner`, effets: [{ type: 'CLIENT_RETARD', ratioFactures: 0.5, joursRetard: 60 }] },
      {
        libelle: `Négocier un acompte à la commande`,
        effets: [
          { type: 'CLIENT_RETARD', ratioFactures: 0.3, joursRetard: 60 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
    ],
  },
  {
    id: 'avis-google-positif',
    titre: `Nouvel avis 5 étoiles sur votre fiche`,
    expediteur: `Google Business Profile — notification automatique`,
    corps: `Un nouvel avis 5 étoiles vient d'être publié sur votre fiche : « Équipe formidable, travail impeccable, je recommande les yeux fermés. » L'algorithme, sensible à l'enthousiasme, améliore votre visibilité locale.`,
    tags: { actes: [1, 2] },
    poids: 8,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Répondre avec une gratitude mesurée`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.3 },
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 2 },
        ],
      },
      {
        libelle: `Encadrer la capture d'écran au-dessus du bureau`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.2 },
          { type: 'ENERGIE_DELTA', delta: 2 },
        ],
      },
    ],
  },
  {
    id: 'avis-google-negatif',
    titre: `Nouvel avis 1 étoile sur votre fiche`,
    expediteur: `Google Business Profile — notification automatique`,
    corps: `Un avis 1 étoile vient d'être publié : « Très déçu. Je ne recommande pas. » Le profil de l'auteur comporte deux autres avis, tous deux négatifs, dont un visant une préfecture. L'algorithme, hélas, ne juge pas la vraisemblance.`,
    tags: { actes: [1, 2] },
    poids: 8,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Répondre avec un calme olympien`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.1 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Acheter vingt faux avis positifs`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.1 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -6 },
        ],
      },
      {
        libelle: `Répondre à chaud à 23 h 47`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.4 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'article-presse-locale',
    titre: `Demande d'interview — série d'été`,
    expediteur: `La rédaction du quotidien départemental`,
    corps: `Notre journal prépare une série d'été sur « celles et ceux qui font vivre le territoire » et souhaiterait vous consacrer un portrait, photo à l'appui. Le photographe est disponible mardi, de préférence avant la pluie.`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Accorder l'interview`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.4 },
          { type: 'DEMANDE_MULT', facteur: 1.1, moisDuree: 3 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      { libelle: `Décliner modestement`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },
  {
    id: 'salon-professionnel',
    titre: `Invitation — salon régional des entreprises`,
    expediteur: `Comité d'organisation du salon régional des entreprises`,
    corps: `Le salon régional ouvrira ses portes le mois prochain au parc des expositions, hall B, entre le stand de la mutuelle et la machine à café. Les exposants de l'an passé déclarent, dans notre enquête de satisfaction, un taux de recommandation de 87 %, chiffre que nous imprimons en gros.`,
    tags: { actes: [1, 2] },
    poids: 6,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Réserver un stand`,
        effets: [
          { type: 'DEPENSE', libelle: `Stand au salon professionnel régional`, montant: 900 },
          { type: 'DEMANDE_MULT', facteur: 1.12, moisDuree: 4 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Arpenter les allées en badge visiteur`,
        effets: [
          { type: 'DEPENSE', libelle: `Entrée visiteur au salon professionnel`, montant: 45 },
          { type: 'DEMANDE_MULT', facteur: 1.03, moisDuree: 2 },
        ],
      },
      { libelle: `Rester au bureau`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },
  {
    id: 'bouche-a-oreille',
    titre: `Recommandation en chaîne`,
    expediteur: `Un client enthousiaste, en copie de tout son carnet d'adresses`,
    corps: `Un client conquis vous a chaudement recommandé auprès de son réseau, de sa belle-famille et d'un groupe de discussion dont l'objet initial était le covoiturage. Les demandes de renseignements affluent.`,
    tags: { actes: [1, 2] },
    poids: 7,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Offrir un geste commercial au prescripteur`,
        effets: [
          { type: 'DEPENSE', libelle: `Geste commercial de remerciement`, montant: 60 },
          { type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 3 },
        ],
      },
      { libelle: `Laisser la magie opérer`, effets: [{ type: 'DEMANDE_MULT', facteur: 1.08, moisDuree: 2 }] },
    ],
  },
  {
    id: 'client-exigeant-remise',
    titre: `« Très intéressé », sous conditions`,
    expediteur: `Un prospect important, calculette en main`,
    corps: `Le prospect se déclare « très intéressé » par votre offre, sous réserve d'une remise de 20 %, d'un délai raccourci et d'un interlocuteur joignable le dimanche. Il précise que votre concurrent, lui, a déjà dit oui — information invérifiable.`,
    tags: { actes: [1, 2] },
    poids: 6,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Accorder la remise`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 3 },
          { type: 'COUT_MULT', facteur: 1.08, moisDuree: 3 },
        ],
      },
      {
        libelle: `Refuser poliment en valorisant la qualité`,
        effets: [{ type: 'REPUTATION_DELTA', delta: 0.1 }],
      },
    ],
  },
  {
    id: 'cadeau-client',
    titre: `Panier garni et mot manuscrit`,
    expediteur: `Un client reconnaissant`,
    corps: `Un client satisfait dépose à votre attention un panier garni accompagné d'un mot manuscrit : « Merci pour tout, vous m'avez sauvé la mise. » Le saucisson est de qualité supérieure ; le mot, davantage encore.`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      { libelle: `Accepter avec émotion`, effets: [{ type: 'ENERGIE_DELTA', delta: 6 }] },
      {
        libelle: `Partager avec l'équipe`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: 4 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
        ],
      },
    ],
  },
  {
    id: 'influenceur-local',
    titre: `Proposition de partenariat rémunéré`,
    expediteur: `Créateur de contenu local — 12 400 abonnés`,
    corps: `Un créateur de contenu suivi par 12 400 abonnés propose de « mettre en avant votre univers » moyennant rémunération ou, à défaut, un défraiement en nature. Son dernier partenariat concernait une pizzeria, dont la file d'attente fait désormais le tour du rond-point.`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Signer le partenariat`,
        effets: [
          { type: 'DEPENSE', libelle: `Partenariat créateur de contenu`, montant: 400 },
          { type: 'DEMANDE_MULT', facteur: 1.1, moisDuree: 2 },
        ],
      },
      {
        libelle: `Proposer un échange en nature`,
        effets: [
          { type: 'DEPENSE', libelle: `Dotation produit — partenariat`, montant: 80 },
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 2 },
        ],
      },
      { libelle: `Décliner l'aventure`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },
  {
    id: 'concurrent-casse-prix',
    titre: `Un nouvel entrant aux tarifs « agressifs »`,
    expediteur: `La rumeur du marché`,
    corps: `Un nouvel acteur vient de s'installer avec une politique tarifaire que la chambre consulaire qualifie pudiquement d'« agressive ». Ses prix défient toute concurrence, et accessoirement toute rentabilité ; en attendant, une partie de votre clientèle est allée voir.`,
    tags: { actes: [1, 2] },
    poids: 7,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Tenir vos prix et votre qualité`, effets: [{ type: 'DEMANDE_MULT', facteur: 0.9, moisDuree: 3 }] },
      {
        libelle: `Riposter par une promotion`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 3 },
          { type: 'COUT_MULT', facteur: 1.05, moisDuree: 3 },
        ],
      },
    ],
  },
  {
    id: 'concurrent-ferme',
    titre: `Liquidation judiciaire de votre concurrent direct`,
    expediteur: `Greffe du tribunal de commerce — publication BODACC`,
    corps: `Le BODACC publie ce jour la liquidation judiciaire de votre concurrent le plus direct. Sa clientèle, subitement disponible, erre à la recherche d'un nouveau fournisseur ; certains poussent déjà votre porte en demandant « si c'est pareil qu'en face ».`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      { libelle: `Accueillir cette clientèle avec tact`, effets: [{ type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 4 }] },
      {
        libelle: `Racheter son matériel à la barre`,
        effets: [
          { type: 'DEPENSE', libelle: `Rachat de matériel à la barre du tribunal`, montant: 1500 },
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 4 },
        ],
      },
    ],
  },
  {
    id: 'marche-noel',
    titre: `Attribution d'un chalet au marché de Noël`,
    expediteur: `Mairie — Service des festivités et de l'occupation du domaine public`,
    corps: `La commune vous propose un chalet au marché de Noël, emplacement n° 12, entre le vin chaud et la tombola des pompiers. La redevance d'occupation du domaine public est due même en cas de blizzard, la magie de Noël ne s'étendant pas aux finances communales.`,
    tags: { actes: [1, 2], archetypes: ['food-truck', 'boulangerie', 'e-commerce-niche'], dateExacte: '2026-12' },
    poids: 1,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Réserver le chalet n° 12`,
        effets: [
          { type: 'DEPENSE', libelle: `Redevance chalet — marché de Noël`, montant: 350 },
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 1 },
        ],
      },
      { libelle: `Décliner l'invitation féerique`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },

  // ————— Opérations, locaux & fournisseurs —————
  {
    id: 'panne-equipement',
    titre: `Défaillance de votre équipement principal`,
    expediteur: `Votre équipement principal, par un claquement sec`,
    corps: `Votre principal outil de production vient d'émettre un claquement sec suivi d'un silence définitif. Le technicien consulté par téléphone évoque, dans l'ordre : « la pièce qui lâche toujours », un délai indéterminé et un devis « qui va piquer ».`,
    tags: { actes: [1, 2] },
    poids: 8,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Réparation en urgence`,
        effets: [
          { type: 'DEPENSE', libelle: `Réparation d'urgence de l'équipement`, montant: 800 },
          { type: 'CAPACITE_MULT', facteur: 0.85, moisDuree: 1 },
        ],
      },
      {
        libelle: `Remplacer par du matériel neuf`,
        effets: [
          { type: 'DEPENSE', libelle: `Remplacement de l'équipement principal`, montant: 2500 },
          { type: 'CAPACITE_MULT', facteur: 0.9, moisDuree: 1 },
          { type: 'CAPACITE_MULT', facteur: 1.05, moisDuree: 6 },
        ],
      },
      {
        libelle: `Bricoler avec du ruban adhésif armé`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.7, moisDuree: 2 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'degat-des-eaux',
    titre: `Sinistre — dégât des eaux`,
    expediteur: `Votre voisin du dessus, puis votre assureur`,
    corps: `Une canalisation a cédé pendant le week-end ; l'eau, respectueuse de la gravité, a traversé le plafond pour se répandre sur votre zone de travail. L'assureur annonce l'ouverture d'un dossier, un expert « sous quinzaine » et une franchise « contractuelle ».`,
    tags: { actes: [1, 2] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Assécher, déclarer, attendre l'expert`,
        effets: [
          { type: 'DEPENSE', libelle: `Franchise et assèchement — dégât des eaux`, montant: 600 },
          { type: 'CAPACITE_MULT', facteur: 0.8, moisDuree: 1 },
        ],
      },
      {
        libelle: `Tout refaire à neuf sans attendre`,
        effets: [
          { type: 'DEPENSE', libelle: `Remise à neuf après dégât des eaux`, montant: 2200 },
          { type: 'CAPACITE_MULT', facteur: 0.85, moisDuree: 1 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
    ],
  },
  {
    id: 'vol-materiel',
    titre: `Constat d'effraction et disparition de matériel`,
    expediteur: `Commissariat de police — dépôt de plainte`,
    corps: `Vous constatez à l'ouverture la disparition d'une partie de votre matériel, la serrure ayant été traitée sans délicatesse. L'agent de permanence enregistre votre plainte et vous informe, avec une franchise appréciable, que « les chances de retrouver le matériel sont statistiquement modestes ».`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Porter plainte et déclarer le sinistre`,
        effets: [
          { type: 'DEPENSE', libelle: `Rachat de matériel — franchise assurance`, montant: 500 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Racheter d'occasion, sans facture`,
        effets: [
          { type: 'DEPENSE', libelle: `Rachat de matériel d'occasion non facturé`, montant: 300 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'augmentation-loyer',
    titre: `Révision du loyer commercial`,
    expediteur: `Votre bailleur — révision triennale`,
    corps: `Votre bailleur vous notifie la révision du loyer commercial sur le fondement de l'indice des loyers commerciaux, dont il joint l'évolution sur trois ans en surlignage jaune. Le courrier s'achève sur l'assurance de ses sentiments les meilleurs et d'une augmentation effective au premier jour du mois prochain.`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Accepter la révision`, effets: [{ type: 'COUT_MULT', facteur: 1.06, moisDuree: 12 }] },
      {
        libelle: `Négocier en évoquant un déménagement`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.03, moisDuree: 12 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'fournisseur-faillite',
    titre: `Redressement judiciaire de votre fournisseur principal`,
    expediteur: `Mandataire judiciaire — dossier de votre fournisseur`,
    corps: `Nous vous informons de l'ouverture d'une procédure de redressement judiciaire à l'égard de votre fournisseur principal. Les commandes en cours sont suspendues « jusqu'à nouvel ordre », formule dont la durée reste, par construction, indéterminée.`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Trouver un fournisseur de repli, plus cher`, effets: [{ type: 'COUT_MULT', facteur: 1.1, moisDuree: 4 }] },
      {
        libelle: `Racheter du stock avant la liquidation`,
        effets: [
          { type: 'DEPENSE', libelle: `Rachat de stock au fournisseur en difficulté`, montant: 1200 },
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 4 },
        ],
      },
    ],
  },
  {
    id: 'hausse-energie',
    titre: `Évolution de votre tarif professionnel d'électricité`,
    expediteur: `Votre fournisseur d'électricité — service clients professionnels`,
    corps: `Votre fournisseur vous informe de l'évolution de votre tarif professionnel « dans un contexte de marché dynamique ». Le mot « hausse » n'apparaît nulle part dans le courrier, mais figure en revanche très nettement dans le tableau annexé.`,
    tags: { actes: [1, 2] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Subir en éteignant les lumières`, effets: [{ type: 'COUT_MULT', facteur: 1.07, moisDuree: 6 }] },
      {
        libelle: `Renégocier le contrat`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.04, moisDuree: 6 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
    ],
  },
  {
    id: 'greve-transports',
    titre: `Mouvement social interprofessionnel`,
    expediteur: `Dépêche — mouvement social national`,
    corps: `Un mouvement social national perturbe les transports pour une durée que les organisations syndicales qualifient de « reconductible ». Les clients se déplacent moins, les livraisons s'espacent et chacun consulte les cartes de trafic en temps réel avec fatalisme.`,
    tags: { actes: [1, 2] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Adapter horaires et livraisons`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      { libelle: `Subir en écoutant la radio`, effets: [{ type: 'DEMANDE_MULT', facteur: 0.9, moisDuree: 1 }] },
    ],
  },
  {
    id: 'travaux-rue',
    titre: `Réaménagement de votre rue « en faveur des mobilités douces »`,
    expediteur: `Mairie — Direction de la voirie`,
    corps: `La municipalité vous informe du réaménagement complet de votre rue « en faveur des mobilités douces », pour une durée prévisionnelle de trois mois, hors intempéries et découvertes archéologiques. L'accès piéton sera « globalement maintenu », les guillemets étant d'origine.`,
    tags: { actes: [1, 2], archetypes: ['boulangerie', 'salon-coiffure'] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Afficher une banderole « Ouvert pendant les travaux »`,
        effets: [
          { type: 'DEPENSE', libelle: `Banderole « Ouvert pendant les travaux »`, montant: 90 },
          { type: 'DEMANDE_MULT', facteur: 0.85, moisDuree: 3 },
        ],
      },
      {
        libelle: `Demander une indemnisation à la commission communale`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.8, moisDuree: 3 },
          { type: 'TRESO_DELTA', montant: 400 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'controle-hygiene',
    titre: `Contrôle sanitaire inopiné`,
    expediteur: `DDPP — Service sécurité sanitaire des aliments`,
    corps: `Deux agents de la direction départementale de la protection des populations se présentent pour un contrôle inopiné de vos installations. Ils souhaitent consulter vos relevés de température, vos dates limites de consommation et « ce qui se trouve dans le bac du fond ».`,
    tags: { actes: [1, 2], archetypes: ['food-truck', 'boulangerie'] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Ouvrir les frigos avec fierté`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Mise en conformité express`,
        effets: [
          { type: 'DEPENSE', libelle: `Mise en conformité sanitaire`, montant: 700 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
    ],
  },

  // ————— RH & fondateur —————
  {
    id: 'maladie-fondateur',
    titre: `Arrêt de travail — repos obligatoire`,
    expediteur: `Votre médecin traitant`,
    corps: `Le diagnostic est sans appel : grippe carabinée, repos obligatoire, « et pas de télétravail en douce ». Votre médecin vous rappelle que la dernière fois, vous êtes revenu trop tôt, et que cela s'est vu sur les résultats — les vôtres comme ceux de l'entreprise.`,
    tags: { actes: [1, 2] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Rester au lit sur ordonnance`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.7, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Tenir sur vitamine C et déni`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.85, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -15 },
        ],
      },
    ],
  },
  {
    id: 'stagiaire-brillant',
    titre: `Candidature spontanée — convention de stage`,
    expediteur: `L'IUT voisin — bureau des stages`,
    corps: `L'IUT vous adresse une candidature spontanée pour un stage de trois mois. L'entretien révèle une recrue déconcertante : ponctuelle, autonome, et capable de reformuler votre organisation en trois schémas dont un seul est vexant.`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Confier de vraies missions, gratification à la clé`,
        effets: [
          { type: 'DEPENSE', libelle: `Gratification de stage`, montant: GRATIFICATION_STAGE_MENSUELLE },
          { type: 'CAPACITE_MULT', facteur: 1.15, moisDuree: 2 },
        ],
      },
      {
        libelle: `Cantonner aux photocopies`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 1.02, moisDuree: 2 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
    ],
  },
  {
    id: 'semaine-blanche',
    titre: `Premier avertissement sans frais`,
    expediteur: `Votre organisme, en recommandé avec accusé de réception`,
    corps: `Trois nuits blanches, quatorze cafés et un agenda en accordéon : votre organisme vous adresse un premier avertissement sans frais. Le prochain courrier, précise-t-il, ne sera pas amiable.`,
    tags: { actes: [1, 2] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Couper le téléphone un week-end entier`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: 8 },
          { type: 'DEMANDE_MULT', facteur: 0.98, moisDuree: 1 },
        ],
      },
      {
        libelle: `Tenir, car « c'est une grosse semaine »`,
        effets: [{ type: 'ENERGIE_DELTA', delta: -10 }],
      },
    ],
  },
  {
    id: 'salarie-demission',
    titre: `Démission d'un pilier de l'équipe`,
    expediteur: `Un salarié expérimenté, lettre remise en main propre`,
    corps: `Votre salarié le plus expérimenté vous remet sa démission, invoquant « un projet personnel » qui ressemble beaucoup à votre concurrent. Il effectuera son préavis avec professionnalisme, ce qui n'enlève rien au vide qu'il laisse.`,
    tags: { actes: [2] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Formuler une contre-offre`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.05, moisDuree: 12 },
          { type: 'CAPACITE_MULT', facteur: 0.97, moisDuree: 1 },
        ],
      },
      {
        libelle: `Accepter et lancer un recrutement`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.9, moisDuree: 3 },
          { type: 'DEPENSE', libelle: `Frais de recrutement`, montant: 800 },
        ],
      },
    ],
  },
  {
    id: 'nao-salaires',
    titre: `Demande d'ouverture de négociations salariales`,
    expediteur: `Le collectif de la machine à café, constitué en instance informelle`,
    corps: `Une délégation de salariés, mandatée par la machine à café réunie en séance plénière, sollicite l'ouverture de négociations sur les salaires « vu l'inflation, et vu qu'on ne compte pas nos heures ». L'ordre du jour est court ; les attentes, moins.`,
    tags: { actes: [2] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Accorder une enveloppe d'augmentation`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.04, moisDuree: 12 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Promettre d'y réfléchir au prochain semestre`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.92, moisDuree: 3 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
    ],
  },
  {
    id: 'prime-region',
    titre: `Dispositif régional de soutien aux petites entreprises`,
    expediteur: `Conseil régional — Direction du développement économique`,
    corps: `Le conseil régional ouvre un dispositif de soutien aux petites entreprises de votre secteur. Le dossier de candidature comprend douze annexes, dont une attestation sur l'honneur certifiant l'exactitude des onze autres.`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Monter le dossier, annexes comprises`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'TRESO_DELTA', montant: 1500 },
        ],
      },
      { libelle: `Renoncer à la page 3`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },

  // ————— Cyber & fraudes —————
  {
    id: 'cyber-hameconnage',
    titre: `« Anomalie de régularisation » — paiement immédiat exigé`,
    expediteur: `« Direction Générale des FinancesPubliques » — adresse en .example`,
    corps: `Un courriel pressant vous informe d'une « anomalie de régularisation » exigeant un paiement immédiat par carte bancaire, faute de quoi votre SIRET serait « suspendu sous 24 h ». Le message est signé « Le Directeur », sans nom, et l'accent circonflexe de « contrôle » a disparu en route.`,
    tags: { actes: [1, 2] },
    poids: 7,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Signaler et supprimer`, effets: [{ type: 'ENERGIE_DELTA', delta: -1 }] },
      {
        libelle: `Payer immédiatement, on ne sait jamais`,
        effets: [
          { type: 'TRESO_DELTA', montant: -850 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
    ],
  },
  {
    id: 'cyber-rancon',
    titre: `Vos fichiers ont été chiffrés`,
    expediteur: `LOCKSCREEN_2026.exe — message plein écran`,
    corps: `Vos fichiers ont été chiffrés par un rançongiciel dont l'interface, étonnamment soignée, propose une FAQ et un chat d'assistance. Le paiement est exigé en cryptomonnaie sous 72 heures, avec remise de 20 % « si vous payez dès maintenant » — les techniques commerciales sont universelles.`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Restaurer les sauvegardes avec un prestataire`,
        effets: [
          { type: 'DEPENSE', libelle: `Prestataire de restauration informatique`, montant: 900 },
          { type: 'CAPACITE_MULT', facteur: 0.8, moisDuree: 1 },
        ],
      },
      {
        libelle: `Payer la rançon, remise comprise`,
        effets: [
          { type: 'TRESO_DELTA', montant: -1400 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
          { type: 'CAPACITE_MULT', facteur: 0.9, moisDuree: 1 },
        ],
      },
    ],
  },
  {
    id: 'faux-conseiller',
    titre: `Appel du « service anti-fraude » de votre banque`,
    expediteur: `« Service anti-fraude » — numéro masqué`,
    corps: `Un interlocuteur affable, se présentant comme le service anti-fraude de votre banque, vous annonce des « mouvements suspects » et vous demande vos codes « pour sécuriser le compte ». Il connaît votre nom, votre agence, et fait preuve d'un sang-froid remarquable — c'est précisément son métier.`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Raccrocher et rappeler l'agence`, effets: [{ type: 'ENERGIE_DELTA', delta: -1 }] },
      {
        libelle: `Communiquer les codes, par sécurité`,
        effets: [
          { type: 'TRESO_DELTA', montant: -2300 },
          { type: 'ENERGIE_DELTA', delta: -8 },
        ],
      },
    ],
  },
  {
    id: 'enquete-journaliste',
    titre: `Demande de droit de réponse avant publication`,
    expediteur: `Rédaction — cellule investigation`,
    corps: `Un journaliste indique préparer une enquête sur « certaines pratiques » de votre secteur et détenir « des documents » vous concernant. Il vous propose un droit de réponse avant publication, précisant que le silence « sera également une réponse ».`,
    tags: { actes: [1, 2], scoreLegaliteMax: 60 },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Répondre avec transparence`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      { libelle: `Refuser tout commentaire`, effets: [{ type: 'REPUTATION_DELTA', delta: -0.4 }] },
    ],
  },

  // ————— Conjoncture —————
  {
    id: 'inflation-matieres',
    titre: `« Ajustements tarifaires » en série`,
    expediteur: `Vos fournisseurs, dans un rare ensemble`,
    corps: `Trois courriers de fournisseurs, reçus la même semaine, annoncent des « ajustements tarifaires » aux formulations variées mais au sens unique. L'un d'eux invoque « le contexte », sans plus de précision, le contexte se suffisant à lui-même.`,
    tags: { actes: [1, 2] },
    poids: 7,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Répercuter sur vos prix`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.08, moisDuree: 4 },
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 4 },
        ],
      },
      { libelle: `Rogner la marge en silence`, effets: [{ type: 'COUT_MULT', facteur: 1.08, moisDuree: 4 }] },
    ],
  },
  {
    id: 'moral-menages',
    titre: `Recul de la confiance des ménages`,
    expediteur: `INSEE — note de conjoncture`,
    corps: `L'indicateur de confiance des ménages recule de quatre points, les intentions d'achat suivent, et la presse illustre le tout d'une photographie de ciel gris. Votre carnet de commandes, sensible à la météo médiatique, s'en ressent.`,
    tags: { actes: [1, 2] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Serrer les dents`, effets: [{ type: 'DEMANDE_MULT', facteur: 0.92, moisDuree: 3 }] },
      {
        libelle: `Lancer une offre « anti-morosité »`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.97, moisDuree: 3 },
          { type: 'COUT_MULT', facteur: 1.03, moisDuree: 3 },
        ],
      },
    ],
  },
  {
    id: 'operation-commerce-local',
    titre: `« Mois de l'économie de proximité »`,
    expediteur: `Chambre de commerce et d'industrie — animation du territoire`,
    corps: `La CCI lance le « Mois de l'économie de proximité », assorti d'affiches, d'un jeu-concours et d'un passage de la radio locale. Les entreprises participantes seront répertoriées sur une carte interactive dont la légende promet d'être « intuitive ».`,
    tags: { actes: [1, 2] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Participer à l'opération`,
        effets: [
          { type: 'DEPENSE', libelle: `Participation « Mois de l'économie de proximité »`, montant: 50 },
          { type: 'DEMANDE_MULT', facteur: 1.1, moisDuree: 1 },
        ],
      },
      {
        libelle: `Profiter de l'ambiance sans s'inscrire`,
        effets: [{ type: 'DEMANDE_MULT', facteur: 1.03, moisDuree: 1 }],
      },
    ],
  },

  // ————— Événements dédiés par archétype —————
  {
    id: 'canicule',
    titre: `Vigilance orange canicule`,
    expediteur: `Météo-France — bulletin de vigilance`,
    corps: `Le département est placé en vigilance orange canicule pour une durée prévisionnelle de sept jours. La préfecture recommande d'éviter les efforts en pleine chaleur, recommandation d'une portée limitée lorsque l'outil de travail est un four ou une plancha.`,
    tags: { actes: [1, 2], archetypes: ['food-truck', 'boulangerie'] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Adapter l'offre : boissons fraîches, horaires décalés`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.1, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Maintenir le four à 250 °C coûte que coûte`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.85, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -8 },
        ],
      },
    ],
  },
  {
    id: 'ecom-taxe-colis',
    titre: `Entrée en vigueur de la taxe sur les petits colis importés`,
    expediteur: `Direction générale des douanes et droits indirects`,
    corps: `La loi de finances pour 2026 institue une taxe de ${TAXE_COLIS.montantParArticle} € par article contenu dans les petits colis importés de pays tiers d'une valeur inférieure à ${TAXE_COLIS.valeurMax} €. Les plateformes de vente à très bas prix expédiant depuis l'étranger sont invitées à s'y conformer. Vos tarifs, eux, n'ont pas bougé : la clientèle le remarquera peut-être.`,
    tags: { actes: [1, 2], archetypes: ['e-commerce-niche'] },
    poids: 6,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Communiquer sur le « expédié depuis la France »`,
        effets: [
          { type: 'DEPENSE', libelle: `Campagne « expédié depuis la France »`, montant: 300 },
          { type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 6 },
        ],
      },
      {
        libelle: `Ne rien faire et profiter silencieusement`,
        effets: [{ type: 'DEMANDE_MULT', facteur: 1.08, moisDuree: 6 }],
      },
    ],
  },
  {
    id: 'ecom-colis-perdus',
    titre: `Lot de colis « en cours de localisation »`,
    expediteur: `Votre transporteur — service litiges`,
    corps: `Le transporteur confirme que votre lot de colis est « en cours de localisation », statut qui succède à « en cours d'acheminement » et précède, statistiquement, « indemnisation forfaitaire ». Une enquête interne est ouverte ; sa durée estimée est de trois semaines.`,
    tags: { actes: [1, 2], archetypes: ['e-commerce-niche'] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Rembourser les clients immédiatement`,
        effets: [
          { type: 'DEPENSE', libelle: `Remboursement clients — colis égarés`, montant: 500 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
        ],
      },
      { libelle: `Attendre la fin de l'enquête transporteur`, effets: [{ type: 'REPUTATION_DELTA', delta: -0.3 }] },
    ],
  },
  {
    id: 'food-truck-emplacement',
    titre: `Remise en concurrence de votre emplacement`,
    expediteur: `Mairie — Service de l'occupation du domaine public`,
    corps: `La commune vous informe que votre emplacement du marché fait l'objet d'une remise en concurrence « dans un souci d'équité entre les opérateurs ». Votre dossier de candidature devra comporter un mémoire technique, pour un emplacement de neuf mètres carrés.`,
    tags: { actes: [1, 2], archetypes: ['food-truck'] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Candidater, mémoire technique compris`,
        effets: [
          { type: 'DEPENSE', libelle: `Redevance et dossier d'emplacement`, montant: 250 },
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 2 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Tourner sur les zones d'activité`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.9, moisDuree: 2 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'food-truck-festival',
    titre: `Proposition d'emplacement — festival du territoire`,
    expediteur: `Organisation du festival — pôle restauration`,
    corps: `Le festival du territoire vous propose un emplacement « food » à proximité de la grande scène, avec un public estimé à douze mille personnes et une prise électrique dont la fiabilité est décrite comme « historiquement variable ».`,
    tags: { actes: [1, 2], archetypes: ['food-truck'] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Réserver l'emplacement`,
        effets: [
          { type: 'DEPENSE', libelle: `Emplacement festival`, montant: 400 },
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      { libelle: `Décliner et regarder les stories`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },
  {
    id: 'boulangerie-prix-beurre',
    titre: `Avis tarifaire — beurre AOP`,
    expediteur: `Votre coopérative laitière — avis tarifaire`,
    corps: `La coopérative vous notifie une hausse sensible du beurre AOP, conséquence d'un marché mondial « en tension » et d'une collecte « en retrait ». Le croissant, lui, ne connaît pas la géopolitique, mais son coût de revient, si.`,
    tags: { actes: [1, 2], archetypes: ['boulangerie'] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Augmenter le croissant de dix centimes`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.12, moisDuree: 4 },
          { type: 'DEMANDE_MULT', facteur: 0.97, moisDuree: 4 },
        ],
      },
      { libelle: `Absorber la hausse sans broncher`, effets: [{ type: 'COUT_MULT', facteur: 1.12, moisDuree: 4 }] },
    ],
  },
  {
    id: 'boulangerie-concours-baguette',
    titre: `Concours départemental de la meilleure baguette`,
    expediteur: `Syndicat départemental de la boulangerie — concours annuel`,
    corps: `Le concours départemental de la meilleure baguette de tradition est ouvert aux artisans du département. Le jury notera l'alvéolage, la croustillance et « l'âme du produit », critère dont la grille d'évaluation reste discrète.`,
    tags: { actes: [1, 2], archetypes: ['boulangerie'] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Concourir, pétrin en avant`,
        effets: [
          { type: 'DEPENSE', libelle: `Inscription au concours de la baguette`, montant: 40 },
          { type: 'REPUTATION_DELTA', delta: 0.4 },
          { type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 3 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      { libelle: `Laisser la gloire aux confrères`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },
  {
    id: 'boulangerie-voisin-fournil',
    titre: `Réclamation — nuisances sonores du fournil`,
    expediteur: `Syndic de copropriété — mise en demeure amiable`,
    corps: `Le syndic vous transmet la réclamation d'un copropriétaire relative au « fonctionnement d'équipements de production à 4 h 12 du matin ». Le plaignant précise ne rien avoir contre le pain, dont il reconnaît par ailleurs la qualité.`,
    tags: { actes: [1, 2], archetypes: ['boulangerie'] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Faire poser une isolation phonique`,
        effets: [{ type: 'DEPENSE', libelle: `Isolation phonique du fournil`, montant: 900 }],
      },
      {
        libelle: `Offrir des croissants à vie à l'intéressé`,
        effets: [
          { type: 'DEPENSE', libelle: `Croissants diplomatiques`, montant: 30 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
          { type: 'ENERGIE_DELTA', delta: 1 },
        ],
      },
    ],
  },
  {
    id: 'freelance-dev-mission-longue',
    titre: `Proposition de mission longue à temps plein`,
    expediteur: `Un client grand compte — proposition de mission`,
    corps: `Un client vous propose une mission longue à temps plein, renouvelable, avec badge, adresse de messagerie interne et invitation récurrente à la réunion d'équipe du lundi. La frontière avec le salariat devient, selon vos propres termes, « un sujet ».`,
    tags: { actes: [1, 2], archetypes: ['conseil-b2b', 'studio-jeu-video'] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Accepter la mission`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 4 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Refuser pour préserver l'indépendance`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.1 },
          { type: 'ENERGIE_DELTA', delta: 1 },
        ],
      },
    ],
  },
  {
    id: 'freelance-dev-conference',
    titre: `Appel à orateurs — meetup régional`,
    expediteur: `Meetup régional des développeurs — appel à orateurs`,
    corps: `Le meetup régional vous propose de présenter votre retour d'expérience devant une salle comble, un vidéoprojecteur capricieux et un pot de clôture. La visibilité est réelle ; le cachet, inexistant, conformément à la tradition.`,
    tags: { actes: [1, 2], archetypes: ['saas-b2b', 'studio-jeu-video'] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Accepter de parler en public`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.3 },
          { type: 'DEMANDE_MULT', facteur: 1.08, moisDuree: 2 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      { libelle: `Décliner, syndrome de l'imposteur oblige`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },
  {
    id: 'batiment-intemperies',
    titre: `Épisode pluvieux durable — chantiers à l'arrêt`,
    expediteur: `Météo-France — bulletin spécial BTP`,
    corps: `Un épisode pluvieux durable s'installe sur la région, rendant les interventions extérieures impossibles « sauf urgence avérée ». Vos chantiers prennent l'eau au sens propre, votre planning au sens figuré.`,
    tags: { actes: [1, 2], archetypes: ['plombier'] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Attendre l'accalmie`, effets: [{ type: 'CAPACITE_MULT', facteur: 0.75, moisDuree: 1 }] },
      {
        libelle: `Bâcher et continuer ce qui peut l'être`,
        effets: [
          { type: 'DEPENSE', libelle: `Bâchage et protection des chantiers`, montant: 350 },
          { type: 'CAPACITE_MULT', facteur: 0.9, moisDuree: 1 },
        ],
      },
    ],
  },
  {
    id: 'batiment-sous-traitant',
    titre: `Un devis imbattable, une paperasse « en cours »`,
    expediteur: `Un sous-traitant recommandé « par un gars du métier »`,
    corps: `Un sous-traitant propose une équipe disponible dès lundi, à un tarif remarquablement bas, la « paperasse » étant selon lui « en cours ». À la question des attestations de vigilance, il répond par une tape amicale sur l'épaule.`,
    tags: { actes: [1, 2], archetypes: ['plombier'] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Accepter le devis imbattable`,
        effets: [
          { type: 'DEPENSE', libelle: `Sous-traitance non déclarée`, montant: 2000 },
          { type: 'COTISATIONS_ELUDEES', montant: 1500 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -10 },
        ],
      },
      {
        libelle: `Exiger les attestations avant tout démarrage`,
        effets: [
          { type: 'DEPENSE', libelle: `Sous-traitance déclarée`, montant: 3400 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
    ],
  },
  {
    id: 'conseil-marche-public',
    titre: `Notification d'attribution — marché d'accompagnement`,
    expediteur: `Communauté de communes — notification d'attribution`,
    corps: `Votre offre a été retenue pour la mission d'accompagnement de la communauté de communes, votre mémoire ayant obtenu la note de 17,5/20, critère prix compris. Le règlement interviendra dans les délais applicables à la commande publique, notion faisant l'objet d'une jurisprudence fournie.`,
    tags: { actes: [1, 2], archetypes: ['conseil-b2b'] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Signer et démarrer`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 4 },
          { type: 'CLIENT_RETARD', ratioFactures: 0.3, joursRetard: 45 },
        ],
      },
      { libelle: `Décliner, flairant la réunionite`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },
  {
    id: 'conseil-livre-blanc',
    titre: `Proposition de publication — livre blanc`,
    expediteur: `Un éditeur professionnel — proposition de publication`,
    corps: `Un éditeur spécialisé vous propose de publier un livre blanc sous votre signature, « référence attendue par le marché ». La rédaction vous incombe intégralement, l'éditeur se réservant la maquette, la diffusion et l'essentiel du mérite.`,
    tags: { actes: [1, 2], archetypes: ['conseil-b2b'] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Écrire les quarante pages`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -6 },
          { type: 'REPUTATION_DELTA', delta: 0.3 },
          { type: 'DEMANDE_MULT', facteur: 1.1, moisDuree: 3 },
        ],
      },
      { libelle: `Décliner élégamment`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },
  {
    id: 'saas-churn-grand-compte',
    titre: `Résiliation — votre plus gros compte ne renouvelle pas`,
    expediteur: `Direction des achats de votre principal client — préavis contractuel`,
    corps: `Votre plus gros client vous notifie le non-renouvellement de son abonnement « dans le cadre d'une rationalisation de son portefeuille d'outils ». Le questionnaire de sortie propose douze motifs de départ ; il a coché « autre », sans commentaire.`,
    tags: { actes: [1, 2], archetypes: ['saas-b2b'] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Proposer un entretien de sortie et un plan de reconquête`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.9, moisDuree: 3 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Laisser partir et soigner les comptes restants`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.85, moisDuree: 3 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
    ],
  },
  {
    id: 'saas-faille-securite',
    titre: `Divulgation responsable — vulnérabilité critique signalée`,
    expediteur: `Un chercheur en sécurité indépendant — divulgation responsable`,
    corps: `Un chercheur en sécurité vous signale une vulnérabilité critique dans votre API, accompagnée d'une démonstration commentée et d'un délai de 90 jours avant publication. Il précise que « c'est cadeau », ce qui reste la meilleure offre reçue ce trimestre.`,
    tags: { actes: [1, 2], archetypes: ['saas-b2b'] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Corriger en urgence et notifier les clients (RGPD oblige)`,
        effets: [
          { type: 'DEPENSE', libelle: `Correctif de sécurité et audit express`, montant: 800 },
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Corriger discrètement, sans prévenir personne`,
        effets: [
          { type: 'DEPENSE', libelle: `Correctif de sécurité discret`, montant: 400 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -5 },
        ],
      },
    ],
  },
  {
    id: 'laser-panne-machine',
    titre: `Arrêt machine — source laser en défaut`,
    expediteur: `Votre machine de découpe, par un code erreur E-047`,
    corps: `La source fibre affiche le code E-047, que la documentation traduit par « contacter le service technique ». Le technicien, joint en Allemagne, annonce une intervention « sous cinq à dix jours ouvrés » et un devis dont la première ligne dépasse déjà votre mensualité de leasing.`,
    tags: { actes: [1, 2], archetypes: ['atelier-laser'] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Faire intervenir le constructeur en urgence`,
        effets: [
          { type: 'DEPENSE', libelle: `Intervention constructeur — source laser`, montant: 2200 },
          { type: 'CAPACITE_MULT', facteur: 0.7, moisDuree: 1 },
        ],
      },
      {
        libelle: `Sous-traiter les commandes en cours à un confrère`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.2, moisDuree: 2 },
          { type: 'CAPACITE_MULT', facteur: 0.9, moisDuree: 2 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
    ],
  },
  {
    id: 'laser-gros-appel-offres',
    titre: `Consultation — marché de sous-traitance pluriannuel`,
    expediteur: `Donneur d'ordre industriel — service achats, consultation n° 2026-114`,
    corps: `Un donneur d'ordre régional lance une consultation pour un marché de découpe pluriannuel. Le cahier des charges fait quarante pages, les pénalités de retard une demi-page, et le délai de paiement une ligne : soixante jours, non négociables.`,
    tags: { actes: [1, 2], archetypes: ['atelier-laser'] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Répondre à la consultation, mémoire technique à l'appui`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 4 },
          { type: 'CLIENT_RETARD', ratioFactures: 0.3, joursRetard: 60 },
        ],
      },
      { libelle: `Passer son tour, la machine est déjà chargée`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },
  {
    id: 'coiffure-depart-employe-fichier',
    titre: `Départ d'une coloriste — et de son carnet de rendez-vous`,
    expediteur: `Votre coloriste, par SMS un dimanche soir`,
    corps: `Votre coloriste vous annonce son installation « à son compte, à deux rues ». Son préavis sera exemplaire, sa page de réservation est déjà en ligne, et plusieurs habituées ont mystérieusement demandé « une copie de leur fiche technique » la semaine passée.`,
    tags: { actes: [1, 2], archetypes: ['salon-coiffure'] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Souhaiter bonne route et fidéliser le reste du fichier`,
        effets: [
          { type: 'DEPENSE', libelle: `Offre de fidélité — clientèle du salon`, montant: 250 },
          { type: 'DEMANDE_MULT', facteur: 0.9, moisDuree: 3 },
        ],
      },
      {
        libelle: `Menacer d'une action pour concurrence déloyale`,
        effets: [
          { type: 'DEPENSE', libelle: `Consultation d'avocat — concurrence déloyale`, montant: 400 },
          { type: 'DEMANDE_MULT', facteur: 0.92, moisDuree: 3 },
          { type: 'REPUTATION_DELTA', delta: -0.2 },
        ],
      },
    ],
  },
  {
    id: 'coiffure-tendance-virale',
    titre: `Votre coupe signature devient virale`,
    expediteur: `Les réseaux sociaux, par vagues successives de notifications`,
    corps: `Une cliente a publié sa transformation capillaire réalisée dans votre salon ; la vidéo cumule les vues et les commentaires demandent tous « l'adresse ». Le téléphone sonne désormais pendant que le téléphone sonne.`,
    tags: { actes: [1, 2], archetypes: ['salon-coiffure'] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Ouvrir des créneaux le lundi et surfer sur la vague`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 2 },
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'REPUTATION_DELTA', delta: 0.3 },
        ],
      },
      {
        libelle: `Garder le rythme actuel, tant pis pour les déçus`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.08, moisDuree: 2 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
    ],
  },
  {
    id: 'marketplace-desintermediation',
    titre: `Vos meilleurs prestataires court-circuitent la plateforme`,
    expediteur: `Votre tableau de bord analytique, courbe en berne`,
    corps: `L'analyse des transactions révèle que vos prestataires les mieux notés concluent désormais « en direct » avec les clients rencontrés via la plateforme, la commission étant qualifiée dans un forum de « taxe évitable ». Les conditions générales l'interdisent, page 14, que personne n'a lue.`,
    tags: { actes: [1, 2], archetypes: ['marketplace-services'] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Ajouter de la valeur : assurance et garantie incluses`,
        effets: [
          { type: 'DEPENSE', libelle: `Programme garantie et assurance plateforme`, montant: 600 },
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 3 },
        ],
      },
      {
        libelle: `Suspendre les comptes fraudeurs, CGU à l'appui`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.85, moisDuree: 3 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
    ],
  },
  {
    id: 'marketplace-effet-reseau',
    titre: `Le bouche-à-oreille s'emballe côté offre`,
    expediteur: `Votre file d'inscriptions prestataires — notification quotidienne`,
    corps: `Une association professionnelle a recommandé votre plateforme dans sa lettre mensuelle : les inscriptions de prestataires triplent, et chaque nouveau profil attire ses propres clients. L'effet réseau, longtemps théorique, se met à exister — vos serveurs s'en souviendront.`,
    tags: { actes: [1, 2], archetypes: ['marketplace-services'] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Accélérer : onboarding express et support renforcé`,
        effets: [
          { type: 'DEPENSE', libelle: `Renfort onboarding et infrastructure`, montant: 500 },
          { type: 'DEMANDE_MULT', facteur: 1.25, moisDuree: 3 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Absorber la vague à moyens constants`,
        effets: [{ type: 'DEMANDE_MULT', facteur: 1.12, moisDuree: 3 }],
      },
    ],
  },
  {
    id: 'green-subvention-modifiee',
    titre: `Révision des conditions d'éligibilité aux aides`,
    expediteur: `Ministère de la transition écologique — direction générale de l'énergie`,
    corps: `Un arrêté publié ce matin révise les conditions d'éligibilité du principal dispositif d'aide à la rénovation énergétique, « à effet immédiat ». Trois de vos devis signés reposaient sur l'ancienne rédaction ; vos clients découvrent le mot « rétroactivité » en même temps que vous.`,
    tags: { actes: [1, 2], archetypes: ['greentech'] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Refaire les plans de financement de vos clients`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'DEMANDE_MULT', facteur: 0.85, moisDuree: 3 },
        ],
      },
      {
        libelle: `Prendre la différence à votre charge pour sauver les chantiers`,
        effets: [
          { type: 'DEPENSE', libelle: `Geste commercial — aides révisées`, montant: 1500 },
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 3 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
        ],
      },
    ],
  },
  {
    id: 'green-marche-public',
    titre: `Attribution — audit énergétique du patrimoine communal`,
    expediteur: `Commune — notification d'attribution de marché`,
    corps: `Votre offre est retenue pour l'audit énergétique des bâtiments communaux, gymnase compris. Le marché est pluriannuel, la visibilité réelle, et le règlement interviendra « dans les délais de la commande publique », expression que votre banquier connaît déjà.`,
    tags: { actes: [1, 2], archetypes: ['greentech'] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Signer et planifier les visites de sites`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 4 },
          { type: 'CLIENT_RETARD', ratioFactures: 0.3, joursRetard: 60 },
        ],
      },
      { libelle: `Renoncer, le carnet de commandes est plein`, effets: [{ type: 'ENERGIE_DELTA', delta: 1 }] },
    ],
  },
  {
    id: 'agro-secheresse',
    titre: `Arrêté préfectoral de restriction d'eau`,
    expediteur: `Préfecture — arrêté sécheresse, niveau crise`,
    corps: `Le département passe en niveau « crise » : l'irrigation est restreinte à des créneaux nocturnes, sous peine d'amende. Vos courgettes, consultées, n'ont pas souhaité s'exprimer, mais leur calibre parle pour elles.`,
    tags: { actes: [1, 2], archetypes: ['agro-bio'] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Irriguer de nuit et pailler massivement`,
        effets: [
          { type: 'DEPENSE', libelle: `Paillage et irrigation nocturne`, montant: 400 },
          { type: 'CAPACITE_MULT', facteur: 0.8, moisDuree: 2 },
          { type: 'ENERGIE_DELTA', delta: -6 },
        ],
      },
      {
        libelle: `Laisser faire et réduire les paniers`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.65, moisDuree: 2 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
    ],
  },
  {
    id: 'agro-prime-conversion',
    titre: `Versement — aide au maintien de l'agriculture biologique`,
    expediteur: `Agence de services et de paiement — campagne 2026`,
    corps: `L'Agence de services et de paiement vous notifie le versement de votre aide au maintien de l'agriculture biologique, campagne 2026, « après instruction favorable de votre dossier ». Le montant arrive sans rappel ni pénalité, ce qui constitue en soi un événement.`,
    tags: { actes: [1, 2], archetypes: ['agro-bio'] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Investir dans une serre supplémentaire`,
        effets: [
          { type: 'TRESO_DELTA', montant: 1800 },
          { type: 'DEPENSE', libelle: `Serre tunnel supplémentaire`, montant: 1200 },
          { type: 'CAPACITE_MULT', facteur: 1.1, moisDuree: 6 },
        ],
      },
      { libelle: `Consolider la trésorerie`, effets: [{ type: 'TRESO_DELTA', montant: 1800 }] },
    ],
  },
  // ————— P8 — la vie déclarative (écho du Guichet réel) —————
  {
    id: 'urssaf-relance-bienveillante',
    titre: `Rappel amical — votre déclaration se fait attendre`,
    expediteur: `URSSAF — Service du recouvrement amiable`,
    corps: `Madame, Monsieur, sauf erreur de notre part, votre dernière déclaration de chiffre d'affaires ne nous est pas parvenue. Le présent courrier ne constitue ni une mise en demeure, ni une pénalité, mais un rappel confraternel des textes applicables, dont la patience a néanmoins des limites réglementaires. L'URSSAF vous remercie de votre coopération.`,
    tags: { actes: [1] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Se connecter séance tenante et régulariser`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
        ],
      },
      {
        libelle: `Poser le courrier sur la pile « urgent depuis mars »`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
          { type: 'ENERGIE_DELTA', delta: -1 },
        ],
      },
    ],
  },
  {
    id: 'dgfip-coherence-train-vie',
    titre: `Demande d'éclaircissements — cohérence de vos revenus déclarés`,
    expediteur: `DGFiP — Brigade de contrôle et de recherche`,
    corps: `Madame, Monsieur, l'examen de votre dossier fait apparaître un écart que nos services qualifient de « digne d'intérêt » entre le chiffre d'affaires déclaré et certains éléments de votre train de vie, dont un véhicule récemment immatriculé à votre nom et des photographies de villégiature publiquement accessibles. Vous voudrez bien nous faire parvenir toutes observations utiles sous trente jours. La Direction générale des Finances publiques vous remercie de votre coopération.`,
    tags: { actes: [1, 2], scoreLegaliteMax: 60 },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Répondre pièces à l'appui — le véhicule est en location`,
        effets: [{ type: 'ENERGIE_DELTA', delta: -3 }, { type: 'CONTROLE_FISCAL' }],
      },
      {
        libelle: `Mandater un avocat fiscaliste pour rédiger la réponse`,
        effets: [
          { type: 'DEPENSE', libelle: `Honoraires — réponse à demande d'éclaircissements`, montant: 900 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
          { type: 'CONTROLE_FISCAL' },
        ],
      },
    ],
  },
  {
    id: 'urssaf-felicitations-annee-modele',
    titre: `Attestation de régularité — année civile exemplaire`,
    expediteur: `URSSAF — Direction de la relation cotisant`,
    corps: `Madame, Monsieur, nos services constatent qu'aucun manquement déclaratif n'a été relevé à votre endroit au cours des douze derniers mois. Cette situation, statistiquement notable, n'appelle aucune action de votre part : le présent courrier tient lieu de félicitations, dans la limite des formulations autorisées par notre charte éditoriale. L'URSSAF vous remercie de votre coopération, qui fut effective.`,
    tags: { actes: [1, 2] },
    poids: 2,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Encadrer le courrier au-dessus du bureau`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: 3 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Le classer sobrement, la vertu étant sa propre récompense`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
    ],
  },
  {
    id: 'dgfip-degrevement-inattendu',
    titre: `Avis de dégrèvement — trop-versé constaté en votre faveur`,
    expediteur: `DGFiP — Service des impôts des entreprises`,
    corps: `Madame, Monsieur, à la suite d'un contrôle interne de cohérence, un excédent de versement a été constaté en votre faveur. Le remboursement interviendra par virement, sans qu'aucune démarche ne soit requise — situation suffisamment inhabituelle pour que notre service ait souhaité la confirmer par écrit. Le motif exact du dégrèvement figure au verso, en code à sept chiffres, dont la table de correspondance n'est pas publique.`,
    tags: { actes: [1, 2] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      { libelle: `Encaisser sans poser de questions`, effets: [{ type: 'TRESO_DELTA', montant: 350 }] },
      {
        libelle: `Demander la table de correspondance, par principe`,
        effets: [
          { type: 'TRESO_DELTA', montant: 350 },
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
        ],
      },
    ],
  },
  {
    id: 'teleservice-nouvelle-interface',
    titre: `Votre espace en ligne fait peau neuve`,
    expediteur: `Le portail déclaratif — lettre d'information n° 47`,
    corps: `Votre espace professionnel en ligne évolue « pour mieux vous accompagner » : nouvelle ergonomie, nouveaux intitulés, et nouvel emplacement du bouton « Déclarer », désormais accessible en trois clics au lieu d'un. Les habitués retrouveront leurs repères « en quelques semaines », les autres jamais tout à fait. Une visite guidée interactive se lancera automatiquement, sans possibilité documentée de la fermer.`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      { libelle: `Suivre la visite guidée jusqu'au bout`, effets: [{ type: 'ENERGIE_DELTA', delta: -3 }] },
      { libelle: `Chercher le bouton soi-même, par défi`, effets: [{ type: 'ENERGIE_DELTA', delta: -5 }] },
      {
        libelle: `Appeler l'assistance, qui découvre l'interface avec vous`,
        effets: [{ type: 'ENERGIE_DELTA', delta: -4 }],
      },
    ],
  },
  {
    id: 'guichet-unique-maintenance',
    titre: `Interruption programmée du guichet unique`,
    expediteur: `INPI — Guichet unique des formalités d'entreprises`,
    corps: `Le guichet unique des formalités sera indisponible « pour maintenance évolutive » du vendredi 22 h au lundi 6 h, fenêtre incluant précisément la date limite de votre formalité en cours. Une page d'attente ornée d'un sablier animé vous tiendra compagnie. En cas d'urgence, la foire aux questions recommande de « renouveler l'opération ultérieurement ».`,
    tags: { actes: [1, 2] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Se lever lundi à 5 h 55 pour passer en premier`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -3 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
        ],
      },
      {
        libelle: `Laisser filer la date limite en invoquant la force majeure`,
        effets: [{ type: 'SCORE_LEGALITE_DELTA', delta: -2 }],
      },
    ],
  },
  {
    id: 'mediateur-urssaf-dossier',
    titre: `Proposition de médiation — différend ancien`,
    expediteur: `Le médiateur de l'URSSAF — courrier simple, ton nouveau`,
    corps: `Madame, Monsieur, dans le cadre du dispositif de médiation, nos services vous proposent de solder à l'amiable un différend ancien portant sur des majorations dont l'origine exacte s'est perdue lors d'une migration informatique. La proposition, valable trente jours, est présentée comme « équilibrée », chacune des parties étant invitée à renoncer à ce qu'elle estimait dû.`,
    tags: { actes: [1, 2] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Accepter la médiation et solder le différend`,
        effets: [
          { type: 'DEPENSE', libelle: `Solde transactionnel — médiation URSSAF`, montant: 250 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'ENERGIE_DELTA', delta: 2 },
        ],
      },
      { libelle: `Contester pied à pied, principe oblige`, effets: [{ type: 'ENERGIE_DELTA', delta: -5 }] },
    ],
  },
  {
    id: 'donneur-ordre-attestations-express',
    titre: `Votre plus gros prospect exige les attestations sous 48 heures`,
    expediteur: `Direction des achats du prospect — courriel, accusé de lecture activé`,
    corps: `Le service achats de votre prospect conditionne la signature à la production, sous quarante-huit heures, de vos attestations de régularité fiscale et sociale, d'une assurance en cours de validité et d'un relevé d'identité bancaire « au format en vigueur ». Le courriel précise que « ce délai est ferme », l'acheteur partant ensuite en congés pour trois semaines.`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Tout télécharger dans l'heure : le dossier est à jour`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.1, moisDuree: 3 },
          { type: 'ENERGIE_DELTA', delta: -1 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
      {
        libelle: `Demander un délai, l'acheteur étant humain lui aussi`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 2 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Renoncer : trop de paperasse pour un « peut-être »`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  // ————— P8 — saisonnalité & vie locale —————
  {
    id: 'braderie-annuelle',
    titre: `Grande braderie annuelle — inscription des commerçants`,
    expediteur: `Union commerciale du centre-ville — bulletin d'inscription joint`,
    corps: `L'union commerciale organise la grande braderie annuelle : deux jours de déballage, une affluence « historique chaque année selon nos chiffres », et un règlement intérieur interdisant formellement les cintres sur la voie publique avant 8 h. La participation suppose une cotisation, un stand tenu sans interruption et un sourire qualifié d'« engageant » à l'article 4.`,
    tags: { actes: [1, 2], archetypes: ['boulangerie', 'salon-coiffure', 'food-truck', 'e-commerce-niche'] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `S'inscrire et tenir le stand deux jours`,
        effets: [
          { type: 'DEPENSE', libelle: `Cotisation — braderie annuelle`, montant: 150 },
          { type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 2 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Ouvrir normalement et profiter du passage`,
        effets: [{ type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 1 }],
      },
      {
        libelle: `Fermer le rideau : la foule, très peu pour vous`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: 2 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
    ],
  },
  {
    id: 'canicule-episode-tardif',
    titre: `Vigilance canicule — épisode tardif hors normes`,
    expediteur: `Météo-France — bulletin de suivi, ton las`,
    corps: `Un épisode caniculaire tardif place le département en vigilance orange alors que les décorations d'automne sont déjà en vitrine. Les organismes s'accordent à qualifier la situation d'« exceptionnelle », terme employé pour la troisième fois de l'année. Les recommandations demeurent : hydratation, horaires décalés et patience climatisée.`,
    tags: { actes: [1, 2] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Décaler les horaires et sortir le parasol`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Investir dans un climatiseur mobile`,
        effets: [
          { type: 'DEPENSE', libelle: `Climatiseur mobile — épisode caniculaire`, montant: 600 },
          { type: 'ENERGIE_DELTA', delta: -1 },
        ],
      },
      {
        libelle: `Faire comme si de rien n'était`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.85, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -6 },
        ],
      },
    ],
  },
  {
    id: 'greve-interpro-nationale',
    titre: `Préavis de grève interprofessionnelle — journée de mobilisation`,
    expediteur: `Presse locale — édition du matin, carte des cortèges`,
    corps: `Une journée de mobilisation interprofessionnelle est annoncée jeudi : transports « fortement perturbés », cortège traversant votre rue entre 14 h et 17 h, et commerces invités par les organisateurs à « la solidarité », par la préfecture à « la vigilance », et par leur assureur à « la fermeture du rideau métallique ».`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Ouvrir coûte que coûte`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.97, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Fermer et s'accorder une journée administrative`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.93, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: 2 },
        ],
      },
    ],
  },
  {
    id: 'reseau-chaleur-centre-ville',
    titre: `Fermeture du centre-ville — chantier du réseau de chaleur`,
    expediteur: `Mairie — Direction des grands travaux, compte rendu de réunion publique joint`,
    corps: `La municipalité engage l'enfouissement du réseau de chaleur urbain : le centre-ville sera fermé à la circulation pendant six mois, « accès riverains maintenu selon phasage ». Le compte rendu de la réunion publique mentionne « des échanges nourris », l'expression recouvrant un jet de compte rendu. Un dispositif d'indemnisation des commerçants est annoncé, son formulaire étant « en cours d'élaboration ».`,
    tags: { actes: [1, 2], archetypes: ['boulangerie', 'salon-coiffure', 'food-truck'] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Déposer un dossier d'indemnisation dès l'ouverture du guichet`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.85, moisDuree: 4 },
          { type: 'TRESO_DELTA', montant: 800 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Lancer la livraison et la vente à emporter`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.92, moisDuree: 4 },
          { type: 'DEPENSE', libelle: `Mise en place de la livraison de proximité`, montant: 300 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Subir en comptant les mois`,
        effets: [{ type: 'DEMANDE_MULT', facteur: 0.8, moisDuree: 4 }],
      },
    ],
  },
  {
    id: 'fete-musique-terrasses',
    titre: `Fête de la musique — autorisation d'occupation élargie`,
    expediteur: `Mairie — Service des festivités, arrêté joint`,
    corps: `À l'occasion de la fête de la musique, la commune autorise l'extension des terrasses et étals jusqu'à 1 h du matin, « dans le respect du voisinage », lequel a déjà écrit. Trois scènes sont prévues, dont une de percussions brésiliennes devant votre devanture, détail que l'arrêté présente comme une opportunité.`,
    tags: { actes: [1, 2], archetypes: ['food-truck', 'boulangerie'] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Prolonger le service jusqu'au bout de la nuit`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Service normal, bouchons d'oreilles fournis`,
        effets: [{ type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 1 }],
      },
    ],
  },
  {
    id: 'rentree-scolaire-budget',
    titre: `Septembre — les ménages comptent leurs fournitures`,
    expediteur: `Chambre de commerce — note de conjoncture locale`,
    corps: `La note de conjoncture de la chambre de commerce constate le creux saisonnier de septembre : les budgets des ménages, absorbés par la rentrée, « arbitrent défavorablement les dépenses non contraintes », catégorie où figure, sans ménagement, votre activité. La note conclut sur « des perspectives d'octobre encourageantes », comme chaque année.`,
    tags: { actes: [1, 2], archetypes: ['food-truck', 'salon-coiffure', 'e-commerce-niche'] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Lancer une offre « rentrée » à prix doux`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 1 },
          { type: 'DEPENSE', libelle: `Campagne locale « offre de rentrée »`, montant: 150 },
        ],
      },
      {
        libelle: `Réduire la voilure et préparer octobre`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.88, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: 2 },
        ],
      },
    ],
  },
  {
    id: 'festival-friche-voisine',
    titre: `Un festival s'installe sur la friche voisine`,
    expediteur: `L'organisateur du festival — badge « ARTISTE » autour du cou`,
    corps: `Un festival de trois jours s'installe sur la friche industrielle voisine : douze mille festivaliers annoncés, des besoins logistiques « à co-construire avec le tissu local », et un plan de circulation qui transforme votre rue en sens unique inversé. L'organisateur propose des « partenariats gagnant-gagnant », formule dont l'expérience commande de vérifier les deux moitiés.`,
    tags: { actes: [1, 2] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Signer le partenariat et fournir le festival`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.18, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'CLIENT_RETARD', ratioFactures: 0.2, joursRetard: 30 },
        ],
      },
      {
        libelle: `Profiter du passage sans s'engager`,
        effets: [{ type: 'DEMANDE_MULT', facteur: 1.06, moisDuree: 1 }],
      },
      {
        libelle: `Poser des congés pendant le vacarme`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.9, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: 4 },
        ],
      },
    ],
  },
  {
    id: 'coupure-electricite-programmee',
    titre: `Coupure d'électricité programmée — travaux sur le réseau`,
    expediteur: `Gestionnaire du réseau de distribution — avis de coupure`,
    corps: `Afin d'améliorer la qualité de la distribution, une coupure d'électricité interviendra mardi de 8 h à 16 h dans votre secteur, plage horaire décrite comme « optimisée pour limiter la gêne ». Le courrier recommande de débrancher les appareils sensibles, sans préciser comment travailler débranché.`,
    tags: { actes: [1, 2] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Poser sa journée administrative chez soi`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: 1 },
          { type: 'DEMANDE_MULT', facteur: 0.96, moisDuree: 1 },
        ],
      },
      {
        libelle: `Louer un groupe électrogène pour la journée`,
        effets: [
          { type: 'DEPENSE', libelle: `Location d'un groupe électrogène`, montant: 200 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Ouvrir quand même, à la bougie s'il le faut`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.9, moisDuree: 1 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
    ],
  },
  // ————— P8 — rééquilibrage des archétypes sous-dotés —————
  {
    id: 'laser-certification-aero',
    titre: `Exigence client — certification qualité aéronautique`,
    expediteur: `Direction qualité d'un donneur d'ordres aéronautique`,
    corps: `Un donneur d'ordres aéronautique conditionne l'entrée à son panel à une certification qualité de filière, à un audit sur site et à la traçabilité de chaque chute de tôle. Le référentiel compte plusieurs centaines d'exigences, dont l'une porte sur la manière de documenter les autres. En contrepartie : des volumes récurrents et des prix « discutés une fois par an, fermement ».`,
    tags: { actes: [1, 2], archetypes: ['atelier-laser'] },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Engager la certification, classeurs en avant`,
        effets: [
          { type: 'DEPENSE', libelle: `Certification qualité aéronautique — audit et dossier`, montant: 4000 },
          { type: 'ENERGIE_DELTA', delta: -6 },
          { type: 'DEMANDE_MULT', facteur: 1.25, moisDuree: 12 },
        ],
      },
      {
        libelle: `Rester sur la mécanique générale`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'plombier-vague-de-gel',
    titre: `Vague de froid — canalisations en détresse`,
    expediteur: `Votre répondeur — quarante-trois messages non écoutés`,
    corps: `Une semaine de gel intense a transformé le département en champ de canalisations éclatées. Votre répondeur est saturé, votre portable sonne pendant que vous l'éteignez, et un particulier désespéré a laissé un mot sous votre essuie-glace, avec faute d'orthographe et promesse de pourboire.`,
    tags: { actes: [1, 2], archetypes: ['plombier'] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Enchaîner les urgences jour et nuit`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.35, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -10 },
        ],
      },
      {
        libelle: `Trier : les vraies urgences, au prix normal`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 1 },
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
      {
        libelle: `Appliquer un « tarif intempéries » sans le dire trop fort`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.25, moisDuree: 1 },
          { type: 'REPUTATION_DELTA', delta: -0.2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -2 },
        ],
      },
    ],
  },
  {
    id: 'marketplace-faux-avis',
    titre: `Détection d'avis suspects sur votre plateforme`,
    expediteur: `Votre modérateur — capture d'écran annotée en rouge`,
    corps: `Votre modérateur a repéré une grappe d'avis cinq étoiles rédigés à onze minutes d'intervalle, dans un français identique jusque dans la faute. Le prestataire concerné dément « formellement », avec la même faute. La DGCCRF, très active sur les faux avis, publie régulièrement le nom des plateformes complaisantes.`,
    tags: { actes: [1, 2], archetypes: ['marketplace-services'] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Purger les avis et suspendre le prestataire`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.2 },
          { type: 'DEMANDE_MULT', facteur: 0.97, moisDuree: 1 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Fermer les yeux : les étoiles font vendre`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -6 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
    ],
  },
  {
    id: 'green-agrement-eco-organisme',
    titre: `Agrément environnemental — décision favorable sous conditions`,
    expediteur: `Ministère de la transition écologique — bureau des agréments`,
    corps: `Votre demande d'agrément reçoit une suite favorable « sous réserve du respect du cahier des charges », document de quatre-vingt-dix pages dont l'annexe 7 renvoie à une annexe 12 en cours de rédaction. L'agrément ouvre droit à un soutien financier et à la mention du ministère dans vos supports, dans une taille de police réglementée.`,
    tags: { actes: [1, 2], archetypes: ['greentech'] },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Accepter le cahier des charges, annexes comprises`,
        effets: [
          { type: 'SUBVENTION', libelle: `Soutien financier — agrément environnemental`, montant: 3000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'DEMANDE_MULT', facteur: 1.1, moisDuree: 6 },
        ],
      },
      {
        libelle: `Renoncer à l'agrément et garder sa liberté`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 2 }],
      },
    ],
  },
  {
    id: 'agro-gel-tardif',
    titre: `Alerte gel tardif — nuits à risque sur les cultures`,
    expediteur: `Chambre d'agriculture — bulletin d'alerte agrométéo`,
    corps: `Trois nuits de gel tardif sont annoncées en pleine floraison. Le bulletin recommande « toute mesure de protection proportionnée », les mesures proportionnées coûtant précisément ce que vous n'aviez pas budgété. Les anciens du village, consultés, annoncent pire, comme toujours, et auront raison, comme parfois.`,
    tags: { actes: [1, 2], archetypes: ['agro-bio'] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Veiller trois nuits — bougies et voiles thermiques`,
        effets: [
          { type: 'DEPENSE', libelle: `Protection antigel — bougies et voiles`, montant: 700 },
          { type: 'ENERGIE_DELTA', delta: -8 },
          { type: 'CAPACITE_MULT', facteur: 0.95, moisDuree: 2 },
        ],
      },
      {
        libelle: `Laisser la nature trancher`,
        effets: [{ type: 'CAPACITE_MULT', facteur: 0.75, moisDuree: 2 }],
      },
    ],
  },
  {
    id: 'jeuvideo-selection-festival',
    titre: `Votre jeu sélectionné en festival indépendant`,
    expediteur: `Le comité de sélection — courriel enthousiaste, date limite incluse`,
    corps: `Votre jeu est sélectionné dans la catégorie « pépites » d'un festival indépendant reconnu. La sélection offre un stand, une visibilité « inestimable » — estimation du comité — et l'obligation de présenter une démo stable dans six semaines, adjectif que votre branche de développement principale conteste.`,
    tags: { actes: [1, 2], archetypes: ['studio-jeu-video'] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Mobiliser l'équipe pour la démo, gloire au correctif de la veille`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -8 },
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 3 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
        ],
      },
      {
        libelle: `Présenter la version actuelle, défauts assumés`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.08, moisDuree: 2 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
      {
        libelle: `Décliner : le jeu sortira quand il sera prêt`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 2 }],
      },
    ],
  },
]

// ————————————————————————————————— Pool acte III (P4) —————————————————————————————————
// PME de 50 à 249 salariés : instances représentatives, délégation, contrôles renforcés.
// Les montants d'effets sont du DESIGN à l'échelle acte III (masse salariale à six chiffres) ;
// les valeurs LÉGALES (France 2030, index égalité, honoraires CAC) restent des références.

const FRANCE_2030 = LEGAL_FR_2026.aidesCreateur.france2030
const INDEX_EGALITE = GROWTH_2026.seuils.s50.indexEgalite

export const EVENTS_ACTE_3: EvenementDef[] = [
  // ————— Instances représentatives & dialogue social —————
  {
    id: 'cse-election-houleuse',
    titre: `Élections du CSE — contestation du scrutin`,
    expediteur: `Le bureau de vote, constitué en salle de pause réaménagée`,
    corps: `Le dépouillement des élections du comité social et économique s'est achevé à 21 h 40 dans une ambiance qualifiée de « républicaine » par les uns et de « scandaleuse » par les autres. La liste arrivée seconde conteste la sincérité du scrutin, au motif que l'urne — une boîte à ramettes recyclée — serait restée « sans surveillance pendant la pause déjeuner ». Un recours est évoqué. La boîte à ramettes, elle, n'a fait aucune déclaration.`,
    tags: { actes: [2, 3], effectifMin: 11 },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Organiser un second tour irréprochable, huissier compris`,
        effets: [
          { type: 'DEPENSE', libelle: `Second tour des élections CSE — huissier et logistique`, montant: 1800 },
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 6 },
        ],
      },
      {
        libelle: `Valider le résultat et laisser les recours prospérer`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -8 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Saisir l'inspection du travail comme arbitre neutre`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
    ],
  },
  {
    id: 'nao-ouverture',
    titre: `Demande d'ouverture des négociations annuelles obligatoires`,
    expediteur: `Le délégué syndical — courrier remis en main propre contre décharge`,
    corps: `Madame, Monsieur, en application des articles L. 2242-1 et suivants du code du travail, je vous demande l'ouverture des négociations annuelles obligatoires portant sur les salaires effectifs, le temps de travail et le partage de la valeur ajoutée. Les organisations syndicales se présenteront avec un cahier de revendications relié, paginé et, par avance, non négociable. Dans l'attente de votre convocation, veuillez agréer l'expression de notre vigilance distinguée.`,
    tags: { actes: [3], effectifMin: 50 },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Ouvrir la négociation avec un mandat sincère`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 5 },
          { type: 'COUT_MULT', facteur: 1.03, moisDuree: 12 },
        ],
      },
      {
        libelle: `Proposer le minimum et compter les tours de table`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -6 },
          { type: 'COUT_MULT', facteur: 1.01, moisDuree: 12 },
        ],
      },
      {
        libelle: `Reporter sine die — « l'agenda de la direction est complet »`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -10 },
          { type: 'GREVE', joursParMois: 2, moisDuree: 1 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'delegue-syndical-designation',
    titre: `Notification de désignation d'un délégué syndical`,
    expediteur: `Union départementale — fédération de la métallurgie et activités connexes`,
    corps: `Madame, Monsieur, conformément à l'article L. 2143-3 du code du travail, notre organisation vous notifie la désignation de son délégué syndical au sein de votre entreprise. L'intéressé, que vous connaissez, dispose désormais d'heures de délégation, d'un droit d'affichage et d'une adresse électronique en « -cgt » qu'il utilisera. Cette désignation emporte l'obligation d'engager chaque année les négociations obligatoires. Nous ne doutons pas de votre attachement au dialogue social.`,
    tags: { actes: [3], effectifMin: 50 },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Accueillir la désignation — bureau, panneau et café`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 4 },
          { type: 'ENERGIE_DELTA', delta: -1 },
        ],
      },
      {
        libelle: `Contester la désignation devant le tribunal judiciaire`,
        effets: [
          { type: 'DEPENSE', libelle: `Contentieux — contestation de désignation syndicale`, montant: 5000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -8 },
        ],
      },
    ],
  },
  {
    id: 'cse-budget-oeuvres-sociales',
    titre: `Motion du CSE — budget des activités sociales et culturelles`,
    expediteur: `Le secrétaire du CSE — motion adoptée à l'unanimité moins votre voix consultative`,
    corps: `Le comité social et économique, réuni en séance ordinaire, a adopté une motion réclamant un budget d'activités sociales et culturelles « à la hauteur de l'entreprise que nous sommes devenus » : chèques-vacances, arbre de Noël avec sapin authentique et spectacle vivant, subvention de la section futsal. Le procès-verbal précise que la direction « a écouté avec attention », formule dont chacun mesure la portée.`,
    tags: { actes: [3], effectifMin: 50 },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Doter généreusement le budget des œuvres sociales`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.01, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 8 },
        ],
      },
      {
        libelle: `S'en tenir au minimum conventionnel`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -3 }],
      },
      {
        libelle: `Négocier : enveloppe exceptionnelle contre modération salariale`,
        effets: [
          { type: 'DEPENSE', libelle: `Dotation exceptionnelle — activités sociales et culturelles`, montant: 8000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 2 },
        ],
      },
    ],
  },
  {
    id: 'teletravail-accord',
    titre: `Projet d'accord télétravail — version 9, dite « de compromis »`,
    expediteur: `La commission de suivi du CSE, en visioconférence depuis leurs domiciles respectifs`,
    corps: `La commission vous transmet la neuvième version du projet d'accord télétravail, les huit précédentes ayant échoué sur la question du mercredi. Les fonctions support signalent qu'à défaut d'accord, elles télétravailleront « de fait, par la force des choses et des bouchons ». L'atelier, qui ne peut pas emporter la plieuse à domicile, suit les débats avec un intérêt teinté d'ironie.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Signer deux jours par semaine, confiance et indicateurs`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 6 },
          { type: 'CAPACITE_MULT', facteur: 0.98, moisDuree: 6 },
        ],
      },
      {
        libelle: `Refuser : « la culture d'entreprise, c'est le présentiel »`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -6 }],
      },
      {
        libelle: `Accorder un jour, clause de revoyure dans un an`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 2 },
          { type: 'ENERGIE_DELTA', delta: -1 },
        ],
      },
    ],
  },
  {
    id: 'rumeur-plan-social',
    titre: `Une rumeur de plan social circule dans les ateliers`,
    expediteur: `Le groupe WhatsApp « Les collègues (officiel) », capture d'écran à l'appui`,
    corps: `À la suite d'une réunion de direction tenue volets baissés — pour cause de soleil, mais l'histoire ne retiendra pas ce détail — une rumeur de plan social s'est propagée des ateliers à la comptabilité en quarante minutes, un record. Les curriculum vitae se mettent à jour discrètement pendant les pauses, et le délégué syndical demande « un démenti, ou une confirmation, mais quelque chose ».`,
    tags: { actes: [3] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Réunion générale, chiffres sur table et questions ouvertes`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 6 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `« La direction ne commente pas les rumeurs »`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -8 },
          { type: 'CAPACITE_MULT', facteur: 0.95, moisDuree: 2 },
        ],
      },
      {
        libelle: `Démentir par un courriel de trois lignes`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -3 }],
      },
    ],
  },
  {
    id: 'demission-collective',
    titre: `Cinq lettres recommandées, même jour, même modèle`,
    expediteur: `Le service courrier, qui a d'abord cru à une erreur de La Poste`,
    corps: `Cinq démissions sont arrivées par le même relevé, rédigées sur le même modèle téléchargé, jusqu'à la coquille commune au deuxième paragraphe. L'équipe suit son chef, parti fonder une structure « plus agile, plus humaine, plus proche du terrain » — c'est-à-dire concurrente. Les intéressés exécuteront leur préavis « dans un esprit constructif », formulation dont le service RH apprécie modérément l'élasticité.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Contre-proposer individuellement à ceux qui hésitent`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.03, moisDuree: 6 },
          { type: 'CAPACITE_MULT', facteur: 0.93, moisDuree: 2 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Laisser partir et réorganiser le service`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.85, moisDuree: 3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -5 },
        ],
      },
    ],
  },
  {
    id: 'depart-bras-droit',
    titre: `Votre bras droit rejoint le concurrent`,
    expediteur: `Votre directeur commercial — courriel envoyé un dimanche à 22 h 47`,
    corps: `Votre directeur commercial vous annonce, « avec beaucoup d'émotion et après mûre réflexion », son départ chez votre principal concurrent, où l'attendent « de nouveaux défis » ainsi que, accessoirement, votre grille tarifaire mémorisée et son carnet d'adresses. La clause de non-concurrence figurait à l'ordre du jour d'une réunion de 2024, reportée. Le pot de départ est déjà organisé — par lui.`,
    tags: { actes: [3] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Contre-offre à la hauteur de la trahison`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 12 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Accepter le départ avec une élégance calculée`,
        effets: [
          { type: 'DEPART_DIRECTEUR', poste: 'COMMERCIAL' },
          { type: 'DEMANDE_MULT', facteur: 0.92, moisDuree: 3 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Le laisser partir, puis saisir le tribunal de commerce`,
        effets: [
          { type: 'DEPART_DIRECTEUR', poste: 'COMMERCIAL' },
          { type: 'DEPENSE', libelle: `Action en concurrence déloyale — honoraires`, montant: 6000 },
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 3 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
    ],
  },
  {
    id: 'chasseur-tetes',
    titre: `Un cabinet de chasse rôde autour de votre directeur de production`,
    expediteur: `Cabinet de recrutement — appel « strictement confidentiel » transféré par erreur`,
    corps: `Un cabinet de chasse de têtes a approché votre directeur de production pour « une opportunité unique dans un groupe en hypercroissance ». Vous l'apprenez parce que l'assistante du cabinet, victime de la saisie semi-automatique, vous a adressé le compte rendu d'entretien. L'intéressé y est décrit comme « ouvert à la discussion », ce qui, en langage de chasseur, signifie qu'il a déjà repassé sa chemise.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Revaloriser son package sans attendre qu'il demande`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.015, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Parier sur sa loyauté et n'en rien dire`,
        effets: [
          { type: 'DEPART_DIRECTEUR', poste: 'PRODUCTION' },
          { type: 'CAPACITE_MULT', facteur: 0.93, moisDuree: 2 },
        ],
      },
      {
        libelle: `Le promouvoir au comité de direction, avec le titre`,
        effets: [
          { type: 'DEPENSE', libelle: `Promotion au comité de direction — accompagnement`, montant: 3000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 3 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
    ],
  },
  {
    id: 'penurie-recrutement',
    titre: `Huit postes ouverts, zéro candidature exploitable`,
    expediteur: `Service recrutement — point mensuel des postes non pourvus`,
    corps: `Le point mensuel du recrutement tient en une ligne : huit postes ouverts depuis quatre mois, onze candidatures, dont trois pour un poste qui n'existe pas et une rédigée par une intelligence artificielle qui postule, semble-t-il, partout. Les concurrents surenchérissent sur les salaires d'embauche, et l'intérim répond « on vous rappelle », au futur de moins en moins proche.`,
    tags: { actes: [3] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Relever les salaires d'embauche — et donc, bientôt, les autres`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.04, moisDuree: 6 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Recourir massivement à l'intérim, au coefficient du moment`,
        effets: [{ type: 'COUT_MULT', facteur: 1.06, moisDuree: 3 }],
      },
      {
        libelle: `Laisser les postes vacants et lisser la charge`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.9, moisDuree: 3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'job-dating-france-travail',
    titre: `Proposition de partenariat — job dating et préparation à l'emploi`,
    expediteur: `France Travail — agence de votre bassin d'emploi`,
    corps: `Madame, Monsieur, votre agence France Travail vous propose d'organiser conjointement un « job dating » sectoriel, assorti d'une préparation opérationnelle à l'emploi financée pour les candidats retenus. Le dispositif a fait ses preuves ailleurs, les statistiques sont jointes en annexe, et la salle polyvalente est déjà réservée — il ne manque que votre réponse. France Travail vous remercie de votre coopération.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Participer et former les recrues via le dispositif financé`,
        effets: [
          { type: 'DEPENSE', libelle: `Job dating et parcours d'intégration`, montant: 2500 },
          { type: 'ENERGIE_DELTA', delta: -3 },
          { type: 'CAPACITE_MULT', facteur: 1.06, moisDuree: 4 },
        ],
      },
      {
        libelle: `Envoyer une plaquette et des regrets sincères`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  // ————— Conflits, contrôles & justice —————
  {
    id: 'prudhommes-convocation',
    titre: `Convocation devant le conseil de prud'hommes`,
    expediteur: `Conseil de prud'hommes — greffe, section encadrement`,
    corps: `Madame, Monsieur, vous êtes convoqué devant le bureau de conciliation et d'orientation à la suite de la requête d'un ancien salarié, lequel conteste son licenciement et sollicite diverses indemnités dont le total, additionné par ses soins, excède sensiblement vos provisions. Votre présence ou celle de votre représentant est requise. Le greffe vous remercie de bien vouloir vous munir du contrat de travail, des avenants, et de votre sérénité.`,
    tags: { actes: [3] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Négocier une transaction avant l'audience`,
        effets: [
          { type: 'DEPENSE', libelle: `Transaction prud'homale — indemnité et honoraires`, montant: 12_000 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Plaider — le dossier est solide, l'avocat confiant`,
        effets: [
          { type: 'DEPENSE', libelle: `Défense prud'homale — honoraires d'avocat`, montant: 4000 },
          { type: 'ENERGIE_DELTA', delta: -6 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'inspection-travail',
    titre: `Contrôle de l'inspection du travail`,
    expediteur: `DREETS — inspection du travail, section compétente pour votre établissement`,
    corps: `Madame, Monsieur, l'inspectrice du travail territorialement compétente se présentera dans votre établissement afin de vérifier l'application de la législation du travail : registres, durée du travail, affichages obligatoires et document unique d'évaluation des risques professionnels. En application de l'article L. 8113-1 du code du travail, elle n'a pas à annoncer son passage ; le présent courrier est donc une courtoisie, dont il conviendra de ne pas tirer de conclusions générales. L'inspection du travail vous remercie de votre coopération.`,
    tags: { actes: [3] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Tout présenter, y compris le DUERP à jour de ce matin`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -3 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Expliquer que le DUERP est « en cours d'actualisation depuis 2023 »`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -5 },
          { type: 'DEPENSE', libelle: `Mise en demeure — régularisations sociales`, montant: 3500 },
        ],
      },
    ],
  },
  {
    id: 'audit-cac-surprise',
    titre: `Contrôle inopiné du commissaire aux comptes`,
    expediteur: `Cabinet Steinmetz & Associés — commissariat aux comptes`,
    corps: `Madame, Monsieur, dans le cadre de notre mission légale de certification et conformément à nos normes d'exercice professionnel, nous procéderons à un contrôle inopiné portant sur la trésorerie, les procédures d'encaissement et le respect des délais de règlement. Le caractère inopiné dudit contrôle nous conduit, par définition, à ne pas vous en communiquer la date — le présent courrier vaut information de principe. Nous vous remercions de votre coopération, dont nous n'attendons pas moins.`,
    tags: { actes: [3] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Ouvrir les livres — tous les livres`,
        effets: [
          { type: 'AUDIT_CAC' },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Demander 48 heures « pour préparer la salle de réunion »`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -2 },
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'AUDIT_CAC' },
        ],
      },
    ],
  },
  {
    id: 'cnil-controle',
    titre: `Mission de contrôle de la CNIL`,
    expediteur: `Commission nationale de l'informatique et des libertés — service des contrôles`,
    corps: `Madame, Monsieur, une délégation de la Commission procédera à un contrôle sur place portant sur la vidéosurveillance de vos ateliers ainsi que sur votre fichier de prospection, dont l'ampleur — signalée par trois plaintes concordantes — suggère une conception extensive de la notion de « client potentiel ». Vous voudrez bien tenir à disposition le registre des traitements, s'il existe, et la preuve du consentement des personnes concernées, si elle existe aussi.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Coopérer pleinement et désigner un délégué à la protection des données`,
        effets: [
          { type: 'DEPENSE', libelle: `Mise en conformité RGPD — DPO externalisé`, montant: 6000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Débrancher discrètement trois caméras avant la visite`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -6 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'index-egalite-publication',
    titre: `Index de l'égalité professionnelle — rappel avant publication`,
    expediteur: `DREETS — pôle politique du travail`,
    corps: `Madame, Monsieur, nous vous rappelons votre obligation de calculer et publier, avant le 1er mars, l'index de l'égalité professionnelle entre les femmes et les hommes. Il ressort de votre déclaration provisoire un score inférieur au minimum de ${INDEX_EGALITE.scoreMin} points, situation qui, si elle persistait, exposerait votre entreprise à une pénalité pouvant atteindre ${INDEX_EGALITE.penaliteMaxPctMasseSalariale * 100} % de la masse salariale. La DREETS vous remercie de votre coopération.`,
    tags: { actes: [3], effectifMin: 50 },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Corriger les écarts avant publication — enveloppe de rattrapage`,
        effets: [
          { type: 'DEPENSE', libelle: `Enveloppe de rattrapage salarial — index égalité`, montant: 15_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 6 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
      {
        libelle: `Publier tel quel, avec un « plan d'action ambitieux » en PDF`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -4 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  // ————— Sinistres, sécurité & production —————
  {
    id: 'accident-travail',
    titre: `Accident du travail — chute depuis la mezzanine de stockage`,
    expediteur: `Registre des accidents du travail — déclaration n° 2026-114`,
    corps: `Un salarié a chuté de la mezzanine de stockage en voulant attraper « le carton du fond », lequel n'était pas censé se trouver là, pas plus que le salarié d'ailleurs. L'arrêt de travail est de six semaines, le CSE a déclenché une enquête conjointe, et la CARSAT s'est annoncée par un courrier dont la cordialité n'augure rien. Le carton du fond, récupéré, contenait des guirlandes.`,
    tags: { actes: [3] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Plan de prévention complet et consignation de la zone`,
        effets: [
          { type: 'DEPENSE', libelle: `Plan de prévention — garde-corps et formation`, montant: 9000 },
          { type: 'CAPACITE_MULT', facteur: 0.92, moisDuree: 2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 5 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Rouvrir la zone après une rustine et un mot de rappel`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.97, moisDuree: 1 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -6 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'incendie-mineur',
    titre: `Rapport d'intervention — départ de feu dans le local d'archives`,
    expediteur: `Service départemental d'incendie et de secours — centre de secours principal`,
    corps: `Les sapeurs-pompiers sont intervenus à 6 h 12 pour un départ de feu dans votre local d'archives, maîtrisé avant propagation grâce au déclenchement de l'extinction automatique. Les dégâts sont limités : les exercices 2019 et 2020 sont désormais « partiellement solubles », et l'odeur devrait se dissiper « avec le temps ». Le rapport note que la porte coupe-feu était maintenue ouverte par un exemplaire du code du travail, usage que le SDIS déconseille.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Remise aux normes complète et déclaration à l'assurance`,
        effets: [
          { type: 'DEPENSE', libelle: `Remise aux normes incendie — local d'archives`, montant: 12_000 },
          { type: 'TRESO_DELTA', montant: 8000 },
          { type: 'CAPACITE_MULT', facteur: 0.95, moisDuree: 1 },
        ],
      },
      {
        libelle: `Repeindre, aérer, et reporter la mise aux normes`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.97, moisDuree: 1 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'greve-transporteurs',
    titre: `Mouvement national des transports — préavis reconductible`,
    expediteur: `Préfecture — cellule interministérielle de suivi des mouvements sociaux`,
    corps: `Madame, Monsieur, un préavis de grève reconductible a été déposé dans le secteur des transports routiers et collectifs à compter de lundi. Les plateformes logistiques de votre bassin seront filtrées, les lignes de bus « adaptées » — l'adaptation consistant, pour l'essentiel, en leur suppression. Il vous appartient d'anticiper les conséquences sur vos approvisionnements et les déplacements de vos salariés. La préfecture vous remercie de votre compréhension, dont elle ne doute pas.`,
    tags: { actes: [3] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Organiser covoiturage, horaires décalés et stocks tampons`,
        effets: [
          { type: 'DEPENSE', libelle: `Plan de continuité — covoiturage et stocks tampons`, montant: 1500 },
          { type: 'GREVE', joursParMois: 3, moisDuree: 1 },
        ],
      },
      {
        libelle: `Attendre la fin du mouvement en consultant les prévisions`,
        effets: [
          { type: 'GREVE', joursParMois: 6, moisDuree: 1 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'cyber-rancon-groupe',
    titre: `Votre ERP est chiffré — la production tourne sur papier`,
    expediteur: `Cellule de crise informatique — réunie à 3 h 47 du matin`,
    corps: `Un rançongiciel a chiffré l'ERP, la GPAO et, par acquit de conscience, le serveur d'impression. La production tourne sur papier « comme en 1998 », selon le doyen de l'atelier, seul à s'en souvenir. Les attaquants réclament 45 000 € en cryptomonnaie et proposent, littérature commerciale à l'appui, un « service client réactif 24/7 ». Votre assureur cyber rappelle l'existence d'une franchise, l'ANSSI celle d'une obligation de signalement.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Porter plainte, signaler à l'ANSSI et restaurer les sauvegardes`,
        effets: [
          { type: 'DEPENSE', libelle: `Réponse à incident — prestataire et restauration`, montant: 18_000 },
          { type: 'CAPACITE_MULT', facteur: 0.75, moisDuree: 2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Payer la rançon, discrètement, et n'en parler à personne`,
        effets: [
          { type: 'TRESO_DELTA', montant: -45_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -8 },
          { type: 'CAPACITE_MULT', facteur: 0.9, moisDuree: 1 },
          { type: 'REPUTATION_DELTA', delta: -0.2 },
        ],
      },
    ],
  },
  {
    id: 'erp-migration',
    titre: `Migration ERP — avenant n° 7 au forfait « clés en main »`,
    expediteur: `Votre intégrateur ERP — direction de la relation client, service des avenants`,
    corps: `Votre intégrateur vous transmet l'avenant n° 7 au projet de migration, initialement vendu « clés en main, quatre mois, périmètre fermé ». Dix-huit mois plus tard, la paie de mars est sortie deux fois, l'inventaire affiche des quantités négatives que le prestataire qualifie de « conceptuellement intéressantes », et le mot « recette » a perdu toute connotation culinaire. L'avenant couvre « la stabilisation », notion dont la définition figure à l'avenant n° 8.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Payer l'avenant et exiger un directeur de projet senior`,
        effets: [
          { type: 'DEPENSE', libelle: `Avenant n° 7 — stabilisation ERP`, montant: 15_000 },
          { type: 'CAPACITE_MULT', facteur: 0.95, moisDuree: 2 },
        ],
      },
      {
        libelle: `Geler le projet et revenir aux tableurs, provisoirement pour toujours`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.9, moisDuree: 3 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'burnout-encadrement',
    titre: `Alerte du médecin du travail — épuisement de l'encadrement intermédiaire`,
    expediteur: `Service de prévention et de santé au travail — le médecin du travail`,
    corps: `Madame, Monsieur, à la suite de l'arrêt longue durée de votre chef d'atelier, je vous alerte, au titre de l'article L. 4624-9 du code du travail, sur la charge pesant sur l'encadrement intermédiaire de votre entreprise : les visites font apparaître des amplitudes horaires « remarquables », au sens où on les remarque. Je vous invite à en tirer les conséquences organisationnelles. Le présent courrier est versé au dossier médical en santé au travail.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Recruter un adjoint et alléger les plannings`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 6 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 5 },
        ],
      },
      {
        libelle: `Répartir la charge « temporairement » sur les volontaires désignés`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.94, moisDuree: 2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -5 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'decret-tertiaire-audit',
    titre: `Relance automatique n° 3 — déclaration des consommations énergétiques`,
    expediteur: `ADEME — plateforme OPERAT, courriel généré automatiquement`,
    corps: `Madame, Monsieur, sauf erreur de notre part, votre établissement n'a pas déclaré ses consommations énergétiques sur la plateforme OPERAT au titre du dispositif éco-énergie tertiaire. Il s'agit de la troisième relance ; la première évoquait un oubli, la deuxième une négligence, celle-ci s'abstient de qualifier. Nous vous rappelons que l'absence de déclaration expose votre entreprise à la publication de son nom sur un site étatique dédié, selon le principe éprouvé du « name and shame ». L'ADEME vous remercie de votre coopération.`,
    tags: { actes: [3] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Missionner un bureau d'études et déclarer dans le mois`,
        effets: [
          { type: 'DEPENSE', libelle: `Audit énergétique et déclaration OPERAT`, montant: 8000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Classer la relance avec les deux précédentes`,
        effets: [{ type: 'SCORE_LEGALITE_DELTA', delta: -3 }],
      },
    ],
  },
  // ————— Croissance, subventions & rayonnement —————
  {
    id: 'france-2030-subvention',
    titre: `Notification d'attribution — appel à projets France 2030`,
    expediteur: `Secrétariat général pour l'investissement — programme France 2030`,
    corps: `Madame, Monsieur, nous avons le plaisir de vous notifier que votre dossier « industrialisation et souveraineté productive » a été retenu au titre du programme France 2030. La convention jointe prévoit le versement d'une subvention de ${FRANCE_2030.subventionMin.toLocaleString('fr-FR')} €, subordonné à l'atteinte de jalons semestriels, à la production de rapports d'avancement et à la conservation de l'ensemble des pièces pendant dix ans. Le Secrétariat général pour l'investissement vous adresse ses félicitations républicaines.`,
    tags: { actes: [3] },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Signer la convention et tenir les jalons`,
        effets: [
          { type: 'SUBVENTION', libelle: `Subvention France 2030 — premier versement`, montant: FRANCE_2030.subventionMin },
          { type: 'DEPENSE', libelle: `Reporting France 2030 — assistance au suivi des jalons`, montant: 3000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Renoncer — dix ans d'archivage, c'est une carrière`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 2 }],
      },
    ],
  },
  {
    id: 'certification-qualite',
    titre: `Vos grands comptes exigent la certification ISO 9001`,
    expediteur: `Direction des achats de votre premier client — courrier type « fournisseurs stratégiques »`,
    corps: `Votre principal donneur d'ordre vous informe que le référencement 2027 de ses « fournisseurs stratégiques » sera conditionné à la certification ISO 9001, la lettre précisant qu'« aucune dérogation ne sera accordée, sauf dérogation ». L'organisme certificateur consulté propose un audit initial, un audit de suivi, un audit de renouvellement, et laisse entrevoir un horizon entièrement composé d'audits.`,
    tags: { actes: [3] },
    poids: 4,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Lancer la démarche complète de certification`,
        effets: [
          { type: 'DEPENSE', libelle: `Certification ISO 9001 — conseil et audit initial`, montant: 22_000 },
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'DEMANDE_MULT', facteur: 1.12, moisDuree: 6 },
          { type: 'REPUTATION_DELTA', delta: 0.3 },
        ],
      },
      {
        libelle: `Répondre « nos processus sont aux standards ISO », sans certificat`,
        effets: [{ type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 3 }],
      },
    ],
  },
  {
    id: 'salon-international',
    titre: `Invitation — pavillon national au salon international de Munich`,
    expediteur: `Business France — département filières industrielles`,
    corps: `Madame, Monsieur, Business France vous propose un emplacement sur le pavillon national du prochain salon international de votre filière, à Munich. Le stand est partiellement subventionné, l'interprète est mutualisé, et le règlement précise que « le café servi sur le pavillon France sera du café » — mention née, semble-t-il, d'un précédent. Les exposants de l'édition précédente déclarent un carnet de commandes « transformé », sans préciser dans quoi.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Réserver le stand complet, équipe commerciale au grand complet`,
        effets: [
          { type: 'DEPENSE', libelle: `Salon international de Munich — stand et déplacement`, montant: 18_000 },
          { type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 4 },
          { type: 'ENERGIE_DELTA', delta: -6 },
        ],
      },
      {
        libelle: `Envoyer le directeur commercial seul, avec des plaquettes`,
        effets: [
          { type: 'DEPENSE', libelle: `Salon de Munich — participation légère`, montant: 4000 },
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 2 },
        ],
      },
      {
        libelle: `Décliner poliment, Munich attendra`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'contrat-cadre-export',
    titre: `Proposition de contrat-cadre — donneur d'ordre européen`,
    expediteur: `Service achats groupe — direction des approvisionnements, Rotterdam`,
    corps: `Un donneur d'ordre européen vous propose un contrat-cadre de trois ans portant sur des volumes équivalents au double de votre production actuelle pour sa gamme. Le paiement s'effectue à soixante jours fin de mois, les pénalités logistiques figurent à l'annexe 12, et la clause de révision des prix à l'annexe 14, laquelle renvoie à l'annexe 12. Le service achats se déclare « impatient de construire ce partenariat », l'impatience étant, comme les pénalités, contractuelle.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Signer — l'usine suivra, elle a toujours suivi`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 6 },
          { type: 'CLIENT_RETARD', ratioFactures: 0.4, joursRetard: 60 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Négocier des volumes progressifs sur dix-huit mois`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.1, moisDuree: 6 },
          { type: 'CLIENT_RETARD', ratioFactures: 0.2, joursRetard: 30 },
        ],
      },
      {
        libelle: `Refuser : un client à 40 % du CA n'est plus un client, c'est un employeur`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'classement-employeurs',
    titre: `Palmarès régional des employeurs — votre entreprise pressentie`,
    expediteur: `Magazine économique régional — rédaction en chef, dossiers spéciaux`,
    corps: `La rédaction prépare son palmarès annuel des « employeurs où il fait bon travailler » et votre entreprise figure dans la présélection, sur la foi d'avis en ligne dont l'authenticité a été « vérifiée dans la mesure du possible ». Le dossier suppose une visite de la rédaction, des témoignages de salariés choisis par eux et non par vous — la nuance est soulignée deux fois — et une photographie du dirigeant « dans un cadre naturel », c'est-à-dire l'atelier.`,
    tags: { actes: [3] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Jouer le jeu, portes ouvertes et témoignages libres`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 4 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Décliner — la discrétion est une stratégie`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'mecenat-local',
    titre: `Appel au mécénat — rénovation du gymnase municipal`,
    expediteur: `La commune — cabinet du maire, mission mécénat et partenariats`,
    corps: `Madame, Monsieur, dans le cadre de la rénovation du gymnase municipal, la commune sollicite les fleurons économiques du territoire, au premier rang desquels votre entreprise, dont le rayonnement n'a d'égal que — le paragraphe continue ainsi quelque temps. En contrepartie, votre nom figurera sur une plaque apposée à proximité du panier de basket, emplacement décrit comme « très exposé », notamment aux ballons.`,
    tags: { actes: [3] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Devenir mécène principal, plaque dorée comprise`,
        effets: [
          { type: 'DEPENSE', libelle: `Mécénat — rénovation du gymnase municipal`, montant: 10_000 },
          { type: 'REPUTATION_DELTA', delta: 0.3 },
        ],
      },
      {
        libelle: `Faire un don modeste et anonyme`,
        effets: [
          { type: 'DEPENSE', libelle: `Don — rénovation du gymnase municipal`, montant: 2000 },
          { type: 'ENERGIE_DELTA', delta: 1 },
        ],
      },
      {
        libelle: `Invoquer la conjoncture, avec regrets appuyés`,
        effets: [{ type: 'REPUTATION_DELTA', delta: -0.1 }],
      },
    ],
  },
  {
    id: 'seminaire-cohesion',
    titre: `Proposition de séminaire de cohésion — slide 47 sur 63`,
    expediteur: `Votre direction des ressources humaines — présentation intitulée « Vision & Alignement »`,
    corps: `Votre DRH propose un séminaire de cohésion combinant accrobranche, atelier fresque participative et « moment d'intelligence collective en mode bocal ». Le devis distingue trois formules, dont la première s'intitule « Essentielle » — ce qui en dit long sur les deux autres. Le CSE soutient l'initiative, l'encadrement la redoute, et la fresque participative n'a encore blessé personne, statistiquement.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Trois jours, formule « Signature », familles conviées le samedi`,
        effets: [
          { type: 'DEPENSE', libelle: `Séminaire de cohésion — formule complète`, montant: 25_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 8 },
          { type: 'ENERGIE_DELTA', delta: 3 },
        ],
      },
      {
        libelle: `Une journée, sans la soirée open bar`,
        effets: [
          { type: 'DEPENSE', libelle: `Séminaire de cohésion — formule Essentielle`, montant: 7000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 3 },
        ],
      },
      {
        libelle: `Un courriel de remerciements chaleureux à toutes les équipes`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -2 }],
      },
    ],
  },
  {
    id: 'anniversaire-entreprise',
    titre: `Les vingt ans de l'entreprise approchent`,
    expediteur: `Le comité d'organisation officieux des vingt ans, déjà constitué sans vous`,
    corps: `L'entreprise fêtera ses vingt ans cette année. Les anciens veulent une fête avec les familles, le CSE suggère « un geste fort sur le pouvoir d'achat », et votre banquier, consulté par erreur, propose un simple courriel. Un comité d'organisation officieux s'est constitué ; il dispose d'un rétroplanning, d'un groupe de discussion et d'une maquette de banderole, toutes choses qu'il vous présentera « pour validation », le mot étant entendu au sens décoratif.`,
    tags: { actes: [3] },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Grande fête — familles, anciens et discours ému`,
        effets: [
          { type: 'DEPENSE', libelle: `Fête des vingt ans de l'entreprise`, montant: 18_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 10 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
        ],
      },
      {
        libelle: `Prime exceptionnelle plutôt qu'une fête`,
        effets: [
          { type: 'DEPENSE', libelle: `Prime exceptionnelle des vingt ans`, montant: 30_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 7 },
        ],
      },
      {
        libelle: `Un gâteau, un discours, et retour aux ateliers`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
          { type: 'ENERGIE_DELTA', delta: 1 },
        ],
      },
    ],
  },
  // ————— P8 — vie sociale (médecine du travail, formation, ergonomie, organisation) —————
  {
    id: 'medecine-travail-rattrapage',
    titre: `Mise en demeure amicale — visites médicales en souffrance`,
    expediteur: `Service de prévention et de santé au travail interentreprises`,
    corps: `Madame, Monsieur, le suivi de vos effectifs fait apparaître un retard significatif dans les visites d'information et de prévention, certains salariés n'ayant « jamais rencontré la médecine du travail autrement qu'en affiche ». Nous vous proposons un rattrapage groupé sur deux journées, sous réserve de disponibilité de notre médecin, lui-même en attente de renfort depuis 2019.`,
    tags: { actes: [2, 3] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Organiser le rattrapage groupé sur site`,
        effets: [
          { type: 'DEPENSE', libelle: `Rattrapage des visites médicales — deux journées sur site`, montant: 3500 },
          { type: 'CAPACITE_MULT', facteur: 0.97, moisDuree: 1 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 3 },
        ],
      },
      {
        libelle: `Étaler les convocations sur l'année`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
        ],
      },
      {
        libelle: `Reporter : personne n'est malade, preuve que tout va bien`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -4 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'formation-securite-obligatoire',
    titre: `Suivi des formations obligatoires — tableau au rouge`,
    expediteur: `Votre responsable sécurité — tableau de suivi en pièce jointe, cellules rouges`,
    corps: `Le tableau de suivi des formations obligatoires vire au rouge : sauveteurs secouristes du travail à recycler, guide-files à désigner, exercice d'évacuation « à réaliser dans des délais rapprochés ». Le dernier exercice remonte à un temps où l'alarme fonctionnait, ce qui simplifiait l'exercice.`,
    tags: { actes: [2, 3] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Bloquer deux jours et former tout le monde`,
        effets: [
          { type: 'DEPENSE', libelle: `Formations sécurité — secourisme et évacuation`, montant: 6000 },
          { type: 'CAPACITE_MULT', facteur: 0.95, moisDuree: 1 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 4 },
        ],
      },
      {
        libelle: `Former le strict minimum réglementaire`,
        effets: [
          { type: 'DEPENSE', libelle: `Formations sécurité — module minimal`, montant: 1500 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
        ],
      },
      {
        libelle: `Repousser au trimestre prochain, encore`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'ergonome-rapport-tms',
    titre: `Rapport d'ergonomie — troubles musculo-squelettiques en hausse`,
    expediteur: `Le cabinet d'ergonomie mandaté par le CSE — rapport de 60 pages, résumé en 58`,
    corps: `Le rapport commandé par le CSE conclut à une progression des troubles musculo-squelettiques « imputable aux postes, non aux personnes », et recommande sièges réglables, tapis antifatigue et rotation des tâches. Le chiffrage figure en annexe, à côté d'une photographie de votre meilleur établi, prise sous un angle accusateur.`,
    tags: { actes: [2, 3], effectifMin: 11 },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Financer le plan ergonomie complet`,
        effets: [
          { type: 'DEPENSE', libelle: `Plan ergonomie — postes et équipements`, montant: 18_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 8 },
          { type: 'CAPACITE_MULT', facteur: 1.03, moisDuree: 12 },
        ],
      },
      {
        libelle: `Traiter les trois postes les plus critiques`,
        effets: [
          { type: 'DEPENSE', libelle: `Aménagement des postes critiques`, montant: 5000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 3 },
        ],
      },
      {
        libelle: `Classer le rapport dans une armoire ergonomique`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -8 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -2 },
        ],
      },
    ],
  },
  {
    id: 'semaine-quatre-jours-pilote',
    titre: `Pétition interne — expérimentation de la semaine de quatre jours`,
    expediteur: `Un collectif de salariés — pétition, 87 signatures dont deux illisibles`,
    corps: `Un collectif de salariés propose l'expérimentation de la semaine de quatre jours, études à l'appui, dont une menée « sur un échantillon de nous-mêmes ». La pétition promet productivité maintenue et fidélisation record. Le directeur de production a annoté la marge d'un seul mot, souligné deux fois.`,
    tags: { actes: [3] },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Lancer un pilote de six mois sur un service`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 10 },
          { type: 'CAPACITE_MULT', facteur: 0.97, moisDuree: 6 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Proposer du télétravail en contrepartie du statu quo`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: 3 }],
      },
      {
        libelle: `Refuser : la semaine a cinq jours depuis 1936`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -7 }],
      },
    ],
  },
  {
    id: 'barometre-social-restitution',
    titre: `Résultats du baromètre social — synthèse « contrastée »`,
    expediteur: `Le cabinet du baromètre social — restitution en diaporama, diapositive 12 masquée`,
    corps: `Le baromètre social annuel affiche un taux de participation record et des résultats que le cabinet qualifie de « contrastés » : fierté d'appartenance élevée, confiance dans la stratégie « perfectible », et un verbatim anonyme cité trois fois en comité de direction, dont chacun croit connaître l'auteur.`,
    tags: { actes: [3] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Restituer à tous et ouvrir trois chantiers concrets`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 7 },
        ],
      },
      {
        libelle: `Communiquer les points positifs uniquement`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -4 }],
      },
      {
        libelle: `Commander un contre-baromètre plus flatteur`,
        effets: [
          { type: 'DEPENSE', libelle: `Contre-baromètre social — cabinet complaisant`, montant: 8000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -6 },
        ],
      },
    ],
  },
  {
    id: 'signalement-alerte-interne',
    titre: `Signalement reçu sur la ligne d'alerte interne`,
    expediteur: `Le référent harcèlement du CSE — entretien demandé « aujourd'hui si possible »`,
    corps: `Le référent du CSE vous informe d'un signalement visant un encadrant, pour des faits que plusieurs témoignages décrivent de manière concordante. La procédure impose une enquête interne, la protection des témoins et une stricte confidentialité, trois exigences que la machine à café a déjà partiellement compromises.`,
    tags: { actes: [2, 3], effectifMin: 11 },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Ouvrir une enquête interne irréprochable`,
        effets: [
          { type: 'DEPENSE', libelle: `Enquête interne — signalement d'alerte`, montant: 7000 },
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 6 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Confier l'enquête à un cabinet externe`,
        effets: [
          { type: 'DEPENSE', libelle: `Enquête externe — cabinet spécialisé`, montant: 15_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 4 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Étouffer : « c'est un excellent élément »`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -15 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -8 },
          { type: 'REPUTATION_DELTA', delta: -0.3 },
        ],
      },
    ],
  },
  // ————— P8 — vie commerciale (appels d'offres, grands comptes, salons) —————
  {
    id: 'appel-offres-departement',
    titre: `Avis d'appel public à la concurrence — marché départemental`,
    expediteur: `Conseil départemental — plateforme des marchés publics, jeton d'horodatage`,
    corps: `Le département publie un marché à bons de commande dans votre spécialité, alloti « pour favoriser l'accès des PME », en quatorze lots dont le règlement de consultation pèse davantage que votre plaquette commerciale. La remise des offres est fixée à 12 h 00, heure du serveur, lequel a ses habitudes de saturation à 11 h 58.`,
    tags: { actes: [2, 3] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Monter le dossier en interne, nuits comprises`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -6 },
          { type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 8 },
        ],
      },
      {
        libelle: `Mandater un consultant appels d'offres`,
        effets: [
          { type: 'DEPENSE', libelle: `Consultant — réponse au marché départemental`, montant: 6000 },
          { type: 'DEMANDE_MULT', facteur: 1.15, moisDuree: 8 },
        ],
      },
      {
        libelle: `Passer son tour cette année`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'grand-compte-plan-progres',
    titre: `Convocation au « plan de progrès fournisseur »`,
    expediteur: `Direction des achats de votre premier client — salle Alpha, sans fenêtre`,
    corps: `Votre premier client vous convie à son « plan de progrès fournisseur » : effort tarifaire à deux chiffres, allongement « raisonnable » des délais de règlement et engagement de volumes « à confirmer chaque trimestre ». La réunion est prévue dans une salle sans fenêtre, le café étant, lui aussi, en cours de renégociation.`,
    tags: { actes: [2, 3] },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Céder sur les prix contre les volumes`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.12, moisDuree: 12 },
          { type: 'COUT_MULT', facteur: 1.04, moisDuree: 12 },
          { type: 'CLIENT_RETARD', ratioFactures: 0.4, joursRetard: 30 },
        ],
      },
      {
        libelle: `Tenir bon, dossier de coûts à l'appui`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 3 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
      {
        libelle: `Diversifier le portefeuille en urgence`,
        effets: [
          { type: 'DEPENSE', libelle: `Prospection accélérée — réduction de dépendance client`, montant: 8000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 6 },
        ],
      },
    ],
  },
  {
    id: 'salon-regional-pavillon',
    titre: `Salon régional — proposition de pavillon collectif`,
    expediteur: `Chambre de commerce et d'industrie — offre « clé en main »`,
    corps: `La chambre de commerce vous propose un stand sur le pavillon collectif du salon régional : moquette comprise, badge exposant, et voisinage immédiat avec votre concurrent principal, l'ordre alphabétique ayant le sens de l'humour. L'an dernier, le salon a accueilli « douze mille visiteurs professionnels », dont une proportion non publiée venait pour les échantillons gratuits.`,
    tags: { actes: [2, 3] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Prendre le stand et soigner la démonstration`,
        effets: [
          { type: 'DEPENSE', libelle: `Stand — pavillon collectif du salon régional`, montant: 4500 },
          { type: 'DEMANDE_MULT', facteur: 1.12, moisDuree: 4 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Visiter en badge « visiteur », carnet en main`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'DEMANDE_MULT', facteur: 1.03, moisDuree: 2 },
        ],
      },
      {
        libelle: `Ignorer le salon et son ordre alphabétique`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'centrale-achat-referencement',
    titre: `Proposition de référencement — centrale d'achat nationale`,
    expediteur: `La centrale d'achat — contrat type, marges types, conditions non typiques`,
    corps: `Une centrale d'achat nationale propose de vous référencer : accès à l'ensemble de son réseau, volumes « transformants », et en contrepartie une remise de référencement, une participation aux frais de catalogue et une « contribution à la dynamique commerciale », triptyque dont l'addition figure en petits caractères cumulatifs.`,
    tags: { actes: [2, 3] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Signer : les volumes absorberont les remises`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.2, moisDuree: 12 },
          { type: 'COUT_MULT', facteur: 1.05, moisDuree: 12 },
        ],
      },
      {
        libelle: `Négocier ligne à ligne le triptyque`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'DEMANDE_MULT', facteur: 1.1, moisDuree: 12 },
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 12 },
        ],
      },
      {
        libelle: `Décliner et rester maître de ses marges`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'client-historique-rachete',
    titre: `Votre client historique passe sous pavillon groupe`,
    expediteur: `Le nouveau directeur des achats du client — courrier « à valeur de préavis »`,
    corps: `Votre client historique vient d'être racheté. Le nouveau directeur des achats « remet à plat l'ensemble du panel fournisseurs », expression accompagnée d'un questionnaire de trente-deux pages et d'une grille tarifaire cible « alignée sur les standards du groupe », standards dont la lecture suggère qu'ils achètent à perte.`,
    tags: { actes: [2, 3] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Remplir le questionnaire et défendre sa place au panel`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'DEMANDE_MULT', facteur: 0.97, moisDuree: 6 },
          { type: 'CLIENT_RETARD', ratioFactures: 0.3, joursRetard: 30 },
        ],
      },
      {
        libelle: `S'aligner sur la grille cible`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 6 },
          { type: 'COUT_MULT', facteur: 1.06, moisDuree: 12 },
        ],
      },
      {
        libelle: `Acter la perte et prospecter ailleurs`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.9, moisDuree: 4 },
          { type: 'DEPENSE', libelle: `Plan de prospection — remplacement du client historique`, montant: 5000 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'trophee-entreprise-annee',
    titre: `Nomination — trophées de l'entreprise de l'année`,
    expediteur: `Le jury des trophées — invitation, tenue de ville exigée`,
    corps: `Votre entreprise est nommée aux trophées régionaux de l'entreprise de l'année, catégorie « croissance responsable ». La cérémonie comprend un dîner assis, trois discours et une vidéo de présentation « d'une minute trente maximum », durée dont chaque lauréat précédent s'est affranchi avec émotion.`,
    tags: { actes: [3] },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Préparer la vidéo et remplir une table de collaborateurs`,
        effets: [
          { type: 'DEPENSE', libelle: `Trophées régionaux — table et vidéo de présentation`, montant: 2500 },
          { type: 'REPUTATION_DELTA', delta: 0.3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 5 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Envoyer un représentant sobre`,
        effets: [{ type: 'REPUTATION_DELTA', delta: 0.1 }],
      },
    ],
  },
  {
    id: 'cgv-obsoletes-litige',
    titre: `Alerte de votre avocat — conditions générales d'un autre temps`,
    expediteur: `Votre avocat d'affaires — courriel, objet : « URGENT (vraiment) »`,
    corps: `À l'occasion d'un litige client, votre avocat découvre que vos conditions générales de vente datent de la création de l'entreprise, mentionnent une monnaie disparue dans une clause et renvoient à un article de loi abrogé. Sa recommandation tient en une phrase, son devis en une autre.`,
    tags: { actes: [2, 3] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Refondre les CGV et former les commerciaux`,
        effets: [
          { type: 'DEPENSE', libelle: `Refonte des conditions générales de vente`, montant: 5500 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 3 },
        ],
      },
      {
        libelle: `Corriger la clause monétaire, garder le reste`,
        effets: [
          { type: 'DEPENSE', libelle: `Correction ponctuelle des CGV`, montant: 800 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
        ],
      },
      {
        libelle: `Continuer : personne ne lit les CGV`,
        effets: [{ type: 'SCORE_LEGALITE_DELTA', delta: -4 }],
      },
    ],
  },
]

// ————————————————————————————————— Pool acte IV (P5) —————————————————————————————————
// ETI de 250 à 999 salariés en croissance externe : holding, filiales, pool bancaire, fisc
// de groupe. Les montants d'effets sont du DESIGN à l'échelle acte IV (six à sept chiffres) ;
// les valeurs LÉGALES (seuils de concentration, covenants, régimes de groupe, fenêtre GAP)
// restent des références vers GROWTH_2026 / LEGAL_FR_2026 — règle R1.

const HOLDINGS = GROWTH_2026.holdings
const INTEGRATION_FISCALE = HOLDINGS.integrationFiscale
const CONCENTRATIONS = HOLDINGS.controleConcentrations
const DUTREIL = HOLDINGS.pacteDutreil
const APPORT_CESSION = HOLDINGS.apportCession150OBTer
const LBO_2026 = GROWTH_2026.lbo
const [GAP_FENETRE_MIN_MOIS, GAP_FENETRE_MAX_MOIS] = GROWTH_2026.ma.gapActivationFenetreMois
const [OBSERVATION_RJ_MIN_MOIS, OBSERVATION_RJ_MAX_MOIS] = LEGAL_FR_2026.procedures.observationRJMois
const [LEVIER_EBITDA_MIN, LEVIER_EBITDA_MAX] = LBO_2026.levierEbitda
const [TAUX_SENIOR_MIN, TAUX_SENIOR_MAX] = LBO_2026.tauxDetteSenior

// Affichage : fraction → pourcentage entier, nombre au format français, montant en millions.
const pctEntier = (fraction: number): number => Math.round(fraction * 100)
const nombreFR = (valeur: number): string => String(valeur).replace('.', ',')
const enMillionsEuros = (montant: number): number => Math.round(montant / 1_000_000)

export const EVENTS_ACTE_4: EvenementDef[] = [
  // ————— M&A : cibles, garanties, complément de prix —————
  {
    id: 'banquier-affaires-cible',
    titre: `Opportunité strictement confidentielle — projet « Campanule »`,
    expediteur: `Votre banquier d'affaires — ligne directe, ton feutré`,
    corps: `Votre banquier d'affaires « a immédiatement pensé à vous » : une société de votre secteur, dont l'actionnaire fondateur « aborde une réflexion patrimoniale », chercherait un adossement industriel. Le teaser anonymisé permet de l'identifier en huit secondes. Le multiple évoqué est qualifié de « raisonnable au regard des comparables », les comparables n'étant pas joints. Il attend votre retour « sans aucune pression », et rappellera demain.`,
    tags: { actes: [4] },
    poids: 7,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Signer le mandat et ouvrir le dossier`,
        effets: [
          { type: 'DEPENSE', libelle: `Mandat du banquier d'affaires — forfait initial`, montant: 15_000 },
          { type: 'CIBLE_MA_SURGIT' },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Demander le dossier « sans engagement », formule qui engage`,
        effets: [{ type: 'CIBLE_MA_SURGIT' }, { type: 'ENERGIE_DELTA', delta: -2 }],
      },
      {
        libelle: `Décliner : la croissance organique a ses vertus`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'gap-passif-revele',
    titre: `Découverte d'un passif antérieur à la cession — garantie d'actif-passif`,
    expediteur: `Le directeur financier de votre dernière acquisition — porte fermée, voix basse`,
    corps: `Un redressement URSSAF portant sur des exercices ANTÉRIEURS à la cession vient d'être notifié à votre filiale récemment acquise. Le protocole prévoit une garantie d'actif-passif mobilisable dans une fenêtre de ${GAP_FENETRE_MIN_MOIS} à ${GAP_FENETRE_MAX_MOIS} mois — vous êtes dedans, au jour près. Le cédant, joint par téléphone, « tombe des nues », position qu'il occupe confortablement depuis son voilier.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Mettre en œuvre la garantie, avocat en tête de cortège`,
        effets: [
          { type: 'GAP_ACTIVEE', passifPct: 0.15 },
          { type: 'DEPENSE', libelle: `Contentieux — mise en œuvre de la garantie d'actif-passif`, montant: 25_000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Négocier une transaction amiable avec le cédant`,
        effets: [
          { type: 'GAP_ACTIVEE', passifPct: 0.08 },
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
    ],
  },
  {
    id: 'earn-out-conteste',
    titre: `Mise en demeure — complément de prix (earn-out)`,
    expediteur: `Le conseil du cédant de votre dernière acquisition — recommandé, pièces jointes nombreuses`,
    corps: `Le cédant conteste le calcul du complément de prix : votre « EBITDA retraité » retraiterait, selon son conseil, « principalement l'earn-out de son client ». La mise en demeure réclame le solde, les intérêts, et « les égards contractuellement dus ». Une clause d'arbitrage figure page 74 du protocole, que chacun découvre avec un intérêt de circonstance.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Payer le complément réclamé et tourner la page`,
        effets: [{ type: 'DEPENSE', libelle: `Complément de prix (earn-out) versé au cédant`, montant: 150_000 }],
      },
      {
        libelle: `Saisir l'arbitre prévu au protocole`,
        effets: [
          { type: 'DEPENSE', libelle: `Procédure d'arbitrage — complément de prix`, montant: 40_000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Minorer l'EBITDA de la filiale par des refacturations internes`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -7 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -5 },
        ],
      },
    ],
  },
  {
    id: 'reprise-a-la-barre',
    titre: `Appel d'offres de cession — votre concurrent en redressement judiciaire`,
    expediteur: `L'administrateur judiciaire — avis publié, délais courts`,
    corps: `Le tribunal de commerce a ouvert une procédure de redressement judiciaire à l'égard de votre concurrent historique, avec période d'observation de ${OBSERVATION_RJ_MIN_MOIS} à ${OBSERVATION_RJ_MAX_MOIS} mois. L'administrateur judiciaire invite les candidats repreneurs à déposer une offre portant sur les actifs, le carnet de commandes et « tout ou partie des salariés », sous trois semaines. Le dossier de présentation, préparé par le débiteur, décrit une entreprise prospère à un détail près.`,
    tags: { actes: [4] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Déposer une offre de reprise à la barre`,
        effets: [
          { type: 'DEPENSE', libelle: `Offre de reprise à la barre — prix et engagements`, montant: 300_000 },
          { type: 'DEMANDE_MULT', facteur: 1.12, moisDuree: 12 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Ne viser que les clients orphelins, sans les murs`,
        effets: [{ type: 'DEMANDE_MULT', facteur: 1.08, moisDuree: 6 }],
      },
      {
        libelle: `S'abstenir — on ne danse pas sur les cendres`,
        effets: [{ type: 'REPUTATION_DELTA', delta: 0.1 }],
      },
    ],
  },
  {
    id: 'data-room-fuite',
    titre: `Demande de commentaire — « Votre groupe en négociations exclusives ? »`,
    expediteur: `Un journaliste économique — courriel à 18 h 47, bouclage à 20 h`,
    corps: `La rédaction publiera demain un article affirmant que votre groupe négocie une acquisition « sous le nom de code Campanule ». La connaissance du nom de code restreint la liste des suspects aux personnes ayant accès à la data room, soit, d'après votre avocat, quarante-deux conseils, deux banques et un stagiaire. Le journaliste vous offre « l'opportunité de réagir », l'opportunité expirant à 20 h.`,
    tags: { actes: [4] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `« Pas de commentaire », qui en dit long`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.1 },
          { type: 'DEMANDE_MULT', facteur: 0.97, moisDuree: 2 },
        ],
      },
      {
        libelle: `Assumer publiquement la stratégie de croissance externe`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.1 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -4 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Chercher la fuite, journaux d'accès à l'appui`,
        effets: [
          { type: 'DEPENSE', libelle: `Enquête interne — fuite de la data room`, montant: 20_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -6 },
        ],
      },
    ],
  },

  // ————— Dette : covenants, LBO, refinancement, notation —————
  {
    id: 'bris-covenant-pool',
    titre: `Convocation par le pool bancaire — ratios de la documentation de crédit`,
    expediteur: `La banque agent, pour le compte du pool — recommandé avec accusés multiples`,
    corps: `Madame, Monsieur, l'examen de vos dernières remontées comptables laisse craindre un dépassement du ratio dette nette sur EBITDA stipulé à l'article 14.2 de la documentation de crédit (maximum contractuel : ${nombreFR(LBO_2026.covenantDetteNetteSurEbitdaMax)}). L'agent, agissant pour le compte des prêteurs, vous convie à une réunion de place afin d'examiner « les voies et moyens d'un retour à la conformité ». Les prêteurs vous remercient de votre coopération, formule dont ils ne mesurent pas l'ironie.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Présenter un plan d'atterrissage sincère`,
        effets: [{ type: 'BRIS_COVENANT_TEST' }, { type: 'ENERGIE_DELTA', delta: -5 }],
      },
      {
        libelle: `Négocier un waiver, moyennant commission`,
        effets: [
          { type: 'DEPENSE', libelle: `Commission de waiver — pool bancaire`, montant: 40_000 },
          { type: 'BRIS_COVENANT_TEST' },
        ],
      },
      {
        libelle: `Contester la méthode de calcul de l'EBITDA`,
        effets: [
          { type: 'BRIS_COVENANT_TEST' },
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'demarchage-fonds-lbo',
    titre: `Expression d'intérêt — opération de transmission avec effet de levier`,
    expediteur: `Un fonds d'investissement — papier épais, vocabulaire onctueux`,
    corps: `Le fonds « suit votre groupe avec admiration depuis plusieurs trimestres » et propose d'étudier une opération de transmission : holding de reprise, levier de ${LEVIER_EBITDA_MIN} à ${LEVIER_EBITDA_MAX} fois l'EBITDA, dette senior entre ${pctEntier(TAUX_SENIOR_MIN)} et ${pctEntier(TAUX_SENIOR_MAX)} %, et « un alignement d'intérêts total » — l'alignement étant entendu, à la lecture attentive, dans le sens de leurs intérêts. Un déjeuner est proposé, dans un restaurant dont la carte ne mentionne pas les prix.`,
    tags: { actes: [4] },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Ouvrir une data room et écouter le marché`,
        effets: [
          { type: 'DEPENSE', libelle: `Conseils — étude de l'offre du fonds`, montant: 25_000 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Décliner avec courtoisie et classer le papier épais`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
      {
        libelle: `Laisser filtrer l'intérêt du fonds pour tester votre valeur`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.1 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -6 },
        ],
      },
    ],
  },
  {
    id: 'refinancement-opportun',
    titre: `Fenêtre de marché — proposition de refinancement de votre dette`,
    expediteur: `Votre banque de référence — enthousiasme inhabituel, taux en baisse`,
    corps: `Le marché du crédit s'est détendu : votre banque propose de refinancer la dette senior du groupe « à des conditions proches du bas de fourchette », soit ${pctEntier(TAUX_SENIOR_MIN)} %, sous réserve de frais de dossier « usuels » — adjectif qui, en matière bancaire, mérite toujours une lecture attentive. La proposition est valable « tant que la fenêtre reste ouverte », la banque se réservant la météo.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Refinancer et alléger la charge de la dette`,
        effets: [
          { type: 'DEPENSE', libelle: `Frais de dossier — refinancement de la dette senior`, montant: 60_000 },
          { type: 'COUT_MULT', facteur: 0.97, moisDuree: 12 },
        ],
      },
      {
        libelle: `Refinancer ET remonter un dividende exceptionnel (recap)`,
        effets: [
          { type: 'DEPENSE', libelle: `Frais de dossier — refinancement avec recapitalisation`, montant: 60_000 },
          { type: 'TRESO_DELTA', montant: 250_000 },
          { type: 'COUT_MULT', facteur: 0.99, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Conserver la dette actuelle par prudence`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'agence-notation-perspective',
    titre: `Révision de perspective — de « stable » à « négative »`,
    expediteur: `L'agence de notation — communiqué, embargo levé à 7 h 00`,
    corps: `L'agence maintient la note de crédit du groupe mais révise sa perspective de « stable » à « négative », invoquant « un appétit d'acquisitions durablement supérieur à la génération de trésorerie disponible ». La formule froisse, le communiqué circule, et vos prêteurs relisent leurs grilles de marge avec l'expression de gens qui viennent de trouver un argument.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Annoncer un plan de désendettement crédible`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 6 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Roadshow rassurant auprès des prêteurs`,
        effets: [
          { type: 'DEPENSE', libelle: `Roadshow créanciers — logistique et conseils`, montant: 25_000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'COUT_MULT', facteur: 1.01, moisDuree: 6 },
        ],
      },
    ],
  },

  // ————— Fisc de groupe : contrôles, régimes, montages —————
  {
    id: 'audit-fiscal-groupe',
    titre: `Avis de vérification — périmètre d'intégration fiscale`,
    expediteur: `DGFiP — Direction des vérifications nationales et internationales`,
    corps: `Madame, Monsieur, nous vous informons qu'une vérification de comptabilité sera engagée à l'égard de la société mère de votre groupe ainsi que de l'ensemble des sociétés membres du périmètre d'intégration, conformément au livre des procédures fiscales. La brigade compétente examinera notamment les flux intragroupe, les conventions de trésorerie et la détermination du résultat d'ensemble. La Direction générale des Finances publiques vous remercie de votre coopération.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Mobiliser le cabinet fiscal et préparer la salle de réunion`,
        effets: [
          { type: 'DEPENSE', libelle: `Honoraires d'assistance — vérification du groupe intégré`, montant: 45_000 },
          { type: 'CONTROLE_FISCAL' },
        ],
      },
      {
        libelle: `Gérer en interne — le DAF a « déjà vécu ça »`,
        effets: [{ type: 'ENERGIE_DELTA', delta: -6 }, { type: 'CONTROLE_FISCAL' }],
      },
    ],
  },
  {
    id: 'management-fees-contestees',
    titre: `Proposition de rectification — conventions de prestations intragroupe`,
    expediteur: `DGFiP — brigade de vérification, dossier « management fees »`,
    corps: `Madame, Monsieur, le service entend remettre en cause la déductibilité des sommes versées par vos filiales à la société holding au titre de « prestations de direction générale ». Il est rappelé que de telles conventions supposent un écrit, des prestations effectivement rendues et un prix de marché — trois exigences dont votre dossier, en l'état, n'en satisfait au mieux qu'une. Vous disposez de trente jours pour présenter vos observations. La Direction générale des Finances publiques vous remercie de votre coopération.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Accepter la rectification et payer`,
        effets: [
          { type: 'DEPENSE', libelle: `Rectification fiscale — management fees non déductibles`, montant: 120_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Contester, étude de prix de marché à l'appui`,
        effets: [
          { type: 'DEPENSE', libelle: `Avocat fiscaliste — contestation des management fees`, montant: 50_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -2 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Régulariser les conventions pour l'avenir et transiger`,
        effets: [
          { type: 'DEPENSE', libelle: `Transaction fiscale et refonte des conventions intragroupe`, montant: 80_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'integration-fiscale-option',
    titre: `Note d'étape — option pour le régime de l'intégration fiscale`,
    expediteur: `Votre expert-comptable — note de douze pages, conclusion en gras`,
    corps: `Votre expert-comptable rappelle que le groupe remplit les conditions de l'intégration fiscale : détention d'au moins ${pctEntier(INTEGRATION_FISCALE.detentionMin)} % des filiales, option pour ${INTEGRATION_FISCALE.dureeOptionAnnees} ans, quote-part de frais et charges sur dividendes intragroupe réduite à ${pctEntier(INTEGRATION_FISCALE.qpfcDividendesIntragroupe)} % contre ${pctEntier(HOLDINGS.mereFille.qpfc)} % en régime mère-fille. La note conclut « l'option est recommandée », conclusion immédiatement suivie de trois pages de réserves.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Opter pour l'intégration fiscale du groupe`,
        effets: [
          { type: 'DEPENSE', libelle: `Honoraires — structuration de l'intégration fiscale`, montant: 30_000 },
          // Design — économie d'IS de première année approchée en fraction du CA (proxy ;
          // le régime réel est calculé par engine/group à partir de GROWTH_2026.holdings).
          { type: 'TRESO_DELTA_PCT_CA_ANNUEL', pct: 0.004 },
        ],
      },
      {
        libelle: `Rester en régime mère-fille, simplicité d'abord`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'pacte-dutreil-notaire',
    titre: `Consultation notariale — transmission et pacte Dutreil`,
    expediteur: `Votre notaire — rendez-vous « sans urgence aucune », donc urgent`,
    corps: `Votre notaire attire votre attention sur le pacte Dutreil : un abattement de ${pctEntier(DUTREIL.abattement)} % sur la valeur des titres transmis, en contrepartie d'un engagement collectif de conservation de ${DUTREIL.engagementCollectifAnnees} ans puis d'un engagement individuel de ${DUTREIL.engagementIndividuelAnnees} ans. Il observe que « personne n'est éternel, pas même les fondateurs », aphorisme dont la facturation figure en fin de consultation.`,
    tags: { actes: [4] },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Signer l'engagement collectif de conservation`,
        effets: [
          { type: 'DEPENSE', libelle: `Honoraires notariaux — pacte Dutreil`, montant: 12_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Remettre la question à un avenir indéterminé`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },
  {
    id: 'apport-cession-tentation',
    titre: `Montage patrimonial — apport-cession et report d'imposition`,
    expediteur: `Votre conseiller en gestion de patrimoine — costume neuf, schéma fléché`,
    corps: `Le conseiller expose le mécanisme de l'apport-cession : apport des titres à une holding, report d'imposition de la plus-value, cession possible sans déchéance après ${APPORT_CESSION.delaiCessionSansDecheanceAnnees} ans — et, en cas de cession anticipée, obligation de réinvestir ${pctEntier(APPORT_CESSION.reinvestissementMinPct)} % du produit dans un délai de ${APPORT_CESSION.delaiReinvestissementAnnees} ans dans une activité économique. Il précise que « tout est parfaitement légal », phrase qui appelle toujours une vérification.`,
    tags: { actes: [4] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Structurer le montage dans les clous, conditions respectées`,
        effets: [
          { type: 'DEPENSE', libelle: `Conseils — structuration de l'apport-cession`, montant: 18_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
        ],
      },
      {
        libelle: `« Réinvestir » dans un chalet meublé à la montagne`,
        effets: [
          { type: 'TRESO_DELTA', montant: 60_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -8 },
        ],
      },
      {
        libelle: `Décliner : la fiscalité simple a un charme discret`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },

  // ————— Concurrence & marché —————
  {
    id: 'controle-concentrations',
    titre: `Contrôle des concentrations — obligation de notification préalable`,
    expediteur: `Autorité de la concurrence — service des concentrations`,
    corps: `Madame, Monsieur, il apparaît que l'opération d'acquisition envisagée par votre groupe est susceptible de franchir les seuils de contrôle des concentrations : chiffre d'affaires mondial cumulé des parties supérieur à ${enMillionsEuros(CONCENTRATIONS.caMondialCumule)} millions d'euros et chiffre d'affaires en France d'au moins deux des parties supérieur à ${enMillionsEuros(CONCENTRATIONS.caFranceParPartie)} millions d'euros chacune. Dans ce cas, l'opération ne peut être réalisée avant notification et autorisation. L'Autorité vous remercie de votre coopération et vous rappelle que la réalisation anticipée constitue une infraction.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Notifier l'opération et suspendre le calendrier`,
        effets: [
          { type: 'DEPENSE', libelle: `Avocats concurrence — dossier de notification`, montant: 60_000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Réaliser d'abord, notifier ensuite (« gun jumping »)`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -10 },
          { type: 'DEPENSE', libelle: `Sanction — réalisation anticipée d'une concentration`, montant: 200_000 },
        ],
      },
      {
        libelle: `Renoncer à l'opération`,
        effets: [{ type: 'ENERGIE_DELTA', delta: -2 }, { type: 'REPUTATION_DELTA', delta: -0.1 }],
      },
    ],
  },
  {
    id: 'guerre-prix-fonds-predateur',
    titre: `Grille tarifaire concurrente — baisse générale et assumée`,
    expediteur: `Votre direction commerciale — note de veille, surlignée trois fois`,
    corps: `Votre principal concurrent, récemment racheté par un fonds, vient de publier une grille tarifaire en baisse générale, « pour accélérer la consolidation du marché ». La note de veille qualifie la manœuvre de « non économiquement viable, donc temporaire, donc efficace », et conclut : « ils perdent de l'argent sur chaque vente mais se rattrapent sur le volume » — formule que personne, à ce stade, n'a osé corriger.`,
    tags: { actes: [4] },
    poids: 6,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Tenir les prix et défendre la valeur`,
        effets: [
          { type: 'GUERRE_DES_PRIX', facteurPrixConcurrents: 0.85, moisDuree: 6 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
      {
        libelle: `Riposter par une campagne commerciale massive`,
        effets: [
          { type: 'GUERRE_DES_PRIX', facteurPrixConcurrents: 0.85, moisDuree: 6 },
          { type: 'DEPENSE', libelle: `Campagne commerciale — riposte à la guerre des prix`, montant: 80_000 },
          { type: 'DEMANDE_MULT', facteur: 1.08, moisDuree: 3 },
        ],
      },
      {
        libelle: `Saisir l'Autorité pour prix abusivement bas`,
        effets: [
          { type: 'GUERRE_DES_PRIX', facteurPrixConcurrents: 0.85, moisDuree: 6 },
          { type: 'DEPENSE', libelle: `Avocats — plainte pour prix abusivement bas`, montant: 30_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
        ],
      },
    ],
  },
  {
    id: 'presse-portrait-batisseur',
    titre: `Demande d'entretien — portrait : « Le consolidateur discret »`,
    expediteur: `Un quotidien économique — rubrique « Ceux qui font »`,
    corps: `Un journaliste souhaite dresser votre portrait sous l'angle « bâtisseur d'empire à visage humain ». Le photographe demande une usine « photogénique et si possible en activité », les deux critères n'allant, précise-t-il, pas toujours ensemble. La rédaction promet une relecture des citations, promesse dont la valeur juridique reste débattue.`,
    tags: { actes: [4] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Accepter, photo devant la ligne de production`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.2 },
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 3 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Décliner et cultiver le mystère`,
        effets: [{ type: 'ENERGIE_DELTA', delta: 1 }],
      },
    ],
  },

  // ————— Vie du groupe : hommes, systèmes, sites —————
  {
    id: 'incendie-usine',
    titre: `Sinistre majeur — incendie du site de production`,
    expediteur: `Le directeur du site, depuis le parking — puis votre assureur, depuis ses réserves`,
    corps: `Un incendie s'est déclaré cette nuit dans l'atelier principal ; aucun blessé, l'équipe de nuit ayant évacué « dans le calme et par ordre d'ancienneté ». Le bâtiment est inexploitable. L'expert de la compagnie « passera dans les meilleurs délais », expression assurantielle désignant un futur indéterminé ; la franchise, les vétustés déduites et les pertes d'exploitation non couvertes restent, elles, immédiatement à votre charge.`,
    tags: { actes: [4], effectifMin: 250 },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Activer le plan de continuité : locations de capacité et sous-traitance`,
        effets: [
          { type: 'DEPENSE', libelle: `Plan de continuité d'activité — locations et sous-traitance`, montant: 350_000 },
          { type: 'CAPACITE_MULT', facteur: 0.75, moisDuree: 3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 4 },
          { type: 'ENERGIE_DELTA', delta: -6 },
        ],
      },
      {
        libelle: `Attendre l'expertise avant tout engagement`,
        effets: [
          { type: 'DEPENSE', libelle: `Franchise et premières mesures conservatoires — incendie`, montant: 150_000 },
          { type: 'CAPACITE_MULT', facteur: 0.55, moisDuree: 5 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -6 },
        ],
      },
      {
        libelle: `Reconstruire en modernisant la ligne`,
        effets: [
          { type: 'DEPENSE', libelle: `Reconstruction et modernisation du site incendié`, montant: 500_000 },
          { type: 'CAPACITE_MULT', facteur: 0.6, moisDuree: 4 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
    ],
  },
  {
    id: 'depart-groupe-concurrent',
    titre: `Démissions coordonnées à la direction commerciale`,
    expediteur: `Huit lettres identiques, même police, même date — le facteur n'a rien remarqué`,
    corps: `Votre directeur commercial et sept cadres de son équipe démissionnent le même jour pour rejoindre votre concurrent, avec des demandes de réduction de préavis « pour convenances personnelles » remarquablement synchronisées. Les clauses de non-concurrence de leurs contrats sont, selon votre avocat, « d'une rédaction perfectible », l'imperfection étant antérieure à votre mandat mais désormais votre problème.`,
    tags: { actes: [4], effectifMin: 250 },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Faire respecter les clauses de non-concurrence au tribunal`,
        effets: [
          { type: 'DEPART_DIRECTEUR', poste: 'COMMERCIAL' },
          { type: 'DEPENSE', libelle: `Contentieux — clauses de non-concurrence`, montant: 35_000 },
          { type: 'DEMANDE_MULT', facteur: 0.88, moisDuree: 4 },
        ],
      },
      {
        libelle: `Contre-offre générale de rétention`,
        effets: [
          { type: 'DEPENSE', libelle: `Enveloppe de rétention — direction commerciale`, montant: 120_000 },
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 3 },
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 2 },
        ],
      },
      {
        libelle: `Laisser partir et promouvoir la relève interne`,
        effets: [
          { type: 'DEPART_DIRECTEUR', poste: 'COMMERCIAL' },
          { type: 'DEMANDE_MULT', facteur: 0.9, moisDuree: 3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 2 },
        ],
      },
    ],
  },
  {
    id: 'fraude-dirigeant-filiale',
    titre: `Rapport d'audit interne — irrégularités au sein d'une filiale`,
    expediteur: `Votre directrice de l'audit interne — rapport relié, annexes accablantes`,
    corps: `L'audit interne établit que le directeur général d'une de vos filiales a validé, deux exercices durant, les factures d'un prestataire de conseil domicilié à l'adresse personnelle de sa belle-sœur, pour des prestations dont la matérialité « n'a pas pu être documentée ». Les comptes remontés en consolidation présentent, selon le rapport, « un caractère créatif ». L'intéressé, sollicité, invoque « une organisation matricielle complexe ».`,
    tags: { actes: [4], groupeRequis: true },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Révoquer, porter plainte et tout déclarer`,
        effets: [
          { type: 'DEPENSE', libelle: `Révocation et dépôt de plainte — dirigeant de filiale`, montant: 40_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 3 },
          { type: 'REPUTATION_DELTA', delta: -0.2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Organiser un départ discret « pour raisons personnelles »`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -10 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Mandater un cabinet forensique, décision au prochain conseil`,
        effets: [
          { type: 'DEPENSE', libelle: `Audit forensique — filiale`, montant: 60_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -2 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'fusion-si-derape',
    titre: `Point d'étape — convergence des systèmes d'information du groupe`,
    expediteur: `Le directeur du programme « ONE-ERP » — slide 112, intitulée « Risques résiduels »`,
    corps: `La migration vers le système unique du groupe, budgétée sur six mois, entame son quatorzième. La paie de la filiale du sud est sortie en double, ce que les intéressés ont accueilli avec philosophie, puis en simple le mois suivant, ce qui a suscité moins de philosophie. Les stocks théoriques divergent des stocks réels « dans des proportions qui intéressent désormais l'audit ». L'intégrateur propose un avenant — son troisième — intitulé « Sécurisation de la trajectoire ».`,
    tags: { actes: [4], groupeRequis: true },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Signer l'avenant et sécuriser la bascule`,
        effets: [
          { type: 'DEPENSE', libelle: `Avenant n° 3 — programme ONE-ERP`, montant: 180_000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Revenir aux anciens systèmes le temps de souffler`,
        effets: [
          { type: 'DEPENSE', libelle: `Retour arrière contrôlé — systèmes historiques`, montant: 60_000 },
          { type: 'CAPACITE_MULT', facteur: 0.9, moisDuree: 3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Continuer en mode dégradé, promesse au prochain comité`,
        effets: [
          { type: 'CAPACITE_MULT', facteur: 0.85, moisDuree: 4 },
          { type: 'COUT_MULT', facteur: 1.04, moisDuree: 4 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -8 },
        ],
      },
    ],
  },
  {
    id: 'debauchage-daf',
    titre: `Démission du directeur financier — effet souhaité « au plus tôt »`,
    expediteur: `Votre directeur financier — lettre sobre, carton déjà plié`,
    corps: `Votre directeur financier rejoint un fonds d'investissement — « une opportunité qui ne se représentera pas », dit-il d'un poste consistant à évaluer des entreprises comme la vôtre. Le départ intervient en pleine clôture des comptes consolidés. Il propose « d'assurer la transition avec élégance » ; l'élégance est programmée sur deux semaines, jours fériés compris.`,
    tags: { actes: [4], effectifMin: 250 },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Le libérer et promouvoir son adjointe`,
        effets: [
          { type: 'DEPART_DIRECTEUR', poste: 'FINANCE' },
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Contre-offre substantielle, clôture oblige`,
        effets: [
          { type: 'DEPENSE', libelle: `Contre-offre de rétention — directeur financier`, montant: 60_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'harmonisation-statuts-filiale',
    titre: `Revendication d'harmonisation sociale — filiale nouvellement acquise`,
    expediteur: `L'intersyndicale de la filiale — pétition jointe, 87 % de signatures`,
    corps: `Les salariés de la filiale récemment intégrée au groupe demandent l'alignement de leurs avantages sur les accords de la maison mère : treizième mois, mutuelle de groupe et jours de fractionnement. La pétition s'ouvre sur « à situation égale, traitement égal », formule qu'aucun participant à la réunion n'a réussi à contredire de manière satisfaisante.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 5,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Harmoniser dès cette année`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.03, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 8 },
        ],
      },
      {
        libelle: `Maintenir le statu quo, juridiquement défendable`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -8 },
          { type: 'GREVE', joursParMois: 2, moisDuree: 1 },
        ],
      },
      {
        libelle: `Convergence étalée sur trois ans`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.01, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 3 },
        ],
      },
    ],
  },
  {
    id: 'comite-groupe-comptes',
    titre: `Ordre du jour du comité de groupe — point unique : « Stratégie et avenir des sites »`,
    expediteur: `Le secrétaire du comité de groupe — convocation contresignée par cinq organisations`,
    corps: `Le comité de groupe demande la présentation des comptes consolidés, la cartographie des acquisitions récentes « et leurs conséquences prévisibles sur l'emploi, site par site ». L'expert-comptable du comité a d'ores et déjà sollicité douze classeurs de documents, « dans un premier temps ». La convocation précise que la direction est attendue « au complet », l'adverbe étant souligné.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 5,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Présenter les vrais chiffres, y compris les moins flatteurs`,
        effets: [{ type: 'ENERGIE_DELTA', delta: -3 }, { type: 'CLIMAT_SOCIAL_DELTA', delta: 6 }],
      },
      {
        libelle: `Dérouler des slides sur « l'ambition collective »`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -6 }],
      },
      {
        libelle: `Envoyer le DAF seul avec les classeurs`,
        effets: [{ type: 'ENERGIE_DELTA', delta: -1 }, { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 }],
      },
    ],
  },
  {
    id: 'consolidation-retraitements',
    titre: `Réserves des auditeurs — retraitements de consolidation`,
    expediteur: `Le collège des commissaires aux comptes — courrier cosigné, ton égal`,
    corps: `À l'issue de leurs travaux sur les comptes consolidés, vos commissaires aux comptes demandent la dépréciation partielle d'un écart d'acquisition « dont les hypothèses de flux futurs relèvent désormais du genre lyrique », ainsi que des provisions d'harmonisation sur la filiale acquise en fin d'exercice. À défaut de retraitement, la certification sera assortie de réserves, dont le libellé est déjà rédigé.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Passer les retraitements demandés`,
        effets: [
          { type: 'DEPENSE', libelle: `Honoraires complémentaires — retraitements de consolidation`, montant: 35_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Négocier une « approche pragmatique » des écarts`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -4 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
    ],
  },
  {
    id: 'fondation-entreprise',
    titre: `Projet de fondation d'entreprise — dossier « Empreinte »`,
    expediteur: `Votre directrice de la communication — moodboard inclus`,
    corps: `La direction de la communication propose la création d'une fondation d'entreprise. Le dossier promet « du sens, de l'impact et un gain d'image mesurable », les trois étant présentés comme cumulables. Le budget prévisionnel comporte une ligne « frais de lancement » dont le montant excède la première année de dotation, ce que le dossier qualifie d'« investissement dans la crédibilité ».`,
    tags: { actes: [4], effectifMin: 250 },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Créer la fondation, dotation pluriannuelle`,
        effets: [
          { type: 'DEPENSE', libelle: `Fondation d'entreprise — dotation initiale et lancement`, montant: 100_000 },
          { type: 'REPUTATION_DELTA', delta: 0.3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 4 },
        ],
      },
      {
        libelle: `Un mécénat ponctuel, sans structure dédiée`,
        effets: [
          { type: 'DEPENSE', libelle: `Mécénat ponctuel — associations du territoire`, montant: 20_000 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
      {
        libelle: `Refuser : les actionnaires ont aussi des sentiments`,
        effets: [{ type: 'REPUTATION_DELTA', delta: -0.1 }],
      },
    ],
  },
  {
    id: 'siege-groupe-atrium',
    titre: `Programme immobilier — futur siège du groupe, atrium compris`,
    expediteur: `La direction de l'immobilier — perspective d'architecte, silhouettes humaines floues`,
    corps: `La direction de l'immobilier propose de regrouper les fonctions support dans un siège unique : atrium végétalisé, rooftop « fédérateur » et salles de réunion baptisées de noms d'îles grecques. Le loyer est qualifié de « conforme au marché », le marché n'ayant, à la lecture du dossier, pas été formellement consulté. La perspective d'architecte montre un soleil oblique et des collaborateurs épanouis, deux éléments non contractuels.`,
    tags: { actes: [4] },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Signer le bail de prestige`,
        effets: [
          { type: 'DEPENSE', libelle: `Aménagement du nouveau siège du groupe`, montant: 400_000 },
          { type: 'COUT_MULT', facteur: 1.03, moisDuree: 24 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 5 },
        ],
      },
      {
        libelle: `Rénover l'existant, ambition mesurée`,
        effets: [
          { type: 'DEPENSE', libelle: `Rénovation des locaux actuels`, montant: 80_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Sobriété : télétravail et locaux actuels`,
        effets: [
          { type: 'COUT_MULT', facteur: 0.98, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -2 },
        ],
      },
    ],
  },
  // ————— P8 — vie de groupe (comité, achats, mobilité, marque, reporting) —————
  {
    id: 'comite-groupe-constitution',
    titre: `Constitution du comité de groupe — demande officielle des organisations syndicales`,
    expediteur: `Intersyndicale des filiales — courrier commun, logos alignés par rang d'ancienneté`,
    corps: `Les organisations syndicales de vos filiales demandent la constitution d'un comité de groupe, conformément au code du travail, « l'existence d'un ensemble économique et social ne faisant plus mystère pour personne, hormis peut-être pour sa direction ». Le courrier propose un calendrier, une composition et, en post-scriptum, un lieu de réunion « de préférence avec restauration ».`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Constituer le comité et organiser la première réunion`,
        effets: [
          { type: 'DEPENSE', libelle: `Constitution du comité de groupe — première réunion`, montant: 20_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 6 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Gagner du temps en discutant les périmètres`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -5 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'centrale-achats-interne',
    titre: `Projet « Synergie » — centralisation des achats du groupe`,
    expediteur: `La direction des achats groupe — dossier d'affaires, hypothèse haute en gras`,
    corps: `La direction des achats groupe propose de centraliser les achats des filiales : massification, référencements uniques et « économies substantielles dès l'année un », l'hypothèse haute figurant en gras et l'hypothèse basse en note de bas de page. Les directeurs de filiales, attachés à leurs fournisseurs historiques, ont déjà rebaptisé le projet « Synergie » d'un nom moins aimable.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Centraliser : les chiffres sont têtus`,
        effets: [
          { type: 'COUT_MULT', facteur: 0.96, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -6 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Centraliser les seules familles à fort volume`,
        effets: [
          { type: 'COUT_MULT', facteur: 0.98, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Préserver l'autonomie des filiales`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: 3 }],
      },
    ],
  },
  {
    id: 'filiale-debauche-siege',
    titre: `Mouvements internes — votre filiale star recrute au siège`,
    expediteur: `La direction des ressources humaines groupe — note confidentielle, déjà commentée à la cantine`,
    corps: `Votre filiale la plus performante, forte de ses résultats et de sa prime de participation, débauche méthodiquement les meilleurs éléments du siège : deux contrôleurs de gestion, un juriste et, la semaine dernière, votre directeur de production, séduit par « un projet plus opérationnel » et un parking nominatif. La note parle de « fluidité intragroupe » ; le siège, de pillage.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Laisser faire : le talent va où la valeur se crée`,
        effets: [
          { type: 'DEPART_DIRECTEUR', poste: 'PRODUCTION' },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Encadrer la mobilité par une charte intragroupe`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 3 },
        ],
      },
      {
        libelle: `Aligner les rémunérations du siège sur la filiale`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.03, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 5 },
        ],
      },
    ],
  },
  {
    id: 'universite-interne-groupe',
    titre: `Projet d'université interne — « le campus des savoirs du groupe »`,
    expediteur: `La direction des talents — dossier illustré, promotion baptisée « Pionniers »`,
    corps: `La direction des talents propose la création d'une université interne : parcours managériaux, badges numériques et cérémonie de remise des diplômes « en présence du comité exécutif au complet ». Le dossier promet fidélisation et culture commune ; le coût par apprenant, calculé en annexe, égale celui d'un master, restauration comprise mais sans le diplôme reconnu.`,
    tags: { actes: [4] },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Fonder le campus, promotion « Pionniers » comprise`,
        effets: [
          { type: 'DEPENSE', libelle: `Université interne — lancement du campus`, montant: 150_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 8 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Un parcours managérial en ligne, sobre et suivi`,
        effets: [
          { type: 'DEPENSE', libelle: `Parcours managérial en ligne`, montant: 30_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 3 },
        ],
      },
      {
        libelle: `Renvoyer aux organismes de formation existants`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -2 }],
      },
    ],
  },
  {
    id: 'marque-ombrelle-groupe',
    titre: `Chantier de marque — vers une identité de groupe unifiée`,
    expediteur: `L'agence de marque — recommandation stratégique, planche d'ambiance « minérale et audacieuse »`,
    corps: `L'agence recommande de fondre vos marques historiques sous une marque ombrelle unique, « signature d'un groupe qui assume sa dimension ». La planche d'ambiance est minérale, la typographie « habitée », et le coût du déploiement — enseignes, flottes, papeterie — précisément le genre de chiffre que l'agence annonce après le café. Les filiales tiennent à leurs marques comme à leurs fournisseurs, c'est dire.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Déployer la marque ombrelle sur tout le groupe`,
        effets: [
          { type: 'DEPENSE', libelle: `Déploiement de la marque ombrelle`, montant: 250_000 },
          { type: 'REPUTATION_DELTA', delta: 0.3 },
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Marque groupe en co-marquage, marques locales conservées`,
        effets: [
          { type: 'DEPENSE', libelle: `Co-marquage groupe — déploiement mesuré`, montant: 60_000 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
      {
        libelle: `Classer la planche d'ambiance, garder les marques`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: 2 }],
      },
    ],
  },
  {
    id: 'politique-voyages-groupe',
    titre: `Note de service — nouvelle politique voyages et déplacements`,
    expediteur: `La direction financière groupe — note n° 2026-14, applicable « sans délai »`,
    corps: `La nouvelle politique voyages du groupe supprime la classe affaires sur les vols de moins de six heures, plafonne l'hôtellerie par zone et impose la réservation « au plus tôt, au moins cher, au plus droit ». Une annexe précise les exceptions, dont la lecture attentive révèle qu'elles décrivent, trait pour trait, les déplacements du comité exécutif.`,
    tags: { actes: [4] },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Appliquer à tous, comité exécutif compris`,
        effets: [
          { type: 'COUT_MULT', facteur: 0.98, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 4 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
      {
        libelle: `Appliquer la note, conserver l'annexe`,
        effets: [
          { type: 'COUT_MULT', facteur: 0.99, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Enterrer la note : le temps des cadres vaut de l'or`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 1 },
          { type: 'COUT_MULT', facteur: 1.01, moisDuree: 6 },
        ],
      },
    ],
  },
  {
    id: 'filiales-reporting-suffocant',
    titre: `Motion des directeurs de filiales — « le reporting nous étouffe »`,
    expediteur: `Les directeurs généraux de filiales — courrier collectif, première signature tremblée`,
    corps: `Les directeurs de vos filiales adressent au siège un courrier commun : le reporting mensuel compte désormais quarante-deux onglets, dont trois exigent des données que seul le siège possède, et un « commentaire qualitatif » que plus personne ne lit depuis l'automne. Ils proposent une simplification ; le contrôle de gestion groupe propose, en réponse, un onglet de suivi de la simplification.`,
    tags: { actes: [4], groupeRequis: true },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Diviser le reporting par deux, données utiles seulement`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 6 },
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'COUT_MULT', facteur: 0.99, moisDuree: 6 },
        ],
      },
      {
        libelle: `Maintenir : la consolidation a ses exigences`,
        effets: [{ type: 'CLIMAT_SOCIAL_DELTA', delta: -5 }],
      },
      {
        libelle: `Créer un groupe de travail sur le reporting du reporting`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -3 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -2 },
        ],
      },
    ],
  },
]

// ————————————————————————————————— Pool acte V (P8) —————————————————————————————————
// Multinationale cotée (1 000+ salariés, CA consolidé 750 M€+) : le courrier devient dépêche
// d'agence, convocation AMF, note du board, câble diplomatique commercial ou alerte de la
// salle des marchés. Les montants d'effets restent du DESIGN à l'échelle groupe (six à sept
// chiffres, cohérents avec le pool acte IV) ; les valeurs LÉGALES (Pilier 2, CBAM, prix de
// transfert, CSRD, Sapin 2, conventions fiscales, change) restent des références vers
// INTL_2026 / COUNTRIES_2026 / FX_2026 / GROWTH_2026 / LEGAL_FR_2026 — règle R1.
// NOTE (R8) : le seuil de l'offre publique obligatoire (30 %) n'existe pas encore dans les
// fichiers de vérité légale — les corps le désignent sans le chiffrer ; à ajouter au lot
// d'intégration P6 (voir LIMITES.md, « Événements acte V »).

const PILIER2 = INTL_2026.pilier2
const CBAM = INTL_2026.cbam
const PRIX_TRANSFERT = INTL_2026.prixTransfert
const CSRD = GROWTH_2026.seuils.csrd
const [CBAM_PRIX_MIN, CBAM_PRIX_MAX] = CBAM.prixCarbone
const [PT_SERVICES_MIN, PT_SERVICES_MAX] = PRIX_TRANSFERT.bornesPleineConcurrence.services
const [, DOUANE_MAX] = INTL_2026.douane.droitsParFamille
const [CSRD_COUT_MIN, CSRD_COUT_MAX] = CSRD.coutReportingAnnuel
const [DO_ANNUEL_MIN, DO_ANNUEL_MAX] = GROWTH_2026.grandeEntreprise.assurances.dAndOAnnuel
const [COUT_COTATION_MIN, COUT_COTATION_MAX] = GROWTH_2026.financement.ipo.coutAnnuelCotation

// Affichage : montant en milliers d'euros, fraction fine en pourcentage à une décimale.
const enMilliersEuros = (montant: number): number => Math.round(montant / 1_000)
const pctUneDecimale = (fraction: number): string => nombreFR(Math.round(fraction * 1000) / 10)

// Design — dividende BRUT proposé par la filiale marocaine ; l'effet encaisse le NET de la
// retenue à la source conventionnelle (COUNTRIES_2026.MA — règle R1, calcul dans ce fichier).
const DIVIDENDE_BRUT_FILIALE_MA = 600_000

export const EVENTS_ACTE_5: EvenementDef[] = [
  // ————— Bourse & gouvernance : OPA, AMF, board, activistes —————
  {
    id: 'opa-hostile-concurrent',
    titre: `DÉPÊCHE — « Offre publique non sollicitée sur votre groupe »`,
    expediteur: `Agence Écofil — dépêche urgente, 9 h 04, trois écrans passés au rouge`,
    corps: `PARIS (Écofil) — Le groupe Consortial S.E., votre concurrent le mieux capitalisé, annonce avoir franchi en Bourse le seuil réglementaire déclenchant le dépôt obligatoire d'une offre publique sur votre capital. Le communiqué évoque « un projet industriel créateur de valeur pour l'ensemble des parties prenantes », lesquelles n'ont pas été consultées. La prime offerte est qualifiée de « généreuse » par l'initiateur et d'« insultante » par votre directeur financier, les deux adjectifs portant sur le même chiffre. La cotation de votre titre est suspendue dans l'attente d'un communiqué que le marché rédige déjà à votre place.`,
    tags: { actes: [5] },
    poids: 2,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Monter la défense : chevalier blanc, avocats, communication de crise`,
        effets: [
          { type: 'OPA_HOSTILE_LANCEE' },
          { type: 'DEPENSE', libelle: `Défense anti-OPA — banques conseils et communication de crise`, montant: 450_000 },
          { type: 'ENERGIE_DELTA', delta: -8 },
        ],
      },
      {
        libelle: `S'en remettre au calendrier de l'AMF et convaincre les actionnaires un à un`,
        effets: [
          { type: 'OPA_HOSTILE_LANCEE' },
          { type: 'ENERGIE_DELTA', delta: -6 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Rencontrer l'assaillant pour négocier un prix « moins insultant »`,
        effets: [
          { type: 'OPA_HOSTILE_LANCEE' },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'convocation-amf-communication',
    titre: `Convocation — direction des enquêtes et des contrôles`,
    expediteur: `Autorité des marchés financiers — recommandé, en-tête d'une sobriété étudiée`,
    corps: `Madame, Monsieur, dans le cadre de ses missions de protection de l'épargne et de bon fonctionnement des marchés, l'Autorité des marchés financiers a ouvert une enquête portant sur l'information financière publiée par votre groupe, dont certains éléments prospectifs paraissent avoir entretenu, selon les termes du rapport préliminaire, « un optimisme que la comptabilité ne partageait pas ». Vous êtes convoqué dans nos locaux, où vous pourrez vous faire assister du conseil de votre choix. L'Autorité vous remercie de votre coopération.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Coopérer pleinement, avocats en nombre pair`,
        effets: [
          { type: 'DEPENSE', libelle: `Avocats boursiers — assistance à l'enquête AMF`, montant: 150_000 },
          { type: 'ENERGIE_DELTA', delta: -6 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Solliciter une composition administrative (transiger, sans plaider)`,
        effets: [
          { type: 'DEPENSE', libelle: `Composition administrative AMF — montant transigé`, montant: 350_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Contester la matérialité des faits, ligne à ligne`,
        effets: [
          { type: 'DEPENSE', libelle: `Contentieux AMF — contestation au fond`, montant: 250_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -6 },
          { type: 'ENERGIE_DELTA', delta: -6 },
        ],
      },
    ],
  },
  {
    id: 'delit-initie-cadre',
    titre: `Signalement — opérations suspectes détectées sur votre titre`,
    expediteur: `AMF — cellule de surveillance des marchés, note confidentielle à l'émetteur`,
    corps: `La cellule de surveillance des marchés a détecté des interventions « remarquablement synchronisées » avec vos annonces : un membre de votre direction financière a systématiquement acheté la veille des bonnes nouvelles et vendu la veille des mauvaises, régularité que le rapport qualifie de « statistiquement inaccessible au talent ». Une enquête pour manquement d'initié est ouverte. L'intéressé, interrogé, invoque « une intuition de marché », défense dont votre direction juridique évalue l'espérance de vie à une audition.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Suspendre l'intéressé, coopérer avec l'AMF et assumer publiquement`,
        effets: [
          { type: 'DEPART_DIRECTEUR', poste: 'FINANCE' },
          { type: 'SCORE_LEGALITE_DELTA', delta: 3 },
          { type: 'REPUTATION_DELTA', delta: -0.2 },
        ],
      },
      {
        libelle: `Attendre l'issue de l'enquête sans rien changer`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -8 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Organiser son départ « pour convenances personnelles »`,
        effets: [
          { type: 'DEPART_DIRECTEUR', poste: 'FINANCE' },
          { type: 'SCORE_LEGALITE_DELTA', delta: -6 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
    ],
  },
  {
    id: 'activiste-spin-off',
    titre: `Lettre ouverte au conseil d'administration — fonds Meridian Value`,
    expediteur: `Un fonds activiste — quarante pages, publiées avant d'être reçues`,
    corps: `Le fonds Meridian Value, détenteur d'une participation « significative quoique récente », adresse au conseil une lettre ouverte concluant que votre groupe « vaut davantage en morceaux qu'en entier », démonstration appuyée par une somme des parties dont chaque partie a été arrondie vers le haut. Il exige la scission de votre division la plus rentable, deux sièges au conseil et « une discipline capitalistique nouvelle ». La presse a reçu la lettre avant vous, détail qui renseigne utilement sur la suite des événements.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Ouvrir une revue stratégique du portefeuille — et gagner du temps`,
        effets: [
          { type: 'DEPENSE', libelle: `Banque conseil — revue stratégique du portefeuille`, montant: 180_000 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Refuser publiquement le démantèlement, troupes ressoudées`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.1 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 4 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Concéder un siège au conseil et un comité ad hoc`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -4 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
    ],
  },
  {
    id: 'profit-warning-board',
    titre: `Note du conseil d'administration — révision des perspectives annuelles`,
    expediteur: `Le président du comité d'audit — note manuscrite jointe : « avant vendredi »`,
    corps: `Le comité d'audit constate que le consensus des analystes repose sur des objectifs que vos remontées mensuelles ont cessé de fréquenter. Le conseil, réuni hors votre présence — précision que le compte rendu apporte spontanément —, exige la publication d'un avertissement sur résultats « dans les délais et les formes prescrits par la réglementation boursière ». La note rappelle que l'information privilégiée doit être communiquée au marché « dès que possible », expression que le régulateur interprète, pour sa part, sans aucune souplesse.`,
    tags: { actes: [5] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Publier l'avertissement avant l'ouverture, sobrement`,
        effets: [
          { type: 'PROFIT_WARNING_EXIGE' },
          { type: 'REPUTATION_DELTA', delta: -0.2 },
          { type: 'DEMANDE_MULT', facteur: 0.96, moisDuree: 3 },
        ],
      },
      {
        libelle: `Publier, assorti d'un plan d'économies chiffré`,
        effets: [
          { type: 'PROFIT_WARNING_EXIGE' },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
          { type: 'COUT_MULT', facteur: 0.98, moisDuree: 6 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -6 },
        ],
      },
      {
        libelle: `Enrober l'avertissement en « point d'étape contrasté »`,
        effets: [
          { type: 'PROFIT_WARNING_EXIGE' },
          { type: 'SCORE_LEGALITE_DELTA', delta: -7 },
        ],
      },
    ],
  },
  {
    id: 'short-seller-rapport',
    titre: `DÉPÊCHE — « Un vendeur à découvert publie 92 pages sur votre groupe »`,
    expediteur: `Agence Écofil — dépêche, 7 h 58, deux minutes avant l'ouverture`,
    corps: `NEW YORK (Écofil) — Le fonds Blackbriar Research publie un rapport intitulé « L'empire des approximations » et annonce une position vendeuse sur votre titre. Le document alterne erreurs factuelles grossières et questions précisément dérangeantes, dans des proportions calculées pour que le démenti des premières fasse oublier l'absence de réponse aux secondes. Le titre décroche en préouverture. Le fonds précise « n'avoir aucun conflit d'intérêts, hormis l'évidence ».`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Réfuter point par point, annexes à l'appui`,
        effets: [
          { type: 'DEPENSE', libelle: `Réponse au rapport à charge — audit indépendant et conseils`, montant: 90_000 },
          { type: 'ENERGIE_DELTA', delta: -6 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
      {
        libelle: `Ignorer : « nous ne commentons pas les positions spéculatives »`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.3 },
          { type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 3 },
        ],
      },
      {
        libelle: `Attaquer en diffamation sur les erreurs les plus grossières`,
        effets: [
          { type: 'DEPENSE', libelle: `Contentieux en diffamation — vendeur à découvert`, montant: 200_000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
    ],
  },
  {
    id: 'ag-say-on-pay',
    titre: `Résolution contestée — vote sur la rémunération du dirigeant`,
    expediteur: `Votre secrétaire du conseil — projection des votes, colonne rouge dominante`,
    corps: `Les agences de conseil en vote recommandent le rejet de la résolution relative à votre rémunération, dont la part variable atteint, selon leur rapport, « des sommets que les résultats ne fréquentent pas ». L'assemblée générale approche, les investisseurs institutionnels « s'interrogent » — verbe dont chacun connaît la traduction —, et votre service communication prépare deux discours, un par issue du vote, dont un seul comporte le mot « humilité ».`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Réduire volontairement la part variable avant le vote`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 5 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Maintenir la résolution et assumer le bras de fer`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Roadshow de gouvernance auprès des institutionnels`,
        effets: [
          { type: 'DEPENSE', libelle: `Roadshow de gouvernance — logistique et conseils`, montant: 70_000 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
    ],
  },
  {
    id: 'indice-boursier-entree',
    titre: `DÉPÊCHE — « Votre groupe entre dans l'indice de référence »`,
    expediteur: `Agence Écofil — dépêche de clôture, champagne aperçu au service financier`,
    corps: `PARIS (Écofil) — Le comité scientifique des indices annonce l'entrée de votre groupe dans l'indice de référence de la place, à la faveur d'une capitalisation flottante « durablement conforme aux critères ». Les fonds indiciels devront désormais acheter votre titre sans opinion sur votre stratégie, situation que votre directeur financier qualifie de « clientèle idéale ». Le coût annuel de la cotation — de ${enMilliersEuros(COUT_COTATION_MIN)} à ${enMilliersEuros(COUT_COTATION_MAX)} k€ selon la place — reste, lui, parfaitement indifférent à cette bonne nouvelle.`,
    tags: { actes: [5] },
    poids: 2,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Communiquer sobrement et laisser l'indice travailler`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.2 },
          { type: 'DEMANDE_MULT', facteur: 1.03, moisDuree: 3 },
        ],
      },
      {
        libelle: `Capitaliser : campagne « champion national »`,
        effets: [
          { type: 'DEPENSE', libelle: `Campagne institutionnelle — entrée dans l'indice`, montant: 130_000 },
          { type: 'REPUTATION_DELTA', delta: 0.3 },
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 4 },
        ],
      },
    ],
  },

  // ————— Fisc international : Pilier 2, prix de transfert, taxes locales —————
  {
    id: 'controle-pilier2',
    titre: `Avis d'examen — imposition minimale mondiale (Pilier 2)`,
    expediteur: `DGFiP — Direction des vérifications nationales et internationales, cellule Pilier 2`,
    corps: `Madame, Monsieur, votre groupe déclarant un chiffre d'affaires consolidé supérieur à ${enMillionsEuros(PILIER2.seuilCAConsolide)} millions d'euros, il entre dans le champ de l'imposition minimale mondiale. Nos services procéderont à l'examen du taux effectif d'imposition de chacune de vos juridictions d'implantation : toute juridiction imposée en deçà de ${pctEntier(PILIER2.teiMinimum)} % donnera lieu à un impôt complémentaire, que votre direction fiscale appelle « top-up » et nos services « dû ». La Direction générale des Finances publiques vous remercie de votre coopération.`,
    tags: { actes: [5], filialesEtrangeresRequises: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Mobiliser les fiscalistes et documenter juridiction par juridiction`,
        effets: [
          { type: 'CONTROLE_PILIER2' },
          { type: 'DEPENSE', libelle: `Honoraires — documentation Pilier 2 du groupe`, montant: 220_000 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Laisser la direction fiscale gérer « comme d'habitude »`,
        effets: [
          { type: 'CONTROLE_PILIER2' },
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
          { type: 'ENERGIE_DELTA', delta: -7 },
        ],
      },
      {
        libelle: `Restructurer préventivement les implantations à taux réduit`,
        effets: [
          { type: 'CONTROLE_PILIER2' },
          { type: 'DEPENSE', libelle: `Restructuration des juridictions à fiscalité réduite`, montant: 380_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
    ],
  },
  {
    id: 'controle-prix-transfert',
    titre: `Avis de vérification — politique de prix de transfert du groupe`,
    expediteur: `DGFiP — DVNI, brigade des affaires internationales`,
    corps: `Madame, Monsieur, une vérification portant sur la politique de prix de transfert de votre groupe sera engagée, votre chiffre d'affaires excédant le seuil de documentation obligatoire de ${enMillionsEuros(PRIX_TRANSFERT.seuilDocumentationCA)} millions d'euros. Le service examinera notamment la rémunération de vos prestations intragroupe, dont la pleine concurrence supposerait une marge comprise entre ${pctEntier(PT_SERVICES_MIN)} et ${pctEntier(PT_SERVICES_MAX)} % — fourchette que certains de vos flux ne fréquentent que par survol. La documentation maîtresse et les fichiers locaux sont attendus sous trente jours. La Direction générale des Finances publiques vous remercie de votre coopération.`,
    tags: { actes: [5], filialesEtrangeresRequises: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Produire la documentation complète dans le délai`,
        effets: [
          { type: 'CONTROLE_PRIX_TRANSFERT' },
          { type: 'DEPENSE', libelle: `Documentation des prix de transfert — production au contrôle`, montant: 160_000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Produire « l'essentiel », le reste étant « en cours de finalisation »`,
        effets: [
          { type: 'CONTROLE_PRIX_TRANSFERT' },
          { type: 'SCORE_LEGALITE_DELTA', delta: -6 },
        ],
      },
      {
        libelle: `Solliciter un accord préalable de prix pour sécuriser l'avenir`,
        effets: [
          { type: 'CONTROLE_PRIX_TRANSFERT' },
          { type: 'DEPENSE', libelle: `Accord préalable en matière de prix de transfert — instruction`, montant: 260_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 3 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
    ],
  },
  {
    id: 'documentation-prix-transfert',
    titre: `Note interne — mise à jour annuelle de la documentation des prix de transfert`,
    expediteur: `Votre directrice fiscale — note avec un passage en gras, fait rarissime`,
    corps: `La direction fiscale rappelle que la documentation des prix de transfert doit être tenue à jour et disponible « à première demande » de l'administration, votre groupe dépassant le seuil de ${enMillionsEuros(PRIX_TRANSFERT.seuilDocumentationCA)} millions d'euros de chiffre d'affaires. Le fichier local de votre filiale la plus lointaine date, en l'état, d'une réorganisation antérieure : il décrit avec une grande précision des flux qui n'existent plus, qualité documentaire dont la valeur probante fait débat au sein même du service.`,
    tags: { actes: [5], filialesEtrangeresRequises: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Confier la mise à jour à un cabinet international`,
        effets: [
          { type: 'DEPENSE', libelle: `Mise à jour de la documentation prix de transfert — cabinet`, montant: 130_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Actualiser en interne, au fil de l'eau`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -5 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'taxe-gafa-pays-tiers',
    titre: `Câble commercial — taxe sur les services numériques votée à votre encontre`,
    expediteur: `Service économique de l'ambassade de France — câble « diffusion restreinte »`,
    corps: `Le service économique signale l'adoption, par un partenaire commercial de premier plan, d'une taxe sur les services numériques visant « les groupes étrangers dont la contribution fiscale locale ne reflète pas l'empreinte économique ». La définition, d'une précision remarquable, correspond à votre groupe et à deux autres. Le câble note que les négociations multilatérales sur le sujet « progressent », le verbe étant employé dans son acception diplomatique, c'est-à-dire sans complément de temps.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Provisionner et acquitter la taxe locale`,
        effets: [
          { type: 'DEPENSE', libelle: `Taxe locale sur les services numériques — exercice en cours`, montant: 250_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 1 },
        ],
      },
      {
        libelle: `Contester devant les instances locales et saisir l'OCDE`,
        effets: [
          { type: 'DEPENSE', libelle: `Contentieux fiscal local — taxe services numériques`, montant: 120_000 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Répercuter la taxe sur les clients du pays`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 0.96, moisDuree: 6 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
    ],
  },
  {
    id: 'retenue-source-dividendes',
    titre: `Remontée de dividende — filiale de Casablanca`,
    expediteur: `Le directeur financier de votre filiale marocaine — courriel, pièce jointe en dirhams`,
    corps: `Votre filiale marocaine, bénéficiaire pour le troisième exercice consécutif, propose la distribution d'un dividende de ${enMilliersEuros(DIVIDENDE_BRUT_FILIALE_MA)} k€. La convention fiscale prévoit une retenue à la source de ${pctEntier(COUNTRIES_2026.MA.retenueSourceDividendesVersFR)} % au profit du Trésor local, que le directeur financier présente comme « la participation du Royaume à votre réussite ». Le solde remontera à la holding, où le régime mère-fille l'attend avec la quote-part d'usage.`,
    tags: { actes: [5], filialesEtrangeresRequises: true },
    poids: 4,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Remonter le dividende, retenue à la source déduite`,
        effets: [
          {
            type: 'TRESO_DELTA',
            montant: Math.round(DIVIDENDE_BRUT_FILIALE_MA * (1 - COUNTRIES_2026.MA.retenueSourceDividendesVersFR)),
          },
        ],
      },
      {
        libelle: `Réinvestir sur place dans l'extension de l'usine`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.04, moisDuree: 8 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 2 },
        ],
      },
    ],
  },

  // ————— Commerce international : CBAM, douanes, embargo, change —————
  {
    id: 'cbam-fin-quotas-gratuits',
    titre: `Mécanisme d'ajustement carbone aux frontières — fin de la période de transition`,
    expediteur: `Direction générale des douanes et droits indirects — bureau CBAM`,
    corps: `Madame, Monsieur, vos importations de produits couverts par le mécanisme d'ajustement carbone aux frontières (${CBAM.produits.slice(0, 4).join(', ')}…) excèdent le seuil de minimis de ${CBAM.seuilMinimisTonnesAn} tonnes par an. À compter de ${CBAM.achatCertificatsApartirDe}, l'achat de certificats est exigé pour chaque tonne de CO₂ incorporée, à un prix adossé au marché des quotas — entre ${CBAM_PRIX_MIN} et ${CBAM_PRIX_MAX} € la tonne — et la part couverte par des quotas gratuits est désormais nulle. À titre d'illustration, une tonne d'acier importée incorpore ${nombreFR(CBAM.intensiteCarbone.acier)} tonne de CO₂, arithmétique que vos acheteurs découvrent avec émotion. Les douanes vous remercient de votre coopération.`,
    tags: { actes: [5] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Acheter les certificats et répercuter le surcoût`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.05, moisDuree: 12 },
          { type: 'DEMANDE_MULT', facteur: 0.98, moisDuree: 6 },
        ],
      },
      {
        libelle: `Décarboner l'amont : fournisseurs bas carbone certifiés`,
        effets: [
          { type: 'DEPENSE', libelle: `Requalification de la chaîne fournisseurs — bas carbone`, montant: 550_000 },
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 12 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
        ],
      },
      {
        libelle: `Se fier aux attestations d'émissions du fournisseur le moins-disant`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -8 },
          { type: 'COUT_MULT', facteur: 1.01, moisDuree: 6 },
        ],
      },
    ],
  },
  {
    id: 'choc-change-dollar',
    titre: `Alerte de la salle des marchés — décrochage du dollar`,
    expediteur: `Votre salle des marchés — 6 h 12, trois points d'exclamation, fait sans précédent`,
    corps: `Le dollar a décroché cette nuit face à l'euro dans des proportions que les modèles internes qualifiaient d'« improbables à horizon de vie humaine ». Vos flux américains, convertis au cours du jour, fondent à proportion ; la volatilité mensuelle retenue par le modèle (${nombreFR(FX_2026.volatiliteMensuelle.USD * 100)} %) vient d'être consommée en une séance. La salle rappelle que la couverture à terme, dont le coût annuel s'étend de ${pctUneDecimale(FX_2026.couvertureForward.coutAnnuelMin)} à ${pctUneDecimale(FX_2026.couvertureForward.coutAnnuelMax)} % du notionnel, « aurait été moins chère hier » — observation exacte et parfaitement inutile.`,
    tags: { actes: [5], filialesEtrangeresRequises: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Encaisser le choc sans couverture`,
        effets: [{ type: 'CHOC_CHANGE', pays: 'US', facteur: 0.88, moisDuree: 6 }],
      },
      {
        libelle: `Couvrir en urgence le reste de l'exposition`,
        effets: [
          { type: 'CHOC_CHANGE', pays: 'US', facteur: 0.94, moisDuree: 6 },
          { type: 'DEPENSE', libelle: `Couverture de change en urgence — primes et marge des contreparties`, montant: 140_000 },
        ],
      },
      {
        libelle: `Basculer la facturation américaine en euros`,
        effets: [
          { type: 'CHOC_CHANGE', pays: 'US', facteur: 0.92, moisDuree: 6 },
          { type: 'DEMANDE_MULT', facteur: 0.97, moisDuree: 6 },
        ],
      },
    ],
  },
  {
    id: 'choc-change-zloty',
    titre: `Alerte de la salle des marchés — envolée du zloty`,
    expediteur: `Votre salle des marchés — note du matin, ton faussement neutre`,
    corps: `La devise polonaise s'apprécie fortement après un relèvement de taux surprise ; votre base de coûts de Wrocław, convertie en euros, enfle à proportion. La note rappelle que l'implantation avait été décidée « sur un différentiel de coût considéré comme structurel » (indice ${COUNTRIES_2026.PL.indiceCoutSalarial} contre 100 en France), le structurel venant de prendre un caractère conjoncturel. La salle propose « des solutions », mot qui désigne ici des produits dérivés.`,
    tags: { actes: [5], filialesEtrangeresRequises: true },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Couvrir l'exposition au zloty pour l'exercice`,
        effets: [
          { type: 'CHOC_CHANGE', pays: 'PL', facteur: 1.03, moisDuree: 6 },
          { type: 'DEPENSE', libelle: `Couverture de change — exposition zloty`, montant: 90_000 },
        ],
      },
      {
        libelle: `Subir : le différentiel de coût reste favorable`,
        effets: [
          { type: 'CHOC_CHANGE', pays: 'PL', facteur: 1.08, moisDuree: 6 },
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 6 },
        ],
      },
    ],
  },
  {
    id: 'embargo-export',
    titre: `Câble diplomatique commercial — mesures restrictives visant un marché majeur`,
    expediteur: `Ministère de l'Europe et des Affaires étrangères — direction de la diplomatie économique`,
    corps: `Madame, Monsieur, à la suite de l'adoption d'un train de mesures restrictives, les exportations vers la Chine des biens et services relevant de votre nomenclature sont suspendues jusqu'à nouvel ordre. Les contrats en cours devront être gelés « dans le respect du droit applicable et des stipulations contractuelles », deux corpus dont la conciliation fera la fortune de plusieurs cabinets. Votre filiale locale demeure autorisée à exister, privilège dont le périmètre exact sera précisé par circulaire. Le ministère vous remercie de votre coopération.`,
    tags: { actes: [5], filialesEtrangeresRequises: true },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Se conformer : gel immédiat des expéditions`,
        effets: [
          { type: 'EMBARGO_PAYS', pays: 'CN', moisDuree: 12 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Réacheminer « via un distributeur tiers » d'un pays voisin`,
        effets: [
          { type: 'EMBARGO_PAYS', pays: 'CN', moisDuree: 12 },
          { type: 'TRESO_DELTA', montant: 180_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -15 },
        ],
      },
      {
        libelle: `Déposer une demande de licence d'exportation dérogatoire`,
        effets: [
          { type: 'EMBARGO_PAYS', pays: 'CN', moisDuree: 12 },
          { type: 'DEPENSE', libelle: `Dossier de licence d'exportation dérogatoire`, montant: 70_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
    ],
  },
  {
    id: 'greve-filiale-etrangere',
    titre: `Grève reconductible — site de production de votre filiale polonaise`,
    expediteur: `Le directeur de la filiale de Wrocław — appel à 5 h 50, vocabulaire de crise`,
    corps: `Le personnel de votre filiale polonaise a voté la grève reconductible et revendique un alignement salarial sur les standards du groupe. La note interne rappelle que l'indice de coût salarial local (${COUNTRIES_2026.PL.indiceCoutSalarial} contre 100 en France) fonde précisément la présence du groupe dans le pays — argument que la direction locale juge « exact, mais difficile à porter en assemblée générale du personnel ». Les piquets sont décrits comme « déterminés et bien organisés », la seconde qualité étant la plus préoccupante.`,
    tags: { actes: [5], filialesEtrangeresRequises: true },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Négocier une hausse locale pluriannuelle`,
        effets: [
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 12 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 4 },
        ],
      },
      {
        libelle: `Tenir : la grève coûtera moins cher que l'alignement`,
        effets: [
          { type: 'GREVE', joursParMois: 8, moisDuree: 2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -7 },
        ],
      },
      {
        libelle: `Évoquer publiquement une « revue de l'empreinte industrielle »`,
        effets: [
          { type: 'GREVE', joursParMois: 4, moisDuree: 1 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -10 },
          { type: 'REPUTATION_DELTA', delta: -0.2 },
        ],
      },
    ],
  },
  {
    id: 'droits-douane-surprise',
    titre: `Câble commercial — relèvement unilatéral des droits de douane`,
    expediteur: `Service économique régional — câble, tableau des lignes tarifaires en annexe`,
    corps: `Un partenaire commercial majeur relève ses droits de douane sur votre famille de produits, la ligne tarifaire rejoignant sans préavis la borne haute des barèmes (${pctEntier(DOUANE_MAX)} %). Le communiqué local présente la mesure comme « un rééquilibrage des conditions de concurrence », le rééquilibrage étant, comme souvent, orienté. Vos incoterms mettent les droits à la charge de l'acheteur ou du vendeur selon des stipulations que trois de vos contrats estiment chacune contraires.`,
    tags: { actes: [5] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Répercuter les droits sur les prix locaux`,
        effets: [{ type: 'DEMANDE_MULT', facteur: 0.95, moisDuree: 6 }],
      },
      {
        libelle: `Absorber pour tenir les parts de marché`,
        effets: [{ type: 'COUT_MULT', facteur: 1.04, moisDuree: 6 }],
      },
      {
        libelle: `Déplacer l'assemblage final dans la zone tarifaire`,
        effets: [
          { type: 'DEPENSE', libelle: `Transfert de l'assemblage final — zone tarifaire`, montant: 450_000 },
          { type: 'COUT_MULT', facteur: 0.99, moisDuree: 12 },
        ],
      },
    ],
  },
  {
    id: 'couverture-change-comite',
    titre: `Note de la salle des marchés — politique de couverture de change`,
    expediteur: `Votre trésorier groupe — note trimestrielle, graphiques en nuancier de gris`,
    corps: `Le comité des risques observe que l'exposition du groupe aux devises n'est couverte « qu'en cas d'inquiétude du trésorier », politique dont le caractère systématique reste à démontrer. La couverture à terme de l'ensemble des flux coûterait de ${pctUneDecimale(FX_2026.couvertureForward.coutAnnuelMin)} à ${pctUneDecimale(FX_2026.couvertureForward.coutAnnuelMax)} % du notionnel par an — le prix, note la synthèse, « d'une nuit de sommeil par comité ». La décision vous revient, le trésorier ayant « déjà donné son avis, plusieurs fois, par écrit ».`,
    tags: { actes: [5], filialesEtrangeresRequises: true },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Adopter une couverture systématique du budget`,
        effets: [
          { type: 'DEPENSE', libelle: `Programme annuel de couverture de change — primes forward`, montant: 110_000 },
          { type: 'ENERGIE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Rester exposé et assumer la volatilité`,
        effets: [{ type: 'ENERGIE_DELTA', delta: -2 }],
      },
    ],
  },

  // ————— ESG, réputation & société —————
  {
    id: 'enquete-journalistique-internationale',
    titre: `Demande de réponses — consortium international de journalistes d'investigation`,
    expediteur: `Le consortium — courriel commun de quatorze rédactions, délai de réponse : 72 heures`,
    corps: `Quatorze rédactions de onze pays publieront la semaine prochaine une enquête commune sur les pratiques fiscales et sociales de votre groupe, fondée sur « des documents internes dont l'authenticité a été vérifiée » — formulation qui répond à une question que vous n'aviez pas encore posée publiquement. Le questionnaire joint compte soixante-trois questions, numérotées, dont la seule lecture constitue une expérience. Toute absence de réponse sera mentionnée comme telle, question par question.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Répondre aux soixante-trois questions, en droit et en fait`,
        effets: [
          { type: 'DEPENSE', libelle: `Cellule de réponse — enquête internationale`, montant: 120_000 },
          { type: 'ENERGIE_DELTA', delta: -7 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
      {
        libelle: `Une déclaration générale « de transparence », sans les réponses`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.3 },
          { type: 'DEMANDE_MULT', facteur: 0.94, moisDuree: 4 },
        ],
      },
      {
        libelle: `Judiciariser : mise en demeure aux quatorze rédactions`,
        effets: [
          { type: 'DEPENSE', libelle: `Mises en demeure — consortium de rédactions`, montant: 220_000 },
          { type: 'REPUTATION_DELTA', delta: -0.2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'notation-esg-degradee',
    titre: `Communiqué — dégradation de votre notation extra-financière`,
    expediteur: `L'agence de notation ESG — communiqué, méthodologie en annexe, 214 pages`,
    corps: `L'agence abaisse la note ESG du groupe de deux crans, invoquant « un écart persistant entre la trajectoire publiée et les indicateurs constatés », l'écart étant illustré par vos propres chiffres, aimablement mis en regard. Trois fonds « article 9 » devront céder leur position, et votre prochaine émission obligataire s'annoncera « verte » avec davantage de difficulté. Le service développement durable rappelle avoir « alerté en interne », et produit les courriels.`,
    tags: { actes: [5] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Plan de remédiation chiffré et audité`,
        effets: [
          { type: 'DEPENSE', libelle: `Plan de remédiation ESG — audit et jalons publics`, montant: 280_000 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
          { type: 'COUT_MULT', facteur: 1.01, moisDuree: 12 },
        ],
      },
      {
        libelle: `Contester la méthodologie des 214 pages`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -4 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
      {
        libelle: `Réécrire la communication plutôt que la trajectoire`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -6 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
    ],
  },
  {
    id: 'fondation-sommee-expliquer',
    titre: `Demande d'explications — emploi des fonds de votre fondation d'entreprise`,
    expediteur: `La Cour des comptes — référé, publication au rapport annuel envisagée`,
    corps: `Dans le cadre du contrôle de l'emploi des fonds issus de la générosité et des avantages fiscaux qui s'y attachent, la Cour observe que votre fondation d'entreprise a consacré, sur le dernier exercice, une part prépondérante de ses ressources à « des frais de fonctionnement, de communication et de réception », la part résiduelle allant aux causes soutenues. Le rapport note que le gala annuel de la fondation a coûté davantage que l'ensemble de ses subventions distribuées, performance dont la Cour « prend acte ». Vos observations sont attendues sous deux mois.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Publier les comptes détaillés et réformer la gouvernance`,
        effets: [
          { type: 'DEPENSE', libelle: `Refonte de la gouvernance de la fondation`, montant: 90_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
      {
        libelle: `Recapitaliser la fondation et doubler les subventions distribuées`,
        effets: [
          { type: 'DEPENSE', libelle: `Dotation complémentaire — fondation d'entreprise`, montant: 200_000 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
        ],
      },
      {
        libelle: `Mettre la fondation « en sommeil », sans bruit`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.2 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'rappel-produit-mondial',
    titre: `DÉPÊCHE — « Rappel mondial : votre produit phare en cause »`,
    expediteur: `Votre directeur qualité, puis l'agence Écofil, dans cet ordre, à onze minutes d'écart`,
    corps: `Un défaut de série affectant votre produit le plus vendu est confirmé sur trois continents ; deux autorités de surveillance des marchés ont ouvert des procédures et une troisième « suit la situation avec attention », formule dont le degré de menace est abondamment documenté. Le protocole de rappel mondial est prêt — il a été rédigé, comme tous les bons protocoles, en espérant ne jamais servir. Chaque heure de retard se lit désormais en parts de marché et en capitaux propres.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Rappel volontaire mondial, immédiat et assumé`,
        effets: [
          { type: 'DEPENSE', libelle: `Rappel produit mondial — logistique, remplacement, hotlines`, montant: 1_200_000 },
          { type: 'DEMANDE_MULT', facteur: 0.92, moisDuree: 4 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
        ],
      },
      {
        libelle: `Rappel ciblé sur les seuls lots tracés`,
        effets: [
          { type: 'DEPENSE', libelle: `Rappel produit ciblé — lots identifiés`, montant: 450_000 },
          { type: 'DEMANDE_MULT', facteur: 0.9, moisDuree: 6 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -6 },
        ],
      },
      {
        libelle: `Attendre les injonctions officielles`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -10 },
          { type: 'REPUTATION_DELTA', delta: -0.4 },
          { type: 'DEMANDE_MULT', facteur: 0.85, moisDuree: 6 },
        ],
      },
    ],
  },
  {
    id: 'data-center-souverainete',
    titre: `Audition parlementaire — souveraineté de vos données stratégiques`,
    expediteur: `Commission d'enquête parlementaire — convocation, retransmission publique`,
    corps: `Une commission d'enquête sur la souveraineté numérique convoque votre directeur des systèmes d'information : l'ensemble des données industrielles du groupe est hébergé chez un fournisseur de cloud soumis à des lois extraterritoriales, situation que votre contrat qualifie de « conforme à l'état de l'art » et la commission de « dépendance librement consentie ». La retransmission sera publique, les questions sont préparées, et vos réponses seront comparées à vos déclarations antérieures, dont la commission dispose en version surlignée.`,
    tags: { actes: [5] },
    poids: 3,
    unique: true,
    negatif: true,
    choix: [
      {
        libelle: `Annoncer la migration vers un hébergeur qualifié souverain`,
        effets: [
          { type: 'DEPENSE', libelle: `Migration cloud souverain — données industrielles`, montant: 650_000 },
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 12 },
          { type: 'REPUTATION_DELTA', delta: 0.2 },
        ],
      },
      {
        libelle: `Chiffrement renforcé, clés conservées en interne`,
        effets: [
          { type: 'DEPENSE', libelle: `Programme de chiffrement — gestion souveraine des clés`, montant: 180_000 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Défendre le statu quo au nom de la performance`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.2 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'csrd-rapport-durabilite',
    titre: `Rapport de durabilité (CSRD) — observations de l'organisme de vérification`,
    expediteur: `Votre vérificateur de durabilité — lettre de mission, réserves pré-imprimées`,
    corps: `Votre groupe, dépassant ${CSRD.employes} salariés et ${enMillionsEuros(CSRD.ca)} millions d'euros de chiffre d'affaires, publie un rapport de durabilité soumis à vérification indépendante. L'organisme tiers relève que quatorze indicateurs requis reposent sur « des estimations dont la méthode reste à formaliser », formule de vérificateur signifiant qu'ils ont été estimés en réunion. Le coût annuel de l'exercice, de ${enMilliersEuros(CSRD_COUT_MIN)} à ${enMilliersEuros(CSRD_COUT_MAX)} k€ selon la place, est présenté comme « un investissement dans la confiance ».`,
    tags: { actes: [5] },
    poids: 4,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Outiller la collecte : données auditables dès l'an prochain`,
        effets: [
          { type: 'DEPENSE', libelle: `Outillage du reporting de durabilité (CSRD)`, montant: 300_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Publier avec les réserves de l'organisme`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.1 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'lanceur-alerte-sapin2',
    titre: `Signalement interne — dispositif anticorruption (loi Sapin 2)`,
    expediteur: `Votre référent alerte — canal sécurisé, accusé de réception horodaté`,
    corps: `Le dispositif d'alerte interne — obligatoire au-delà de ${GROWTH_2026.grandeEntreprise.sapin2SeuilSalaries} salariés — a recueilli un signalement circonstancié : des « commissions d'apporteur d'affaires » auraient accompagné trois contrats export, versées à une société de conseil dont l'effectif se limite au gérant et dont l'adresse est une villa balnéaire. Le lanceur d'alerte bénéficie de la protection légale ; le dossier, lui, ne protège personne. L'Agence française anticorruption s'invite statistiquement dans ce genre d'histoires.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Enquête interne indépendante, résultats présentés au conseil`,
        effets: [
          { type: 'DEPENSE', libelle: `Enquête interne indépendante — commissions export`, montant: 190_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 3 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Révélation spontanée au parquet, convention judiciaire en ligne de mire`,
        effets: [
          { type: 'DEPENSE', libelle: `Révélation spontanée — négociation d'une convention judiciaire`, montant: 550_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 5 },
          { type: 'REPUTATION_DELTA', delta: -0.2 },
        ],
      },
      {
        libelle: `Requalifier les commissions en « frais commerciaux »`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -14 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -5 },
        ],
      },
    ],
  },
  {
    id: 'cyber-attaque-etatique',
    titre: `Alerte de niveau maximal — intrusion attribuée à un acteur étatique`,
    expediteur: `Votre RSSI, puis l'ANSSI — conférence téléphonique sécurisée`,
    corps: `L'intrusion détectée dans les systèmes industriels du groupe est attribuée « avec un niveau de confiance élevé » à un groupe d'attaquants lié à un État, dont l'intérêt pour vos plans de fabrication relève, selon l'ANSSI, « de l'espionnage économique classiquement structuré ». Les attaquants sont présents « depuis plusieurs mois », discrets, méthodiques, et mieux documentés sur votre réseau que votre propre direction informatique — comparaison que le rapport établit sans méchanceté.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Remédiation complète sous pilotage ANSSI`,
        effets: [
          { type: 'DEPENSE', libelle: `Remédiation cyber — pilotage ANSSI et prestataires qualifiés`, montant: 500_000 },
          { type: 'CAPACITE_MULT', facteur: 0.85, moisDuree: 2 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Nettoyage discret, sans notification`,
        effets: [
          { type: 'SCORE_LEGALITE_DELTA', delta: -9 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
      {
        libelle: `Reconstruire le réseau industriel segment par segment`,
        effets: [
          { type: 'DEPENSE', libelle: `Reconstruction du réseau industriel — segmentation`, montant: 800_000 },
          { type: 'CAPACITE_MULT', facteur: 0.75, moisDuree: 3 },
          { type: 'ENERGIE_DELTA', delta: -6 },
        ],
      },
    ],
  },

  // ————— Vie du groupe monde : gouvernance, souveraineté, empire —————
  {
    id: 'ief-bercy-examen',
    titre: `Procédure d'examen — investissements étrangers en France`,
    expediteur: `Ministère de l'Économie — direction générale du Trésor, bureau du contrôle des investissements`,
    corps: `Madame, Monsieur, la prise de participation envisagée par un fonds souverain étranger au capital de votre société relève du régime des investissements étrangers en France, vos activités touchant à des intérêts jugés stratégiques. L'opération est suspendue à une autorisation préalable, laquelle peut être assortie de conditions, lesquelles peuvent être nombreuses. Le Trésor vous remercie de votre coopération et rappelle qu'une réalisation sans autorisation expose l'investisseur et la cible, l'ordre des deux étant indifférent.`,
    tags: { actes: [5] },
    poids: 2,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Constituer le dossier et accepter les conditions`,
        effets: [
          { type: 'DEPENSE', libelle: `Dossier d'autorisation — investissements étrangers en France`, montant: 90_000 },
          { type: 'SCORE_LEGALITE_DELTA', delta: 2 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Restructurer l'entrée « via une entité européenne de circonstance »`,
        effets: [{ type: 'SCORE_LEGALITE_DELTA', delta: -11 }],
      },
      {
        libelle: `Renoncer à l'investisseur et chercher ailleurs`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'REPUTATION_DELTA', delta: 0.1 },
        ],
      },
    ],
  },
  {
    id: 'succession-fondateur-depeche',
    titre: `DÉPÊCHE — « Après l'empire, l'héritier : la question que le marché se pose »`,
    expediteur: `Agence Écofil — papier d'analyse, citations « d'un proche du dossier »`,
    corps: `PARIS (Écofil) — Un papier d'analyse s'interroge sur « l'après » : votre groupe, note l'agence, « repose sur un dirigeant dont l'agenda constitue le principal document stratégique ». Un « proche du dossier », dont chacun cherche l'identité alors qu'elle est évidente, confie que « rien n'est prêt ». Les investisseurs institutionnels demandent un plan de succession écrit ; votre conseil, plus prudent, demande d'abord qui a parlé.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Publier un plan de succession structuré`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: 0.1 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 4 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Démentir : « le sujet n'est pas d'actualité »`,
        effets: [
          { type: 'REPUTATION_DELTA', delta: -0.1 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Nommer un directeur général délégué`,
        effets: [
          { type: 'DEPENSE', libelle: `Chasse de dirigeants — directeur général délégué`, montant: 100_000 },
          { type: 'ENERGIE_DELTA', delta: 5 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -3 },
        ],
      },
    ],
  },
  {
    id: 'comite-entreprise-europeen',
    titre: `Demande de constitution — comité d'entreprise européen`,
    expediteur: `Groupe spécial de négociation — courrier cosigné en quatre langues`,
    corps: `Les représentants des salariés de vos implantations européennes demandent la constitution d'un comité d'entreprise européen, votre groupe remplissant les conditions d'effectif transnational. Le courrier, cosigné en quatre langues, précise que la version française « fait foi pour l'ironie ». Une négociation d'accord devra s'ouvrir, faute de quoi les prescriptions subsidiaires s'appliqueront d'office — l'expérience montrant qu'un accord négocié coûte toujours moins cher qu'une loi appliquée par dépit.`,
    tags: { actes: [5], filialesEtrangeresRequises: true },
    poids: 3,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Négocier un accord de constitution ambitieux`,
        effets: [
          { type: 'DEPENSE', libelle: `Négociation et fonctionnement — comité d'entreprise européen`, montant: 110_000 },
          { type: 'CLIMAT_SOCIAL_DELTA', delta: 6 },
          { type: 'ENERGIE_DELTA', delta: -3 },
        ],
      },
      {
        libelle: `Laisser courir le délai et subir les prescriptions subsidiaires`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -7 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -4 },
        ],
      },
    ],
  },
  {
    id: 'assurance-do-flambee',
    titre: `Renouvellement de la police « dirigeants et mandataires sociaux »`,
    expediteur: `Votre courtier d'assurance — projection de prime, graphique ascendant`,
    corps: `Le renouvellement de votre assurance responsabilité des dirigeants s'annonce « dans un marché durci » : entre l'OPA qui rôde, les enquêtes en cours et « l'exposition médiatique du dirigeant », l'assureur propose une prime sans commune mesure avec la fourchette usuelle des sociétés non cotées (${enMilliersEuros(DO_ANNUEL_MIN)} à ${enMilliersEuros(DO_ANNUEL_MAX)} k€ par an), fourchette dont votre groupe est sorti « par le haut, à tous les sens du terme ». Le courtier rappelle qu'administrer une société cotée sans cette police relève « du sport de combat pratiqué sans protège-dents ».`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: true,
    choix: [
      {
        libelle: `Payer la prime et dormir`,
        effets: [
          { type: 'DEPENSE', libelle: `Prime annuelle — assurance dirigeants et mandataires sociaux`, montant: 120_000 },
          { type: 'ENERGIE_DELTA', delta: 2 },
        ],
      },
      {
        libelle: `Négocier : franchise doublée, plafond réduit`,
        effets: [
          { type: 'DEPENSE', libelle: `Prime réduite — franchise doublée, plafond réduit`, montant: 60_000 },
          { type: 'ENERGIE_DELTA', delta: -2 },
        ],
      },
      {
        libelle: `Renoncer à la couverture cette année`,
        effets: [
          { type: 'CLIMAT_SOCIAL_DELTA', delta: -4 },
          { type: 'ENERGIE_DELTA', delta: -5 },
        ],
      },
    ],
  },
  {
    id: 'relocalisation-subventionnee',
    titre: `Proposition ministérielle — relocalisation d'une ligne de production stratégique`,
    expediteur: `Cabinet du ministre chargé de l'industrie — appel « informel », suivi d'un dossier formel`,
    corps: `Le cabinet vous propose « une belle histoire » : relocaliser en France une ligne de production aujourd'hui à l'étranger, avec à la clé une subvention France 2030, une visite ministérielle en gilet de sécurité et « un récit industriel dont le pays a besoin ». Le dossier précise que la subvention est conditionnée à des engagements d'emploi « fermes », adjectif dont la portée juridique excède largement le sentiment patriotique.`,
    tags: { actes: [5] },
    poids: 2,
    unique: true,
    negatif: false,
    choix: [
      {
        libelle: `Relocaliser, subvention et engagements d'emploi compris`,
        effets: [
          { type: 'SUBVENTION', libelle: `Subvention France 2030 — relocalisation industrielle`, montant: 1_500_000 },
          { type: 'COUT_MULT', facteur: 1.02, moisDuree: 24 },
          { type: 'REPUTATION_DELTA', delta: 0.3 },
        ],
      },
      {
        libelle: `Décliner : l'équation économique ne ferme pas`,
        effets: [
          { type: 'ENERGIE_DELTA', delta: -2 },
          { type: 'REPUTATION_DELTA', delta: -0.1 },
        ],
      },
    ],
  },
  {
    id: 'mega-contrat-souverain',
    titre: `Câble commercial — appel d'offres souverain « à conditions locales »`,
    expediteur: `Votre directeur export — compte rendu de mission, paragraphe 7 rédigé au conditionnel`,
    corps: `Un État client propose au groupe un contrat d'équipement pluriannuel « transformant », dont l'attribution suppose, au paragraphe 7 du compte rendu, « l'accompagnement d'un consultant local incontournable, recommandé par le cabinet du ministre, rémunéré au succès ». Le directeur export précise que « tout le monde le fait », affirmation statistiquement vérifiable dans les registres des bailleurs internationaux, colonne des entreprises exclues.`,
    tags: { actes: [5] },
    poids: 3,
    unique: false,
    negatif: false,
    choix: [
      {
        libelle: `Concourir sans intermédiaire, prix et technique seuls`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.05, moisDuree: 12 },
          { type: 'ENERGIE_DELTA', delta: -4 },
        ],
      },
      {
        libelle: `Mandater le « consultant incontournable »`,
        effets: [
          { type: 'DEMANDE_MULT', facteur: 1.12, moisDuree: 12 },
          { type: 'SCORE_LEGALITE_DELTA', delta: -15 },
        ],
      },
      {
        libelle: `Se retirer de l'appel d'offres`,
        effets: [{ type: 'REPUTATION_DELTA', delta: 0.1 }],
      },
    ],
  },
]

/** Pool complet (actes I-V) — les filtres de tags font le tri au tirage. */
export const EVENTS_TOUS: EvenementDef[] = [
  ...EVENTS_ACTES_1_2,
  ...EVENTS_ACTE_3,
  ...EVENTS_ACTE_4,
  ...EVENTS_ACTE_5,
]
