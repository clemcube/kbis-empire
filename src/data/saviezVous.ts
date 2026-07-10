// « LE SAVIEZ-VOUS ? » — cartes pédagogiques déclenchées la PREMIÈRE fois qu'une mécanique
// mord (docs/PEDAGOGIE.md). Fichier de DONNÉES : chaque texte énonce un fait réel vérifiable,
// SANS montant en euros ni taux en pourcentage (règle R2) — les faits chiffrés renvoient à la
// fiche codex correspondante, qui les porte via ses références {ref:} résolues contre les
// fichiers de vérité légale (R1). Ton complice, jamais donneur de leçons. Millésime : 2026.
// Le branchement UI/moteur (consommation des déclencheurs) relève d'un lot ultérieur —
// ce fichier livre la donnée et les types.

import type { CodexId } from './codex'

// ————————————————————————————————— Types —————————————————————————————————

/**
 * Déclencheurs mécaniques du jeu — chacun correspond à la PREMIÈRE occurrence d'un événement
 * de gameplay (posé par le turnResolver / le store au lot d'intégration). Union fermée :
 * l'intégrateur ne peut déclencher que ce qui existe ici.
 */
export const DECLENCHEURS_SAVIEZ_VOUS = [
  // Acte I — la vie déclarative du créateur
  'PREMIERE_DECLARATION_URSSAF',
  'PREMIERE_DECLARATION_CA_NUL',
  'PREMIERE_PENALITE_DECLARATIVE',
  'TAXATION_OFFICE',
  'PREMIERE_TVA',
  'PREMIERE_CA12',
  'SORTIE_FRANCHISE_TVA',
  'DEPASSEMENT_PLAFOND_MICRO',
  'PREMIER_ACOMPTE_IS',
  'PREMIER_SOLDE_IS',
  'PREMIERE_CFE',
  'ARNAQUE_EVITEE',
  'PREMIERE_FACTURE_IMPAYEE',
  'PREMIER_DELAI_PAIEMENT_LONG',
  'MANDAT_EXPERT_COMPTABLE',
  // Acte II — l'employeur et la société
  'ENTREE_ACTE_2',
  'PREMIERE_EMBAUCHE',
  'PREMIERE_DSN',
  'PREMIER_CONTROLE_URSSAF',
  'PREMIER_CONTROLE_FISCAL',
  'PREMIERS_DIVIDENDES',
  'FRANCHISSEMENT_SEUIL_11',
  // Acte III — la PME structurée
  'ENTREE_ACTE_3',
  'FRANCHISSEMENT_SEUIL_50',
  'PREMIERE_PARTICIPATION',
  'PREMIERE_NAO',
  'NOMINATION_CAC',
  'PREMIERE_GREVE',
  'PREMIERE_LEVEE',
  'PREMIER_EXPORT_UE',
  // Acte IV — le groupe
  'ENTREE_ACTE_4',
  'CREATION_HOLDING',
  'INTEGRATION_FISCALE_OPTEE',
  'PREMIER_LBO',
  'BRIS_COVENANT',
  'PREMIERE_ACQUISITION',
  'CESSATION_PAIEMENTS',
  'OUVERTURE_PROCEDURE_COLLECTIVE',
  // Acte V — la multinationale
  'ENTREE_ACTE_5',
  'PREMIERE_FILIALE_ETRANGERE',
] as const

export type DeclencheurSaviezVous = (typeof DECLENCHEURS_SAVIEZ_VOUS)[number]

export interface CarteSaviezVous {
  /** Id stable, préfixé `sv/` — ne jamais renommer (sauvegardes : cartes déjà vues). */
  id: string
  /** Première occurrence de la mécanique qui affiche la carte. */
  declencheur: DeclencheurSaviezVous
  /** Deux à trois phrases : un fait réel vérifiable, ton complice — zéro chiffre légal (R2). */
  texte: string
  /** Renvoi vers la fiche codex qui porte les chiffres exacts (références {ref:} — R1). */
  codexId?: CodexId
  /** Source réelle (organisme et/ou site officiel) quand aucune fiche codex ne la porte. */
  source?: string
}

// ————————————————————————————————— Les cartes —————————————————————————————————

export const SAVIEZ_VOUS: CarteSaviezVous[] = [
  // ————— Acte I — la vie déclarative du créateur —————
  {
    id: 'sv/premiere-declaration-urssaf',
    declencheur: 'PREMIERE_DECLARATION_URSSAF',
    texte: `Dans la vraie vie, cette déclaration se fait sur autoentrepreneur.urssaf.fr, et la première n'arrive qu'après un délai de carence suivant le début d'activité. Déclarer n'est pas payer : le formulaire d'abord, le prélèvement ensuite. La fiche du codex donne le calendrier exact, mensuel ou trimestriel.`,
    codexId: 'codex/urssaf-micro',
  },
  {
    id: 'sv/premiere-declaration-ca-nul',
    declencheur: 'PREMIERE_DECLARATION_CA_NUL',
    texte: `Un mois sans le moindre encaissement se déclare quand même, à zéro — c'est la déclaration qui compte, pas le montant. Et attention au long terme : une trop longue série de déclarations à zéro finit par entraîner la perte du régime micro. Le codex précise la durée exacte.`,
    codexId: 'codex/urssaf-micro',
  },
  {
    id: 'sv/premiere-penalite-declarative',
    declencheur: 'PREMIERE_PENALITE_DECLARATIVE',
    texte: `La pénalité pour déclaration manquante existe vraiment : elle est due PAR déclaration oubliée, même si le chiffre d'affaires était nul. Son montant est une fraction du plafond mensuel de la sécurité sociale, revalorisé chaque année — la fiche codex donne la valeur 2026.`,
    codexId: 'codex/urssaf-micro',
  },
  {
    id: 'sv/taxation-office',
    declencheur: 'TAXATION_OFFICE',
    texte: `Quand on ne déclare pas, l'administration calcule à votre place — et jamais à votre avantage : la base retenue est forfaitaire, assise sur les plafonds majorés du régime, avec majoration par manquement. Régulariser avant la taxation d'office coûte toujours moins cher que la subir.`,
    codexId: 'codex/urssaf-micro',
  },
  {
    id: 'sv/premiere-tva',
    declencheur: 'PREMIERE_TVA',
    texte: `La TVA que vous facturez ne vous a jamais appartenu : vous la collectez pour l'État, qui vient la chercher via la déclaration CA3. Au réel normal, elle se dépose chaque mois, même quand elle est « néante ». Le vrai piège de trésorerie : dépenser la TVA collectée avant l'échéance.`,
    codexId: 'codex/ca3',
  },
  {
    id: 'sv/premiere-ca12',
    declencheur: 'PREMIERE_CA12',
    texte: `Au régime réel simplifié, la TVA se paie par acomptes semestriels en cours d'année, puis la déclaration annuelle CA12 régularise le tout — solde à payer ou excédent remboursé. Les petits redevables sont même dispensés d'acomptes sous un seuil de TVA annuelle, que la fiche codex précise.`,
    codexId: 'codex/ca12',
  },
  {
    id: 'sv/sortie-franchise-tva',
    declencheur: 'SORTIE_FRANCHISE_TVA',
    texte: `La franchise en base dispense de facturer la TVA — avec la mention obligatoire « TVA non applicable, art. 293 B du CGI » sur chaque facture. En sortir n'est pas une punition : vous facturez la TVA, mais vous récupérez enfin celle de vos achats. Le codex donne les seuils exacts 2026.`,
    codexId: 'codex/franchise-tva',
  },
  {
    id: 'sv/depassement-plafond-micro',
    declencheur: 'DEPASSEMENT_PLAFOND_MICRO',
    texte: `Dépasser le plafond micro une année ne fait pas tomber le régime : c'est le dépassement sur deux années consécutives qui provoque la bascule vers un régime réel. La transition se prépare — comptabilité complète, TVA, imposition au réel — et le codex détaille les plafonds par activité.`,
    codexId: 'codex/plafonds-micro',
  },
  {
    id: 'sv/premier-acompte-is',
    declencheur: 'PREMIER_ACOMPTE_IS',
    texte: `L'impôt sur les sociétés se paie par acomptes trimestriels calculés sur le bénéfice de l'exercice PRÉCÉDENT — l'État vous fait crédit à l'envers. Bonne nouvelle du démarrage : pas d'acomptes au premier exercice, faute de référence. Le calendrier exact est dans la fiche codex.`,
    codexId: 'codex/is-acomptes-solde',
  },
  {
    id: 'sv/premier-solde-is',
    declencheur: 'PREMIER_SOLDE_IS',
    texte: `Après la clôture, le relevé de solde compare l'IS réellement dû aux acomptes versés : solde à payer ou excédent restitué. Les PME bénéficient d'un taux réduit sur une première tranche de bénéfice, sous conditions — le codex donne le taux, la tranche et la date limite.`,
    codexId: 'codex/is-acomptes-solde',
  },
  {
    id: 'sv/premiere-cfe',
    declencheur: 'PREMIERE_CFE',
    texte: `La cotisation foncière des entreprises n'est pas due l'année de création — mais la déclaration initiale 1447-C, elle, doit partir avant le 31 décembre de cette même année. Et une base minimale s'applique même sans local professionnel : travailler de sa cuisine n'exonère pas.`,
    codexId: 'codex/cfe',
  },
  {
    id: 'sv/arnaque-evitee',
    declencheur: 'ARNAQUE_EVITEE',
    texte: `Aucun registre officiel ne facture l'immatriculation par courrier à Marianne floue : ces « registres du commerce » privés vendent une inscription sans valeur, en petits caractères. Les vraies administrations n'exigent jamais de paiement par courrier pré-rempli. En cas de doute : signal.conso.gouv.fr.`,
    codexId: 'codex/arnaques-createurs',
  },
  {
    id: 'sv/premiere-facture-impayee',
    declencheur: 'PREMIERE_FACTURE_IMPAYEE',
    texte: `Les pénalités de retard et l'indemnité forfaitaire de recouvrement sont dues DE PLEIN DROIT, sans relance ni mise en demeure — le code de commerce l'impose. Peu d'entreprises osent les réclamer ; les mentionner sur vos factures est pourtant obligatoire. Les montants exacts sont au codex.`,
    codexId: 'codex/penalites-retard-clients',
  },
  {
    id: 'sv/premier-delai-paiement-long',
    declencheur: 'PREMIER_DELAI_PAIEMENT_LONG',
    texte: `Les délais de paiement entre entreprises sont plafonnés par la loi — c'est l'héritage de la loi de modernisation de l'économie. La DGCCRF contrôle, sanctionne et PUBLIE le nom des mauvais payeurs, grands groupes compris. Un grand compte qui exige plus que le plafond légal est hors la loi, pas malin.`,
    codexId: 'codex/bfr-delais-paiement',
  },
  {
    id: 'sv/mandat-expert-comptable',
    declencheur: 'MANDAT_EXPERT_COMPTABLE',
    texte: `« Expert-comptable » est un titre protégé : seuls les inscrits au tableau de l'ordre peuvent tenir la comptabilité d'autrui, et l'exercice illégal est un délit. Avant de signer un mandat, une vérification sur le site de l'ordre prend deux minutes et évite des années d'ennuis.`,
    source: `Ordre des experts-comptables — experts-comptables.fr (annuaire officiel)`,
  },
  // ————— Acte II — l'employeur et la société —————
  {
    id: 'sv/entree-acte-2',
    declencheur: 'ENTREE_ACTE_2',
    texte: `Passer en société crée une personne morale distincte : son patrimoine n'est plus le vôtre, sa dette n'est plus la vôtre — en principe. Car la banque connaît la parade : la caution personnelle du dirigeant, qui ramène votre maison dans l'équation. La fiche codex compare les statuts.`,
    codexId: 'codex/choix-statut',
  },
  {
    id: 'sv/premiere-embauche',
    declencheur: 'PREMIERE_EMBAUCHE',
    texte: `Avant même la première heure travaillée, la déclaration préalable à l'embauche (DPAE) doit être transmise à l'URSSAF — c'est elle qui rend l'embauche légale. Et le vrai coût d'un salarié dépasse largement son brut : le codex détaille le coût employeur complet, charges comprises.`,
    codexId: 'codex/embauche-cout-employeur',
  },
  {
    id: 'sv/premiere-dsn',
    declencheur: 'PREMIERE_DSN',
    texte: `La déclaration sociale nominative a remplacé une trentaine de déclarations : un seul fichier mensuel, tiré de la paie, alimente URSSAF, retraite, maladie et impôt à la source. Sa ponctualité n'est pas optionnelle — chaque retard se paie par salarié, comme le précise la fiche codex.`,
    codexId: 'codex/dsn',
  },
  {
    id: 'sv/premier-controle-urssaf',
    declencheur: 'PREMIER_CONTROLE_URSSAF',
    texte: `Hors travail dissimulé, un contrôle URSSAF s'annonce toujours par un avis préalable, et la Charte du cotisant contrôlé vous est opposable : elle encadre ce que l'inspecteur peut demander et comment contester. Un dossier bien classé raccourcit le contrôle — et parfois l'addition.`,
    codexId: 'codex/controle-urssaf-fiscal',
  },
  {
    id: 'sv/premier-controle-fiscal',
    declencheur: 'PREMIER_CONTROLE_FISCAL',
    texte: `Lors d'une vérification de comptabilité, vous avez le DROIT de vous faire assister du conseil de votre choix — l'avis de vérification doit vous le rappeler, sous peine de nullité de la procédure. Les garanties du contribuable vérifié existent : les connaître change le rapport de force.`,
    codexId: 'codex/controle-urssaf-fiscal',
  },
  {
    id: 'sv/premiers-dividendes',
    declencheur: 'PREMIERS_DIVIDENDES',
    texte: `Les dividendes ne cotisent pas pour votre retraite ni votre prévoyance : tout arbitrer vers eux, c'est s'appauvrir en droits sociaux. L'arbitrage rémunération/dividendes dépend du statut, du taux d'imposition et de l'horizon — la fiche codex pose les termes réels du calcul.`,
    codexId: 'codex/dividendes-vs-remuneration',
  },
  {
    id: 'sv/franchissement-seuil-11',
    declencheur: 'FRANCHISSEMENT_SEUIL_11',
    texte: `Le comité social et économique devient obligatoire dès que l'effectif atteint le premier seuil social : l'employeur doit organiser les élections, même si personne ne se présente — le procès-verbal de carence en atteste. Ne pas les organiser du tout est un délit d'entrave.`,
    codexId: 'codex/seuils-sociaux',
  },
  // ————— Acte III — la PME structurée —————
  {
    id: 'sv/entree-acte-3',
    declencheur: 'ENTREE_ACTE_3',
    texte: `À cette échelle, les obligations arrivent par paliers d'effectif : représentation du personnel renforcée, négociations, contributions nouvelles. Depuis la loi PACTE, un seuil n'est « franchi » qu'après plusieurs années civiles consécutives au-dessus — le codex détaille le mécanisme.`,
    codexId: 'codex/seuils-sociaux',
  },
  {
    id: 'sv/franchissement-seuil-50',
    declencheur: 'FRANCHISSEMENT_SEUIL_50',
    texte: `Le grand seuil social déclenche une rafale d'obligations : participation des salariés, index de l'égalité professionnelle, règlement intérieur, CSE aux attributions élargies. Le lissage de la loi PACTE laisse du temps pour s'organiser — pas pour faire semblant de ne pas voir.`,
    codexId: 'codex/seuils-sociaux',
  },
  {
    id: 'sv/premiere-participation',
    declencheur: 'PREMIERE_PARTICIPATION',
    texte: `La participation aux résultats n'est pas un geste : c'est une obligation légale au-delà du seuil d'effectif, calculée par une formule fixée par la loi — bénéfice, capitaux propres, salaires et valeur ajoutée. Les sommes sont bloquées plusieurs années, sauf cas légaux de déblocage anticipé.`,
    codexId: 'codex/participation',
  },
  {
    id: 'sv/premiere-nao',
    declencheur: 'PREMIERE_NAO',
    texte: `La négociation annuelle obligatoire s'impose dès qu'un délégué syndical existe dans l'entreprise. L'obligation porte sur la NÉGOCIATION loyale — convoquer, informer, discuter — pas sur la conclusion d'un accord : on peut négocier sincèrement et ne pas s'entendre.`,
    codexId: 'codex/seuils-sociaux',
  },
  {
    id: 'sv/nomination-cac',
    declencheur: 'NOMINATION_CAC',
    texte: `Le commissaire aux comptes devient obligatoire quand la société dépasse des seuils de bilan, de chiffre d'affaires ou d'effectif. Détail qui change tout : s'il découvre des faits délictueux, il a l'OBLIGATION de les révéler au procureur de la République — c'est un auditeur, pas un allié.`,
    codexId: 'codex/seuils-sociaux',
  },
  {
    id: 'sv/premiere-greve',
    declencheur: 'PREMIERE_GREVE',
    texte: `Le droit de grève a valeur constitutionnelle : aucune sanction n'est possible pour fait de grève licite, et la retenue sur salaire doit être strictement proportionnelle à l'arrêt de travail. Payer les jours de grève pour « solder » un conflit est en revanche permis — et parfois rentable.`,
    source: `service-public.fr — le droit de grève du salarié`,
  },
  {
    id: 'sv/premiere-levee',
    declencheur: 'PREMIERE_LEVEE',
    texte: `Une term sheet n'est pas de l'argent en banque : la plupart de ses clauses ne sont pas engageantes, hors exclusivité et confidentialité. Et une levée se paie en capital : chaque tour dilue les fondateurs — la question n'est jamais « combien je lève » mais « que reste-t-il de mes parts à la fin ».`,
    source: `Bpifrance Création — guide de la levée de fonds`,
  },
  {
    id: 'sv/premier-export-ue',
    declencheur: 'PREMIER_EXPORT_UE',
    texte: `Vendre à un professionnel d'un autre pays de l'Union se fait hors TVA française : c'est l'acheteur qui autoliquide chez lui. En contrepartie, il vous faut un numéro de TVA intracommunautaire valide des deux côtés et un état récapitulatif dès le premier euro — le codex explique le circuit.`,
    codexId: 'codex/tva-intracom-oss',
  },
  // ————— Acte IV — le groupe —————
  {
    id: 'sv/entree-acte-4',
    declencheur: 'ENTREE_ACTE_4',
    texte: `Un groupe n'est pas une entreprise en plus grand : chaque société garde sa personnalité, ses comptes et ses dettes, et les flux entre elles — management fees, dividendes, prêts — doivent avoir une justification économique réelle. L'administration adore les conventions intragroupe mal ficelées.`,
    codexId: 'codex/integration-fiscale',
  },
  {
    id: 'sv/creation-holding',
    declencheur: 'CREATION_HOLDING',
    texte: `L'apport de titres à une holding met la plus-value en REPORT d'imposition, pas en exonération : l'impôt attend son heure. Et si la holding revend trop vite, le report tombe — sauf réinvestissement d'une fraction du produit dans un délai contraint. Le codex détaille l'article 150-0 B ter.`,
    codexId: 'codex/holding-150-0-b-ter',
  },
  {
    id: 'sv/integration-fiscale-optee',
    declencheur: 'INTEGRATION_FISCALE_OPTEE',
    texte: `Sous intégration fiscale, la mère devient seule redevable de l'IS calculé sur le résultat d'ensemble : les déficits des unes effacent les profits des autres, ce qu'aucune société isolée ne peut faire. Le billet d'entrée est une détention quasi totale des filiales — le codex donne le seuil.`,
    codexId: 'codex/integration-fiscale',
  },
  {
    id: 'sv/premier-lbo',
    declencheur: 'PREMIER_LBO',
    texte: `Dans un LBO, la dette d'acquisition est remboursée par les dividendes de la société achetée : c'est elle qui paie son propre rachat. Les covenants bancaires — ratios de dette sur excédent brut — sont la laisse du montage : tant qu'ils tiennent, le fonds dort. Le codex donne les ordres de grandeur.`,
    codexId: 'codex/lbo-covenants',
  },
  {
    id: 'sv/bris-covenant',
    declencheur: 'BRIS_COVENANT',
    texte: `Un covenant brisé rend en principe la dette exigible par ANTICIPATION — toute la dette, tout de suite. En pratique, la banque préfère négocier un waiver : une renonciation temporaire, facturée et assortie de conditions. Deux bris de suite, et la conversation change de ton.`,
    codexId: 'codex/lbo-covenants',
  },
  {
    id: 'sv/premiere-acquisition',
    declencheur: 'PREMIERE_ACQUISITION',
    texte: `La garantie d'actif-passif protège l'acquéreur contre les cadavres du placard : tout passif né AVANT la cession mais révélé après reste à la charge du cédant, dans la limite d'un plafond et d'une durée négociés au protocole. Sans elle, on achète l'historique les yeux fermés.`,
    source: `Bpifrance — céder ou reprendre une entreprise (la garantie d'actif-passif)`,
  },
  {
    id: 'sv/cessation-paiements',
    declencheur: 'CESSATION_PAIEMENTS',
    texte: `La cessation des paiements a une définition précise : l'actif DISPONIBLE ne couvre plus le passif EXIGIBLE — ce n'est ni « perdre de l'argent » ni « être endetté ». Le dirigeant dispose d'un délai légal très court pour la déclarer au tribunal ; au-delà, sa responsabilité personnelle s'invite.`,
    codexId: 'codex/cessation-paiements',
  },
  {
    id: 'sv/ouverture-procedure-collective',
    declencheur: 'OUVERTURE_PROCEDURE_COLLECTIVE',
    texte: `La sauvegarde — la procédure la plus protectrice — n'est possible qu'AVANT la cessation des paiements : attendre ferme des portes. Ouvrir une procédure gèle les dettes antérieures et suspend les poursuites : c'est un bouclier légal, pas une honte. Le codex compare les procédures.`,
    codexId: 'codex/procedures-collectives',
  },
  // ————— Acte V — la multinationale —————
  {
    id: 'sv/entree-acte-5',
    declencheur: 'ENTREE_ACTE_5',
    texte: `Une société cotée vit sous le régime de l'information permanente : toute information susceptible d'influencer le cours doit être publiée « dès que possible ». L'utiliser avant le marché est un délit d'initié — y compris pour un salarié qui a simplement bien écouté en réunion.`,
    source: `AMF — amf-france.org (information permanente et abus de marché)`,
  },
  {
    id: 'sv/premiere-filiale-etrangere',
    declencheur: 'PREMIERE_FILIALE_ETRANGERE',
    texte: `Dès qu'un groupe traverse une frontière, les prix de transfert deviennent LE sujet : chaque flux intragroupe doit être facturé au prix de pleine concurrence, comme entre indépendants, documentation à l'appui. Un redressement dans un pays sans ajustement dans l'autre, et le même euro est imposé deux fois.`,
    source: `impots.gouv.fr — prix de transfert (principe de pleine concurrence OCDE)`,
  },
]
