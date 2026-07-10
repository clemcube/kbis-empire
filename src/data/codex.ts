// CODEX « PERMIS D'ENTREPRENDRE » — fiches pédagogiques VRAIES hors du jeu (docs/PEDAGOGIE.md).
// Fichier de DONNÉES : aucun montant en euros ni taux en pourcentage n'est écrit en dur dans les
// textes — chaque chiffre légal passe par une référence `{ref:chemin.du.champ}` résolue contre
// les fichiers de vérité légale (R1). Les ids sont STABLES (réservés par docs/GUICHET-REEL.md §6)
// et ne doivent jamais être renommés. Millésime : 2026. Sources : URSSAF / service-public /
// impots.gouv / BOFiP / Légifrance (URLs vérifiées le 2026-07-10).

import { LEGAL_FR_2026 } from './legalFR2026'
import { GROWTH_2026 } from './growth2026'
import { INTL_2026 } from './countries2026'

// ————————————————————————————————— Types —————————————————————————————————

export type CodexId =
  | 'codex/urssaf-micro'
  | 'codex/ca3'
  | 'codex/ca12'
  | 'codex/is-acomptes-solde'
  | 'codex/cfe'
  | 'codex/dsn'
  | 'codex/arnaques-createurs'
  | 'codex/franchise-tva'
  | 'codex/plafonds-micro'
  | 'codex/acre-are-arce'
  | 'codex/choix-statut'
  | 'codex/bfr-delais-paiement'
  | 'codex/penalites-retard-clients'
  | 'codex/embauche-cout-employeur'
  | 'codex/seuils-sociaux'
  | 'codex/participation'
  | 'codex/tva-intracom-oss'
  | 'codex/dividendes-vs-remuneration'
  | 'codex/holding-150-0-b-ter'
  | 'codex/integration-fiscale'
  | 'codex/lbo-covenants'
  | 'codex/procedures-collectives'
  | 'codex/cessation-paiements'
  | 'codex/controle-urssaf-fiscal'

export interface SourceCodex {
  label: string
  url: string
}

export interface QuizCodex {
  question: string
  choix: string[]
  bonneReponseIndex: number
  explication: string
}

export interface FicheCodex {
  id: CodexId
  titre: string
  /** Deux phrases, affichées dans la liste du codex. */
  resume: string
  /** Markdown court : Qui est concerné / Quoi / Quand / Combien / Si tu oublies / Le piège classique. */
  corps: string
  sources: SourceCodex[]
  millesime: '2026'
  tags: string[]
  quiz?: QuizCodex
  /** R8 — point non couvert par le rapport fiscal ni les fichiers de vérité : à re-vérifier. */
  verifier?: true
}

// ————————————————————————————————— Résolution des références —————————————————————————————————

/** Racines autorisées pour les `{ref:...}` — les fichiers de vérité légale, rien d'autre (R1). */
const RACINES_REFS: Record<string, unknown> = { LEGAL_FR_2026, GROWTH_2026, INTL_2026 }

/** Extrait tous les chemins `{ref:...}` d'un texte, dans l'ordre d'apparition. */
export function extraireRefsCodex(texte: string): string[] {
  return [...texte.matchAll(/\{ref:([^}]+)\}/g)].map((m) => m[1]!)
}

/** Résout un chemin `RACINE.a.b.c` contre les fichiers de vérité légale. Lève si introuvable ou non scalaire. */
export function resoudreRefCodex(chemin: string): string | number | boolean {
  const segments = chemin.split('.')
  const racine = RACINES_REFS[segments[0]!]
  if (racine === undefined) throw new Error(`ref codex : racine inconnue « ${chemin} »`)
  let courant: unknown = racine
  for (const segment of segments.slice(1)) {
    if (courant === null || typeof courant !== 'object') {
      throw new Error(`ref codex : chemin invalide « ${chemin} » (bloqué à « ${segment} »)`)
    }
    courant = (courant as Record<string, unknown>)[segment]
  }
  if (typeof courant !== 'string' && typeof courant !== 'number' && typeof courant !== 'boolean') {
    throw new Error(`ref codex : « ${chemin} » ne résout pas vers un scalaire`)
  }
  return courant
}

/**
 * Formate une référence pour l'affichage (l'unité — €, %, jours… — est portée par le texte de
 * la fiche) : une fraction strictement entre 0 et 1 est convertie en points de pourcentage,
 * tout autre nombre est rendu tel quel au format français.
 */
export function formaterRefCodex(chemin: string): string {
  const valeur = resoudreRefCodex(chemin)
  if (typeof valeur === 'boolean') return valeur ? 'oui' : 'non'
  if (typeof valeur === 'string') return valeur
  const nombre = valeur > 0 && valeur < 1 ? valeur * 100 : valeur
  return nombre.toLocaleString('fr-FR', { maximumFractionDigits: 2 })
}

/** Remplace chaque `{ref:...}` d'un texte par sa valeur formatée — pour le rendu UI. */
export function rendreTexteCodex(texte: string): string {
  return texte.replace(/\{ref:([^}]+)\}/g, (_, chemin: string) => formaterRefCodex(chemin))
}

// ————————————————————————————————— Sources (URLs vérifiées) —————————————————————————————————

const SP = (fiche: string) => `https://entreprendre.service-public.gouv.fr/vosdroits/${fiche}`
const URL_AUTOENTREPRENEUR = 'https://www.autoentrepreneur.urssaf.fr/'
const URL_URSSAF = 'https://www.urssaf.fr/'
const URL_URSSAF_EMPLOYEUR = 'https://www.urssaf.fr/accueil/employeur.html'
const URL_URSSAF_EMBAUCHE = 'https://www.urssaf.fr/accueil/employeur/embaucher-gerer-salaries.html'
const URL_URSSAF_TAUX = 'https://www.urssaf.fr/accueil/outils-documentation/taux-baremes.html'
const URL_IMPOTS_PRO = 'https://www.impots.gouv.fr/professionnel'
const URL_BOFIP = 'https://bofip.impots.gouv.fr/'
const URL_LEGIFRANCE_CSS_R613 =
  'https://www.legifrance.gouv.fr/codes/section_lc/LEGITEXT000006073189/LEGISCTA000006173706/'
const URL_LEGIFRANCE_CGI = 'https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000006069577/'
const URL_LEGIFRANCE_CODE_COMMERCE = 'https://www.legifrance.gouv.fr/codes/texte_lc/LEGITEXT000005634379/'
const URL_DGCCRF = 'https://www.economie.gouv.fr/dgccrf'

// ————————————————————————————————— Les fiches —————————————————————————————————

export const CODEX: Record<CodexId, FicheCodex> = {
  'codex/urssaf-micro': {
    id: 'codex/urssaf-micro',
    titre: `Déclarer son CA à l'URSSAF (micro-entreprise)`,
    resume: `La déclaration de chiffre d'affaires est LE rendez-vous vital du micro-entrepreneur, même à zéro. Déclarer n'est pas payer : le formulaire d'abord, le prélèvement ensuite.`,
    corps: `### Qui est concerné
Tout micro-entrepreneur, dès le début d'activité, même sans le moindre client.

### Quoi
Tu déclares ton chiffre d'affaires ENCAISSÉ (pas facturé) sur autoentrepreneur.urssaf.fr. Retiens la leçon numéro un : déclarer n'est pas payer. La déclaration, c'est le formulaire ; le prélèvement des cotisations vient ensuite. Un mois sans encaissement se déclare quand même, à zéro.

### Quand
En mensuel (le rythme par défaut) : au plus tard le dernier jour du mois suivant. En trimestriel : les 31 janvier, 30 avril, 31 juillet et 31 octobre. Ta toute première déclaration attend au moins 90 jours après le début d'activité et cumule les périodes écoulées.

### Combien
Les cotisations sont un pourcentage du CA encaissé : {ref:LEGAL_FR_2026.micro.cotisations.VENTES} % pour les ventes, {ref:LEGAL_FR_2026.micro.cotisations.SERVICES_BIC} % pour les services BIC, {ref:LEGAL_FR_2026.micro.cotisations.BNC_SSI} % pour les BNC. Zéro CA = zéro cotisation, mais la déclaration reste due.

### Si tu oublies
Pénalité de {ref:LEGAL_FR_2026.micro.penaliteDeclarationManquantePctPMSS} % du plafond mensuel de la Sécurité sociale ({ref:LEGAL_FR_2026.salaries.pass.mensuel} € en 2026) PAR déclaration manquante. Si tu persistes : taxation d'office sur une base maximale calée sur les seuils majorés de franchise de TVA — comme si tu avais gagné le maximum. Et 24 mois de CA nul consécutifs déclenchent la radiation d'office du régime.

### Le piège classique
« Je n'ai rien gagné ce mois-ci, donc rien à faire. » Faux : la déclaration à zéro est obligatoire, et son oubli coûte le même prix qu'un autre.`,
    sources: [
      { label: `URSSAF — portail officiel de déclaration des auto-entrepreneurs`, url: URL_AUTOENTREPRENEUR },
      { label: `Code de la sécurité sociale, art. R613-7 à R613-10 (Légifrance)`, url: URL_LEGIFRANCE_CSS_R613 },
      { label: `Service-Public Entreprendre — Comment devenir micro-entrepreneur ?`, url: SP('F23961') },
    ],
    millesime: '2026',
    tags: ['acte-1', 'micro', 'urssaf', 'guichet-reel'],
    quiz: {
      question: `Ce mois-ci, tu n'as rien encaissé. Que fais-tu sur autoentrepreneur.urssaf.fr ?`,
      choix: [
        `Rien : pas de revenus, pas de déclaration`,
        `Je déclare zéro avant la date limite`,
        `J'attends d'avoir du CA pour tout déclarer d'un coup`,
        `Je déclare le montant facturé mais pas encore payé`,
      ],
      bonneReponseIndex: 1,
      explication: `La déclaration de CA nul est obligatoire à chaque échéance : l'oubli coûte une pénalité par déclaration manquante. Et le CA se déclare toujours ENCAISSÉ, jamais facturé.`,
    },
  },

  'codex/ca3': {
    id: 'codex/ca3',
    titre: `CA3 : la TVA au réel normal`,
    resume: `La CA3 est la déclaration mensuelle de TVA des entreprises au réel normal. La TVA collectée n'est pas ta marge : tu la reverses, et tu déclares même sans trésorerie.`,
    corps: `### Qui est concerné
Toute entreprise au régime réel normal de TVA : sortie de franchise, option volontaire, ou chiffre d'affaires au-delà des plafonds du réel simplifié.

### Quoi
La CA3 est le formulaire mensuel de TVA : TVA collectée sur tes ventes, moins TVA déductible sur tes achats, égale TVA nette à reverser. Elle se télédéclare depuis ton espace professionnel sur impots.gouv.fr. Déclarer n'est pas payer : même sans trésorerie, transmets la déclaration — tu pourras négocier un délai de paiement, jamais un délai de déclaration.

### Quand
Entre le {ref:LEGAL_FR_2026.tva.reelNormal.jourEcheanceMin} et le {ref:LEGAL_FR_2026.tva.reelNormal.jourEcheanceMax} du mois suivant, selon ta situation géographique et ta forme juridique. Si ta TVA annuelle reste sous {ref:LEGAL_FR_2026.tva.reelNormal.seuilPeriodiciteTrimestrielle} €, tu peux passer en trimestriel.

### Combien
Les taux : {ref:LEGAL_FR_2026.tva.taux.NORMAL} % normal, {ref:LEGAL_FR_2026.tva.taux.INTERMEDIAIRE} % intermédiaire, {ref:LEGAL_FR_2026.tva.taux.REDUIT} % réduit. Cet argent n'a jamais été le tien : tu le collectes pour l'État.

### Si tu oublies
Majoration de {ref:LEGAL_FR_2026.controles.majorationRetardDeclaratif} % du montant dû, plus intérêt de retard de {ref:LEGAL_FR_2026.controles.interetRetardMensuel} % par mois. Après une mise en demeure restée sans réponse, la note s'alourdit nettement et l'administration peut te taxer d'office.

### Le piège classique
Dépenser la TVA encaissée comme si c'était de la marge. Le mois de la CA3, le compte est vide. Vire la TVA collectée sur un compte à part dès l'encaissement.`,
    sources: [
      { label: `Service-Public Entreprendre — Déclarer et payer la TVA`, url: SP('F23566') },
      { label: `impots.gouv.fr — espace professionnel`, url: URL_IMPOTS_PRO },
    ],
    millesime: '2026',
    tags: ['acte-2', 'tva', 'guichet-reel'],
    quiz: {
      question: `La TVA que tu factures à tes clients, c'est…`,
      choix: [
        `Un revenu imposable en fin d'année`,
        `Une taxe à ta charge`,
        `De l'argent collecté pour l'État, à reverser via la CA3`,
        `Une option commerciale`,
      ],
      bonneReponseIndex: 2,
      explication: `Tu n'es que le collecteur : la TVA facturée transite par ton compte mais appartient à l'État. La provisionner à part évite le trou de trésorerie du mois de la déclaration.`,
    },
  },

  'codex/ca12': {
    id: 'codex/ca12',
    titre: `CA12 : la TVA au réel simplifié`,
    resume: `Au réel simplifié, deux acomptes dans l'année puis une déclaration annuelle CA12 qui régularise tout. Attention : ce régime disparaît au 1er janvier 2027.`,
    corps: `### Qui est concerné
Les entreprises au réel simplifié de TVA : CA sous {ref:LEGAL_FR_2026.tva.reelSimplifie.plafondCA.VENTES} € (ventes) ou {ref:LEGAL_FR_2026.tva.reelSimplifie.plafondCA.SERVICES} € (services), et TVA annuelle sous {ref:LEGAL_FR_2026.tva.reelSimplifie.plafondTVAN1} €.

### Quoi
Au lieu d'une déclaration mensuelle, tu verses deux acomptes calés sur la TVA de l'an dernier, puis la déclaration annuelle CA12 fait les comptes exacts et régularise le solde, dans un sens ou dans l'autre.

### Quand
Acomptes en juillet ({ref:LEGAL_FR_2026.tva.reelSimplifie.acomptes.0.part} % de la TVA de l'an passé) et en décembre ({ref:LEGAL_FR_2026.tva.reelSimplifie.acomptes.1.part} %). CA12 au deuxième jour ouvré après le 1er mai pour une clôture au 31 décembre ; sinon dans les trois mois de la clôture. Note pour la suite : ce régime est supprimé au 1er janvier 2027 — tout le monde basculera au réel normal.

### Combien
Solde = TVA réellement due sur l'année, moins les acomptes versés. Trop-perçu ? L'État te rembourse l'excédent.

### Si tu oublies
Mêmes sanctions que la CA3 : majoration de {ref:LEGAL_FR_2026.controles.majorationRetardDeclaratif} %, intérêts de retard mensuels, taxation d'office en cas de silence prolongé.

### Le piège classique
Une bonne année après une année moyenne : les acomptes, calés sur le passé, sont trop faibles — et le solde de mai tombe comme un couperet. Provisionne la vraie TVA chaque mois, pas les acomptes.`,
    sources: [
      { label: `Service-Public Entreprendre — Déclarer et payer la TVA`, url: SP('F23566') },
      { label: `impots.gouv.fr — espace professionnel`, url: URL_IMPOTS_PRO },
    ],
    millesime: '2026',
    tags: ['acte-2', 'tva', 'guichet-reel'],
  },

  'codex/is-acomptes-solde': {
    id: 'codex/is-acomptes-solde',
    titre: `IS : acomptes, liasse 2065 et solde`,
    resume: `L'impôt sur les sociétés se paie par acomptes trimestriels puis se régularise après la clôture. Le premier exercice bénéficiaire prépare un effet ciseaux que peu de créateurs voient venir.`,
    corps: `### Qui est concerné
Les sociétés soumises à l'impôt sur les sociétés : SASU et SAS d'office, EURL et SARL sur option, notamment.

### Quoi
Trois rendez-vous : les acomptes trimestriels (relevé 2571) calculés sur l'IS de l'exercice précédent, la déclaration de résultats (liasse 2065) après la clôture, et le solde (relevé 2572) qui régularise. Déclarer n'est pas payer : la 2065 se dépose même si tu ne peux pas régler le solde.

### Quand
Acomptes les 15 mars, 15 juin, 15 septembre et 15 décembre — dispense si l'IS de l'an dernier reste sous {ref:LEGAL_FR_2026.is.acomptes.dispenseSeuilISN1} €. Solde le {ref:LEGAL_FR_2026.is.solde.jour} du {ref:LEGAL_FR_2026.is.solde.moisApresCloture}e mois suivant la clôture — mi-avril pour une clôture au 31 décembre. La liasse 2065 se dépose début mai (deuxième jour ouvré après le 1er mai, plus une tolérance de quinze jours en télédéclaration).

### Combien
Taux réduit de {ref:LEGAL_FR_2026.is.tauxReduit} % jusqu'à {ref:LEGAL_FR_2026.is.plafondTauxReduit} € de bénéfice pour les PME éligibles, {ref:LEGAL_FR_2026.is.tauxNormal} % au-delà.

### Si tu oublies
Dépôt tardif : majoration de {ref:LEGAL_FR_2026.controles.majorationRetardDeclaratif} % plus intérêt de retard de {ref:LEGAL_FR_2026.controles.interetRetardMensuel} % par mois. L'administration finit par évaluer ton résultat d'office — rarement à ton avantage.

### Le piège classique
Le premier exercice bénéficiaire ne paie aucun acompte (pas d'IS de référence). L'année suivante, tu paies le solde de l'an un ET les acomptes de l'an deux : double charge la même année. Les trésoreries non prévenues s'écroulent en avril.`,
    sources: [
      { label: `Service-Public Entreprendre — Impôt sur les sociétés : taux, déclaration, paiement`, url: SP('F23575') },
      { label: `impots.gouv.fr — espace professionnel`, url: URL_IMPOTS_PRO },
    ],
    millesime: '2026',
    tags: ['acte-2', 'is', 'guichet-reel'],
    quiz: {
      question: `Premier exercice bénéficiaire clôturé. À quoi ressemble l'année suivante côté IS ?`,
      choix: [
        `Solde de l'exercice écoulé PLUS acomptes du nouvel exercice : double charge`,
        `Rien avant la clôture suivante`,
        `Un seul prélèvement automatique en décembre`,
        `Les acomptes remplacent le solde`,
      ],
      bonneReponseIndex: 0,
      explication: `Sans IS de référence, l'année une ne verse aucun acompte. L'année deux cumule donc le solde de l'an un et les acomptes de l'an deux : provisionne l'IS dès le premier bénéfice.`,
    },
  },

  'codex/cfe': {
    id: 'codex/cfe',
    titre: `CFE : l'impôt local qu'on ne déclare pas`,
    resume: `La cotisation foncière des entreprises est un avis à payer, pas une déclaration à remplir. Il n'arrive jamais par la poste : il attend dans ton espace en ligne.`,
    corps: `### Qui est concerné
Quasiment toute entreprise, micro comprise, même sans local commercial : une base minimum s'applique alors, fixée par ta commune.

### Quoi
La cotisation foncière des entreprises est un impôt local assis sur la valeur locative de tes locaux professionnels. Particularité : ce n'est PAS une déclaration — l'administration établit un avis, tu le paies. Une seule formalité déclarative existe : la déclaration initiale 1447-C, l'année de la création.

### Quand
Paiement au 15 décembre. La 1447-C se dépose avant le 31 décembre de l'année de création. L'avis n'arrive jamais par la poste : il t'attend dans ton espace professionnel sur impots.gouv.fr.

### Combien
Montant variable selon la commune et la valeur locative. L'année de création est exonérée ; la première année d'imposition bénéficie d'une réduction de base de {ref:LEGAL_FR_2026.cfe.reductionPremiereAnneeImposition} % ; et les CA annuels jusqu'à {ref:LEGAL_FR_2026.cfe.exonerationSeuilCA} € en sont exonérés.

### Si tu oublies
Le paiement en retard subit la majoration de {ref:LEGAL_FR_2026.controles.majorations.retard} %. La 1447-C oubliée fausse ta base d'imposition et se rattrape par voie de rectification.

### Le piège classique
Attendre un courrier papier qui ne viendra jamais. Des milliers de créateurs découvrent leur CFE avec la majoration, faute d'avoir ouvert leur espace professionnel en ligne. Crée-le dès l'immatriculation, et active les alertes par courriel.`,
    sources: [
      { label: `Service-Public Entreprendre — Cotisation foncière des entreprises (CFE)`, url: SP('F23547') },
      { label: `impots.gouv.fr — espace professionnel`, url: URL_IMPOTS_PRO },
    ],
    millesime: '2026',
    tags: ['acte-1', 'impots-locaux', 'guichet-reel'],
    quiz: {
      question: `Comment la CFE arrive-t-elle jusqu'à toi ?`,
      choix: [
        `Par courrier recommandé avec accusé de réception`,
        `Par un avis déposé dans ton espace professionnel en ligne`,
        `Par prélèvement automatique sans avis`,
        `Par l'URSSAF, avec tes cotisations`,
      ],
      bonneReponseIndex: 1,
      explication: `L'avis de CFE est dématérialisé : aucune relance papier. Sans espace professionnel activé sur impots.gouv.fr, tu découvres l'impôt avec la majoration de retard.`,
    },
  },

  'codex/dsn': {
    id: 'codex/dsn',
    titre: `DSN : la déclaration sociale nominative`,
    resume: `Dès le premier salarié, un fichier mensuel issu de la paie déclare tout à tous les organismes. Le logiciel le produit, mais la responsabilité du dépôt reste la tienne.`,
    corps: `### Qui est concerné
Tout employeur, dès le premier salarié, sans exception.

### Quoi
La déclaration sociale nominative est un fichier mensuel produit par ton logiciel de paie : il déclare en une seule fois les salaires et les cotisations à l'URSSAF, la retraite, la prévoyance et les impôts. C'est LE document social de l'entreprise — les droits de tes salariés (retraite, maladie, chômage) se construisent dessus.

### Quand
Le 5 du mois suivant la paie pour les grandes entreprises à paie non décalée, le 15 pour toutes les autres. Chaque mois, sans trou : une DSN manquée bloque la chaîne.

### Combien
La DSN véhicule les cotisations calculées par la paie. En cas de défaut, la pénalité se calcule PAR salarié et PAR mois de retard, en pourcentage du plafond mensuel de la Sécurité sociale ({ref:LEGAL_FR_2026.salaries.pass.mensuel} € en 2026).

### Si tu oublies
Pénalités multipliées par l'effectif, organismes sociaux aveugles, droits des salariés suspendus. Minorer sciemment les rémunérations déclarées relève du travail dissimulé : sanctions pénales et interdiction de gérer possibles.

### Le piège classique
« Le logiciel s'en occupe. » Le logiciel produit le fichier ; le dépôt à l'heure et l'exactitude des données restent TA responsabilité juridique. Un paramétrage de paie faux se paie en rappels de cotisations des années plus tard.`,
    sources: [
      { label: `Service-Public Entreprendre — Déclaration sociale nominative (DSN)`, url: SP('F34059') },
      { label: `URSSAF — espace employeur`, url: URL_URSSAF_EMPLOYEUR },
    ],
    millesime: '2026',
    tags: ['acte-2', 'social', 'guichet-reel'],
    quiz: {
      question: `La DSN de la paie de mars part au plus tard…`,
      choix: [`Le 31 mars`, `Le 1er avril`, `Le 20 avril`, `Le 5 ou le 15 avril, selon ton profil d'employeur`],
      bonneReponseIndex: 3,
      explication: `La DSN se dépose le mois SUIVANT la paie : le 5 pour les grandes entreprises à paie non décalée, le 15 pour les autres. Chaque mois, même rituel, sans exception.`,
    },
  },

  'codex/arnaques-createurs': {
    id: 'codex/arnaques-createurs',
    titre: `Arnaques aux créateurs : les reconnaître`,
    resume: `Ton SIREN est public et les escrocs lisent les annonces légales avant tout le monde. Faux registres, annuaires bidon et faux mandats SEPA suivent le même manuel — apprends-le avant eux.`,
    corps: `### Qui est concerné
Tout créateur d'entreprise, dans les semaines qui suivent l'immatriculation : ton SIREN est public, les annonces légales aussi — les escrocs lisent les mêmes journaux que les banquiers.

### Quoi
Le trio classique : le faux registre (« Registre National des Sociétés » et autres imitations) qui facture une inscription à un annuaire sans valeur ; l'annuaire professionnel « obligatoire » qui n'a d'obligatoire que la police de caractères ; et le faux mandat SEPA aux couleurs de l'URSSAF ou de la DGFiP qui détourne tes prélèvements. Rappel : le seul registre officiel est le Registre national des entreprises, tenu par l'INPI, et l'immatriculation d'une micro-entreprise est gratuite.

### Quand
Surtout les trois premiers mois. Les relances « dernier avis avant radiation » adorent aussi les périodes de déclaration fiscale.

### Combien
Rien. Tu ne dois rien à un courrier non sollicité. Toute somme réclamée pour « maintenir ton immatriculation » est une offre commerciale déguisée ou une escroquerie.

### Si tu oublies
Si tu signes sans vérifier : dépense perdue, abonnement quasi impossible à résilier, parfois mandat bancaire détourné. Signale le courrier sur SignalConso (DGCCRF) et préviens ta banque pour tout mandat suspect.

### Le piège classique
Les indices qui ne trompent jamais : urgence artificielle (« sous 48 h »), IBAN étranger pour une administration française, mention microscopique « offre non contractuelle », logo presque officiel. L'administration ne réclame JAMAIS un paiement par courrier surprise : tout passe par tes espaces en ligne sécurisés.`,
    sources: [
      { label: `DGCCRF — protection économique des consommateurs et des entreprises`, url: URL_DGCCRF },
      { label: `URSSAF — alertes fraudes et faux sites`, url: URL_URSSAF },
    ],
    millesime: '2026',
    tags: ['acte-1', 'arnaques', 'cauchemar'],
    quiz: {
      question: `Un courrier « Registre des Sociétés » exige un virement sous 48 h pour éviter ta radiation. Que fais-tu ?`,
      choix: [
        `Je ne paie rien, je vérifie sur mes espaces officiels et je signale sur SignalConso`,
        `Je paie vite pour éviter la radiation`,
        `J'appelle le numéro indiqué sur le courrier`,
        `Je renvoie le courrier avec mes coordonnées bancaires à jour`,
      ],
      bonneReponseIndex: 0,
      explication: `Aucune administration ne radie une entreprise faute de paiement d'un « registre » : le seul registre officiel est le RNE, tenu par l'INPI. Urgence artificielle + demande d'argent = arnaque.`,
    },
  },

  'codex/franchise-tva': {
    id: 'codex/franchise-tva',
    titre: `Franchise en base de TVA`,
    resume: `Sous les seuils, tu factures sans TVA avec la mention légale obligatoire. Dépasser le seuil majoré rend la TVA applicable dès le jour du dépassement, pas l'année suivante.`,
    corps: `### Qui est concerné
Micro-entrepreneurs et petites entreprises dont le chiffre d'affaires reste sous les seuils de la franchise en base de TVA.

### Quoi
Tu factures sans TVA, avec la mention obligatoire « {ref:LEGAL_FR_2026.tva.mentionFranchise} ». Contrepartie : aucune TVA à récupérer sur tes achats. Le seuil unique européen envisagé a été abandonné fin 2025 : les seuils habituels restent en vigueur en 2026.

### Quand
Franchise maintenue tant que le CA de l'année précédente reste sous {ref:LEGAL_FR_2026.tva.franchise.VENTES.base} € (ventes) ou {ref:LEGAL_FR_2026.tva.franchise.SERVICES.base} € (services). Si tu dépasses le seuil majoré — {ref:LEGAL_FR_2026.tva.franchise.VENTES.majore} € ou {ref:LEGAL_FR_2026.tva.franchise.SERVICES.majore} € — en cours d'année, la TVA s'applique dès la date du dépassement, pas l'année suivante.

### Combien
Sans TVA, tes prix sont plus doux pour les particuliers. Face à des clients professionnels, l'avantage disparaît : eux récupèrent la TVA de toute façon, et toi tu perds celle de tes achats.

### Si tu oublies
La TVA non facturée après dépassement reste due : elle sortira de TA marge, rétroactivement, avec majoration et intérêts de retard.

### Le piège classique
Ne pas surveiller son CA en cours d'année. Le mois du dépassement, tes factures doivent porter la TVA : impossible de la réclamer après coup à des clients particuliers. Mets une alerte bien avant le seuil.`,
    sources: [
      { label: `Service-Public Entreprendre — Franchise en base de TVA`, url: SP('F21746') },
      { label: `Code général des impôts, art. 293 B (Légifrance)`, url: URL_LEGIFRANCE_CGI },
    ],
    millesime: '2026',
    tags: ['acte-1', 'tva', 'seuils'],
    quiz: {
      question: `Tu franchis le seuil majoré de la franchise le 12 du mois. La TVA s'applique…`,
      choix: [
        `Au 1er janvier suivant`,
        `Dès la date du dépassement`,
        `Au premier jour du mois suivant`,
        `Après notification des impôts`,
      ],
      bonneReponseIndex: 1,
      explication: `Le dépassement du seuil MAJORÉ fait perdre la franchise immédiatement : les opérations réalisées à compter de cette date portent la TVA. D'où l'importance de surveiller son CA en temps réel.`,
    },
  },

  'codex/plafonds-micro': {
    id: 'codex/plafonds-micro',
    titre: `Plafonds du régime micro`,
    resume: `Le régime micro a ses propres plafonds de CA, distincts des seuils de TVA. On peut facturer la TVA tout en restant micro-entrepreneur — deux échelles, deux conséquences.`,
    corps: `### Qui est concerné
Tout micro-entrepreneur qui se développe.

### Quoi
Le régime micro a ses propres plafonds de chiffre d'affaires : {ref:LEGAL_FR_2026.micro.plafondsCA.VENTES} € pour les ventes, {ref:LEGAL_FR_2026.micro.plafondsCA.SERVICES_BIC} € pour les services. Ils sont DISTINCTS des seuils de franchise de TVA, bien plus bas : entre les deux, tu factures la TVA tout en restant micro-entrepreneur. Deux échelles, deux conséquences.

### Quand
La sortie du régime intervient après {ref:LEGAL_FR_2026.micro.sortieRegimeApresAnneesDepassement} années civiles consécutives de dépassement : tu bascules à l'entreprise individuelle au réel au 1er janvier suivant. Une seule année au-dessus ne te fait pas sortir.

### Combien
Au réel : comptabilité complète, mais charges déduites pour leur montant exact au lieu d'un abattement forfaitaire. Si tes frais réels sont lourds, la bascule est souvent une bonne affaire.

### Si tu oublies
La bascule s'impose d'elle-même — mais la subir sans préparation, sans comptable et sans logiciel, transforme janvier en cauchemar administratif.

### Le piège classique
Confondre plafond micro et seuil de TVA. On peut devoir facturer la TVA en restant micro : des milliers d'indépendants l'apprennent chaque année par courrier de la DGFiP, TVA rétroactive à la clé.`,
    sources: [
      { label: `Service-Public Entreprendre — Micro-entrepreneur : dépassement des seuils de CA`, url: SP('F32353') },
      { label: `URSSAF — portail officiel des auto-entrepreneurs`, url: URL_AUTOENTREPRENEUR },
    ],
    millesime: '2026',
    tags: ['acte-1', 'micro', 'seuils'],
    quiz: {
      question: `Tu dépasses le plafond micro cette année, pour la première fois. Conséquence ?`,
      choix: [
        `Sortie immédiate du régime`,
        `Tu restes micro : la sortie exige deux années consécutives de dépassement`,
        `Une amende forfaitaire`,
        `La radiation de l'URSSAF`,
      ],
      bonneReponseIndex: 1,
      explication: `Une seule année de dépassement ne suffit pas : la sortie du régime micro se déclenche après deux années civiles consécutives au-dessus du plafond, avec bascule au réel au 1er janvier suivant.`,
    },
  },

  'codex/acre-are-arce': {
    id: 'codex/acre-are-arce',
    titre: `ACRE, ARE, ARCE : les aides du créateur`,
    resume: `Trois sigles, trois logiques : cotisations réduites, allocation maintenue ou capital versé. Le choix ARE ou ARCE est irréversible et mérite mieux que dix minutes de réflexion.`,
    corps: `### Qui est concerné
Les créateurs et repreneurs d'entreprise, en particulier les demandeurs d'emploi indemnisés.

### Quoi
Trois dispositifs à ne pas confondre. L'ACRE réduit tes cotisations sociales de début d'activité : en micro, taux réduits pendant {ref:LEGAL_FR_2026.micro.acreDureeTrimestres} trimestres (par exemple {ref:LEGAL_FR_2026.micro.cotisationsAcre.SERVICES_BIC} % au lieu de {ref:LEGAL_FR_2026.micro.cotisations.SERVICES_BIC} % pour les services) ; en société, exonération dégressive selon le revenu pendant {ref:LEGAL_FR_2026.tns.acreSocietes.dureeMois} mois. L'ARE, c'est le maintien de ton allocation chômage pendant la création. L'ARCE transforme une partie de tes droits en capital : {ref:LEGAL_FR_2026.aidesCreateur.arce.tauxDuReliquat} % du reliquat, versés en {ref:LEGAL_FR_2026.aidesCreateur.arce.nombreVersements} fois — et elle exige l'ACRE.

### Quand
ACRE : au démarrage (en micro, la demande se fait auprès de l'URSSAF dès le début d'activité). ARE ou ARCE : le choix se fait auprès de France Travail, et il est irréversible.

### Combien
En société à l'IS, zéro rémunération de dirigeant = maintien intégral de l'ARE. Le moindre salaire versé rogne l'allocation.

### Si tu oublies
L'ACRE non demandée dans les temps est perdue pour toujours — personne ne te la proposera spontanément.

### Le piège classique
Prendre l'ARCE pour le capital immédiat, puis voir le projet patiner : plus de filet mensuel, plus de droits. Si tes revenus des dix-huit premiers mois sont incertains, l'ARE maintenue est souvent le meilleur « investisseur » de ta création.`,
    sources: [
      { label: `Service-Public Entreprendre — Aide à la création ou reprise d'entreprise (ACRE)`, url: SP('F11677') },
      { label: `Service-Public Entreprendre — Aide à la reprise ou création d'entreprise (ARCE)`, url: SP('F15252') },
    ],
    millesime: '2026',
    tags: ['acte-1', 'aides', 'creation'],
    quiz: {
      question: `En SASU, tu ne te verses aucune rémunération. Ton ARE…`,
      choix: [
        `S'arrête à l'immatriculation`,
        `Est réduite de moitié`,
        `Est maintenue intégralement`,
        `Se transforme automatiquement en ARCE`,
      ],
      bonneReponseIndex: 2,
      explication: `Le président de SASU non rémunéré conserve l'intégralité de son allocation : c'est la stratégie classique de financement des débuts. Le premier bulletin de salaire vient la rogner.`,
    },
  },

  'codex/choix-statut': {
    id: 'codex/choix-statut',
    titre: `Micro, EURL ou SASU : choisir son statut`,
    resume: `Le statut décide de tes cotisations, de ta protection sociale et de ta fiscalité pour des années. Le simulateur du jeu compare les trois familles sur tes propres chiffres.`,
    corps: `### Qui est concerné
Tout créateur au moment de l'immatriculation — et tout dirigeant qui se demande s'il est encore dans le bon costume.

### Quoi
Trois grandes familles. La micro-entreprise : cotisations en pourcentage du CA (par exemple {ref:LEGAL_FR_2026.micro.cotisations.SERVICES_BIC} % pour les services), zéro comptabilité lourde, mais un abattement forfaitaire au lieu des charges réelles. L'EURL à l'IS : dirigeant TNS, cotisations plus légères qu'un salaire, protection sociale plus mince. La SASU : dirigeant assimilé salarié, protection maximale, charges maximales — mais zéro rémunération = zéro cotisation, la stratégie reine pour conserver l'ARE.

### Quand
À la création, puis à chaque changement d'échelle. Le passage de micro vers société est banal ; l'inverse est rare. La loi de finances 2026 a rendu fiscalement neutre le passage de l'entreprise individuelle en société.

### Combien
À l'IS, le bénéfice est taxé à {ref:LEGAL_FR_2026.is.tauxReduit} % puis {ref:LEGAL_FR_2026.is.tauxNormal} %, et les dividendes au PFU de {ref:LEGAL_FR_2026.dividendes.pfu.total} %. Le simulateur du jeu compare les trois statuts sur TES chiffres : sers-t'en avant de signer.

### Si tu oublies
Un statut inadapté ne bloque rien — il coûte, tous les mois, en cotisations ou en impôt mal optimisés.

### Le piège classique
Choisir la micro « parce que c'est simple » avec de gros achats de matériel ou de marchandises : l'abattement forfaitaire ne déduit rien du réel, et tu paies des cotisations sur un CA qui n'est pas de la marge.`,
    sources: [
      { label: `Service-Public Entreprendre — Comment devenir micro-entrepreneur ?`, url: SP('F23961') },
      { label: `Service-Public Entreprendre — Cotisations sociales du dirigeant d'EURL`, url: SP('F36239') },
      { label: `Service-Public Entreprendre — Cotisations sociales du dirigeant de SASU`, url: SP('F36240') },
    ],
    millesime: '2026',
    tags: ['acte-1', 'statut', 'creation'],
  },

  'codex/bfr-delais-paiement': {
    id: 'codex/bfr-delais-paiement',
    titre: `BFR et délais de paiement B2B`,
    resume: `Le besoin en fonds de roulement est l'argent qui dort entre tes décaissements et les paiements clients. Une entreprise rentable peut mourir de trésorerie — c'est même le cas le plus fréquent.`,
    corps: `### Qui est concerné
Toute entreprise qui vend à d'autres professionnels — et toutes celles qui achètent avant d'encaisser.

### Quoi
Le besoin en fonds de roulement, c'est l'argent immobilisé entre le moment où tu paies (fournisseurs, salaires, cotisations) et celui où tes clients te paient. Une entreprise RENTABLE peut mourir de trésorerie : le carnet de commandes ne paie pas les salaires du mois.

### Quand
Sans clause particulière, un client professionnel doit payer sous {ref:LEGAL_FR_2026.encaissements.delaiB2BDefautJours} jours. Les plafonds légaux : {ref:LEGAL_FR_2026.encaissements.delaiMaxFactureJours} jours date de facture, ou {ref:LEGAL_FR_2026.encaissements.delaiMaxFinDeMoisJours} jours fin de mois. Toute clause au-delà est illégale.

### Combien
Chaque jour de délai client, multiplié par ton CA quotidien, dort dehors. Croissance rapide = BFR qui explose : plus tu vends, plus tu avances d'argent.

### Si tu oublies
Découvert, agios, puis impayés fournisseurs et URSSAF : la spirale des pénalités commence presque toujours par un BFR ignoré.

### Le piège classique
Signer le gros client qui « paie à soixante jours fin de mois » sans calculer l'avance de trésorerie : tu finances gratuitement une entreprise plus riche que la tienne. Négocie un acompte — c'est standard, pas insultant.`,
    sources: [
      { label: `Service-Public Entreprendre — Délais de paiement entre professionnels et pénalités de retard`, url: SP('F23211') },
    ],
    millesime: '2026',
    tags: ['acte-1', 'tresorerie', 'bfr'],
  },

  'codex/penalites-retard-clients': {
    id: 'codex/penalites-retard-clients',
    titre: `Pénalités de retard : fais-toi payer`,
    resume: `Un client professionnel en retard doit des pénalités et une indemnité forfaitaire par facture, de plein droit et sans relance. La plupart des petits fournisseurs n'osent jamais les réclamer.`,
    corps: `### Qui est concerné
Tout fournisseur dont un client professionnel dépasse l'échéance de paiement.

### Quoi
Le retard déclenche DE PLEIN DROIT, sans relance préalable : des pénalités de retard au taux prévu dans tes conditions générales de vente (avec un plancher légal), et une indemnité forfaitaire de frais de recouvrement de {ref:LEGAL_FR_2026.encaissements.indemniteForfaitaireParFacture} € PAR facture en retard. Le taux usuel : taux directeur de la BCE majoré de {ref:LEGAL_FR_2026.encaissements.majorationPenalites} points.

### Quand
Dès le lendemain de la date d'échéance portée sur la facture. Tes factures et CGV doivent OBLIGATOIREMENT mentionner ces pénalités et cette indemnité.

### Combien
Sur un client qui doit dix factures, l'indemnité forfaitaire seule devient significative — et elle est due même pour un seul jour de retard.

### Si tu oublies
Ne pas réclamer les pénalités est ton droit ; ne pas les MENTIONNER sur tes factures est une infraction passible d'amende administrative.

### Le piège classique
La peur de froisser le client. Les grands groupes provisionnent ces pénalités et respectent les fournisseurs qui les facturent ; les petits qui n'osent rien demander sont aussi les derniers payés. Relance au lendemain de l'échéance, poliment, systématiquement.`,
    sources: [
      { label: `Service-Public Entreprendre — Délais de paiement entre professionnels et pénalités de retard`, url: SP('F23211') },
      { label: `Code de commerce, art. L441-10 et suivants (Légifrance)`, url: URL_LEGIFRANCE_CODE_COMMERCE },
    ],
    millesime: '2026',
    tags: ['acte-1', 'tresorerie', 'impayes'],
  },

  'codex/embauche-cout-employeur': {
    id: 'codex/embauche-cout-employeur',
    titre: `Embaucher : le vrai coût employeur`,
    resume: `Un salarié coûte son brut plus les cotisations patronales, la mutuelle, la médecine du travail et le reste. La DPAE se fait avant le premier jour, sinon c'est du travail dissimulé.`,
    corps: `### Qui est concerné
Tout dirigeant qui prépare son premier recrutement — le moment où l'entreprise change de nature.

### Quoi
Un salarié coûte plus que son brut : les cotisations patronales s'ajoutent PAR-DESSUS. Elles sont fortement allégées au voisinage du SMIC (réduction générale des cotisations) et remontent avec le salaire. S'ajoutent la mutuelle (part employeur entre {ref:LEGAL_FR_2026.obligations.mutuelleEmployeurMensuelle.0} et {ref:LEGAL_FR_2026.obligations.mutuelleEmployeurMensuelle.1} € par mois), la médecine du travail (de l'ordre de {ref:LEGAL_FR_2026.obligations.medecineTravailParSalarieAn} € par an et par salarié), l'équipement et la formation.

### Quand
AVANT le premier jour de travail : la déclaration préalable à l'embauche (DPAE) auprès de l'URSSAF. Ensuite, la DSN chaque mois.

### Combien
Repère 2026 : SMIC mensuel brut de {ref:LEGAL_FR_2026.salaries.smic.mensuelBrut} €. Au SMIC, le coût total dépasse à peine le brut grâce aux allégements ; sur un salaire de cadre, compte environ le brut plus un bon tiers. Le moteur du jeu calcule le coût exact — la vraie paie aussi.

### Si tu oublies
Une embauche sans DPAE, c'est du travail dissimulé : redressement, sanctions pénales, interdiction de gérer.

### Le piège classique
Embaucher sur le CA du meilleur mois. Un CDI est un engagement de plusieurs années ; un carnet de commandes est une humeur. Compare le coût ANNUEL chargé à ton CA récurrent, pas à ton dernier trimestre.`,
    sources: [
      { label: `URSSAF — embaucher et gérer ses salariés`, url: URL_URSSAF_EMBAUCHE },
      { label: `URSSAF — taux et barèmes`, url: URL_URSSAF_TAUX },
    ],
    millesime: '2026',
    tags: ['acte-2', 'social', 'embauche'],
  },

  'codex/seuils-sociaux': {
    id: 'codex/seuils-sociaux',
    titre: `Seuils sociaux : 11 et 50 salariés`,
    resume: `À onze salariés puis à cinquante, des obligations nouvelles s'empilent, du CSE à la participation. Un franchissement se prépare : il ne se subit pas.`,
    corps: `### Qui est concerné
Les employeurs dont l'effectif approche onze, puis cinquante salariés.

### Quoi
À onze salariés : mise en place du CSE (comité social et économique), et la contribution formation passe de {ref:GROWTH_2026.seuils.s11.contributionFormationAvant} % à {ref:GROWTH_2026.seuils.s11.contributionFormation} % de la masse salariale. À cinquante : CSE aux attributions élargies, règlement intérieur, BDESE, participation aux résultats obligatoire, index de l'égalité professionnelle (score minimum de {ref:GROWTH_2026.seuils.s50.indexEgalite.scoreMin} sur cent, pénalité jusqu'à {ref:GROWTH_2026.seuils.s50.indexEgalite.penaliteMaxPctMasseSalariale} % de la masse salariale), et négociations annuelles obligatoires en présence d'un délégué syndical.

### Quand
L'effectif s'apprécie en moyenne sur l'année civile, et la loi Pacte laisse un délai de consolidation avant que la plupart des obligations ne mordent : un pic ponctuel d'activité ne déclenche pas tout.

### Combien
Au-delà des taux, le vrai coût est organisationnel : élections professionnelles, heures de délégation, réunions obligatoires, tenue de la BDESE.

### Si tu oublies
Ne pas organiser les élections du CSE est un délit d'entrave. L'index égalité non publié ou trop bas expose à la pénalité sur la masse salariale.

### Le piège classique
Recruter le cinquantième salarié sans avoir préparé participation, règlement intérieur et élections. Les seuils se franchissent en connaissance de cause — parfois un mois plus tard, parfois avec un intérimaire de moins.`,
    sources: [
      { label: `Service-Public Entreprendre — Comment calculer les effectifs d'une entreprise ?`, url: SP('F24332') },
      { label: `URSSAF — espace employeur`, url: URL_URSSAF_EMPLOYEUR },
    ],
    millesime: '2026',
    tags: ['acte-3', 'social', 'seuils'],
  },

  'codex/participation': {
    id: 'codex/participation',
    titre: `La participation aux résultats`,
    resume: `Dès cinquante salariés, une part du bénéfice revient de droit aux équipes, selon une formule légale. La découvrir l'année du premier gros bénéfice, sans provision, fait très mal.`,
    corps: `### Qui est concerné
Les entreprises d'au moins cinquante salariés — obligatoire, pas optionnelle.

### Quoi
Une part du bénéfice revient de droit aux salariés : la réserve spéciale de participation. La formule légale : la moitié de (bénéfice net moins la rémunération de {ref:GROWTH_2026.participation.tauxRemunerationCapitauxPropres} % des capitaux propres), multipliée par le rapport salaires sur valeur ajoutée.

### Quand
Calculée à la clôture de l'exercice, répartie entre les salariés, versée ou placée sur un plan d'épargne salariale avant la fin du cinquième mois suivant la clôture — fin mai pour une clôture au 31 décembre.

### Combien
S'ajoute le forfait social : {ref:GROWTH_2026.participation.forfaitSocial.defaut} % au taux courant, mais {ref:GROWTH_2026.participation.forfaitSocial.moins50Salaries} % pour les entreprises sous cinquante salariés qui la mettent en place volontairement. Pour le salarié, les sommes placées sont exonérées d'impôt sur le revenu après la période de blocage (cinq ans en règle générale).

### Si tu oublies
La participation due mais non versée se rattrape avec intérêts, et les salariés — ou l'inspection du travail — peuvent la réclamer sur plusieurs années en arrière.

### Le piège classique
Franchir le seuil des cinquante et découvrir la participation l'année du premier gros bénéfice, sans avoir rien provisionné : le cash part chez les salariés au moment précis où tu voulais investir. Provisionne dès le franchissement du seuil.`,
    sources: [{ label: `Service-Public Entreprendre — Participation`, url: SP('F2141') }],
    millesime: '2026',
    tags: ['acte-3', 'social', 'participation'],
  },

  'codex/tva-intracom-oss': {
    id: 'codex/tva-intracom-oss',
    titre: `TVA intracommunautaire et guichet OSS`,
    resume: `Entre professionnels de l'UE, la TVA s'autoliquide ; vers les particuliers, elle devient celle du pays du client au-delà d'un seuil. Le guichet OSS évite de s'immatriculer partout.`,
    corps: `### Qui est concerné
Toute entreprise qui vend ou achète dans l'Union européenne, du freelance au e-commerçant.

### Quoi
Entre professionnels (B2B) : l'autoliquidation. Tu factures hors taxe en indiquant les deux numéros de TVA intracommunautaire ; ton client déclare lui-même la TVA de son pays. À l'achat, c'est toi qui autoliquides : opération neutre si tu as plein droit à déduction. Vers les particuliers (B2C) : au-delà de {ref:INTL_2026.tvaIntracom.oss.seuilVentesB2CUE} € de ventes annuelles dans l'UE, tu dois facturer la TVA du pays du CLIENT — le guichet unique OSS te permet de tout déclarer depuis la France, sans t'immatriculer dans chaque pays.

### Quand
Le numéro de TVA intracommunautaire se demande au service des impôts AVANT la première opération. L'état récapitulatif des ventes B2B intracommunautaires se dépose dès le premier euro.

### Combien
Les taux appliqués via l'OSS sont ceux de chaque pays de destination — pas le taux français.

### Si tu oublies
TVA étrangère due quand même, amendes par déclaration manquante, et blocage possible de tes ventes par les plateformes.

### Le piège classique
Le e-commerçant qui vend dans toute l'UE au taux français et découvre l'OSS pendant un contrôle : rappels de TVA dans plusieurs pays à la fois. Surveille le seuil dès les premières ventes transfrontalières.`,
    sources: [
      { label: `Service-Public Entreprendre — Numéro de TVA intracommunautaire`, url: SP('F23570') },
      { label: `impots.gouv.fr — espace professionnel`, url: URL_IMPOTS_PRO },
    ],
    millesime: '2026',
    tags: ['acte-3', 'tva', 'international'],
  },

  'codex/dividendes-vs-remuneration': {
    id: 'codex/dividendes-vs-remuneration',
    titre: `Dividendes ou rémunération ?`,
    resume: `La rémunération cotise et construit tes droits sociaux ; les dividendes subissent le PFU et ne construisent rien. L'arbitrage se recalcule chaque année, jamais une fois pour toutes.`,
    corps: `### Qui est concerné
Tout dirigeant associé d'une société à l'IS qui se demande comment se payer.

### Quoi
Deux robinets. La rémunération : soumise à cotisations sociales, elle ouvre des droits (retraite, maladie) et se déduit du résultat. Les dividendes : prélevés sur le bénéfice APRÈS impôt sur les sociétés, taxés au prélèvement forfaitaire unique de {ref:LEGAL_FR_2026.dividendes.pfu.total} % ({ref:LEGAL_FR_2026.dividendes.pfu.ir} % d'impôt sur le revenu et {ref:LEGAL_FR_2026.dividendes.pfu.prelevementsSociaux} % de prélèvements sociaux), sans aucun droit social. Option possible pour le barème progressif, avec abattement de {ref:LEGAL_FR_2026.dividendes.optionBareme.abattement} %.

### Quand
Les dividendes ne se versent qu'après l'assemblée générale d'approbation des comptes, sur un bénéfice distribuable constaté. La rémunération, elle, tombe chaque mois.

### Combien
Cas particulier du gérant majoritaire de SARL ou d'EURL : la fraction des dividendes dépassant {ref:LEGAL_FR_2026.dividendes.gerantMajoritaire.seuilFractionTNS} % du capital (plus primes et compte courant) est soumise aux cotisations TNS — l'avantage fond.

### Si tu oublies
Le tout-dividendes séduit sur le papier : zéro cotisation. Mais zéro cotisation = zéro trimestre de retraite validé, zéro indemnité journalière en cas de pépin.

### Le piège classique
S'octroyer un « salaire » de dividendes à trente ans et découvrir à soixante que la retraite ne s'est jamais construite. L'arbitrage se recalcule chaque année — le simulateur du jeu et un expert-comptable font ça très bien.`,
    sources: [{ label: `Service-Public Entreprendre — Fiscalité des dividendes perçus par les associés`, url: SP('F32963') }],
    millesime: '2026',
    tags: ['acte-2', 'dividendes', 'remuneration'],
    quiz: {
      question: `Gérant majoritaire d'EURL, tu te verses de gros dividendes. Que se passe-t-il ?`,
      choix: [
        `Ils sont taxés au PFU et c'est tout`,
        `Ils sont interdits au-delà du bénéfice de l'année`,
        `Ils remplacent ta rémunération de gérance`,
        `La fraction au-delà d'un dixième du capital supporte les cotisations TNS`,
      ],
      bonneReponseIndex: 3,
      explication: `Pour le gérant majoritaire TNS, les dividendes dépassant le seuil légal (capital, primes et compte courant compris) sont réintégrés dans l'assiette des cotisations sociales : l'optimisation a un plafond.`,
    },
  },

  'codex/holding-150-0-b-ter': {
    id: 'codex/holding-150-0-b-ter',
    titre: `Holding et report 150-0 B ter`,
    resume: `Apporter ses titres à une holding met la plus-value en report, pas en exonération. Vendre trop tôt sans réinvestir déclenche l'impôt, des années plus tard.`,
    corps: `### Qui est concerné
Le fondateur qui apporte les titres de sa société d'exploitation à une holding qu'il contrôle — le montage « apport-cession ».

### Quoi
En apportant tes titres à ta holding, la plus-value constatée n'est pas imposée immédiatement : elle est placée EN REPORT (article 150-0 B ter du CGI). Report n'est pas exonération : l'impôt attend, il ne disparaît pas.

### Quand
Si la holding revend les titres apportés dans les {ref:GROWTH_2026.holdings.apportCession150OBTer.delaiCessionSansDecheanceAnnees} ans de l'apport, elle doit réinvestir au moins {ref:GROWTH_2026.holdings.apportCession150OBTer.reinvestissementMinPct} % du produit de cession dans une activité économique, sous {ref:GROWTH_2026.holdings.apportCession150OBTer.delaiReinvestissementAnnees} ans. Au-delà du délai de conservation, la contrainte de réinvestissement tombe.

### Combien
En cas de déchéance du report, la plus-value d'origine devient imposable chez toi (prélèvement forfaitaire unique), avec intérêts le cas échéant.

### Si tu oublies
La condition de réinvestissement oubliée, c'est un redressement sur une plus-value parfois considérable, des années après la vente — quand l'argent est déjà réemployé ailleurs.

### Le piège classique
Croire que « la holding efface l'impôt ». Elle le suspend, sous conditions strictes et datées. Monte le calendrier de réinvestissement AVANT de signer la cession — pas après.`,
    sources: [
      { label: `Code général des impôts, art. 150-0 B ter (Légifrance)`, url: URL_LEGIFRANCE_CGI },
      { label: `BOFiP — plus-values en report d'imposition`, url: URL_BOFIP },
    ],
    millesime: '2026',
    tags: ['acte-4', 'holding', 'plus-values'],
  },

  'codex/integration-fiscale': {
    id: 'codex/integration-fiscale',
    titre: `Intégration fiscale et régime mère-fille`,
    resume: `Le régime mère-fille fait remonter les dividendes quasi exonérés ; l'intégration fiscale fusionne les résultats du groupe pour un impôt unique. Deux régimes, deux seuils de détention.`,
    corps: `### Qui est concerné
Les groupes de sociétés à l'IS : une mère et ses filiales suffisamment détenues.

### Quoi
Deux régimes complémentaires. Le régime mère-fille : dès {ref:GROWTH_2026.holdings.mereFille.detentionMin} % de détention pendant {ref:GROWTH_2026.holdings.mereFille.dureeDetentionMinAnnees} ans, les dividendes remontent quasi exonérés — seule une quote-part de frais de {ref:GROWTH_2026.holdings.mereFille.qpfc} % reste imposée. L'intégration fiscale : dès {ref:GROWTH_2026.holdings.integrationFiscale.detentionMin} % de détention, le groupe ne paie qu'UN impôt sur le résultat d'ensemble — les déficits des unes gomment les bénéfices des autres, et la quote-part sur dividendes intragroupes tombe à {ref:GROWTH_2026.holdings.integrationFiscale.qpfcDividendesIntragroupe} %.

### Quand
L'option pour l'intégration se prend pour {ref:GROWTH_2026.holdings.integrationFiscale.dureeOptionAnnees} exercices et se notifie au service des impôts avant l'ouverture de l'exercice concerné.

### Combien
La mère devient seule redevable de l'IS du groupe : prévois la trésorerie correspondante et des conventions d'intégration écrites entre les sociétés.

### Si tu oublies
Sans option, chaque société paie son IS dans son coin : les déficits d'une filiale n'allègent rien chez les autres avant des années.

### Le piège classique
Facturer des « management fees » de la holding aux filiales sans convention écrite ni prestations réelles : l'administration y voit un acte anormal de gestion, réintègre la charge et majore. Le service rendu doit exister, être écrit et facturé au prix de marché.`,
    sources: [
      { label: `BOFiP — série IS, groupes de sociétés (BOI-IS-GPE)`, url: URL_BOFIP },
      { label: `Code général des impôts, art. 145, 216 et 223 A (Légifrance)`, url: URL_LEGIFRANCE_CGI },
    ],
    millesime: '2026',
    tags: ['acte-4', 'holding', 'is'],
  },

  'codex/lbo-covenants': {
    id: 'codex/lbo-covenants',
    titre: `LBO et covenants bancaires`,
    resume: `Racheter une entreprise avec de la dette démultiplie la mise et les obligations. Le covenant dette sur EBITDA se teste à chaque clôture — le franchir peut coûter les clés.`,
    corps: `### Qui est concerné
Les repreneurs d'entreprise qui financent l'acquisition par la dette — le leveraged buy-out.

### Quoi
Une holding de reprise emprunte pour acheter la cible ; la dette se rembourse ensuite avec les dividendes que la cible fait remonter. L'effet de levier démultiplie ta mise… et tes obligations. Les banques encadrent tout par des COVENANTS : des ratios contractuels à respecter, testés régulièrement.

### Quand
Le covenant vedette — dette nette sur EBITDA — se teste à chaque clôture. Repères de marché 2026 (des usages, pas des règles légales) : un levier entre {ref:GROWTH_2026.lbo.levierEbitda.0} et {ref:GROWTH_2026.lbo.levierEbitda.1} fois l'EBITDA, une dette senior entre {ref:GROWTH_2026.lbo.tauxDetteSenior.0} et {ref:GROWTH_2026.lbo.tauxDetteSenior.1} %, un plafond de covenant autour de {ref:GROWTH_2026.lbo.covenantDetteNetteSurEbitdaMax}.

### Combien
Franchir le ratio, c'est le BRIS de covenant : la dette devient exigible en théorie. En pratique : négociation d'un waiver (une dispense, payante), refinancement, ou prise de contrôle par le prêteur.

### Si tu oublies
Un bris ignoré deux clôtures de suite, et le fonds prend les clés — au sens propre.

### Le piège classique
Dimensionner la dette sur la MEILLEURE année d'EBITDA de la cible. La mauvaise année arrive toujours ; le covenant, lui, ne prend pas de vacances. Structure sur un EBITDA normalisé, pas sur le millésime exceptionnel.`,
    sources: [
      { label: `Code général des impôts, art. 212 bis — limitation des charges financières (Légifrance)`, url: URL_LEGIFRANCE_CGI },
      { label: `Code de commerce — sociétés commerciales (Légifrance)`, url: URL_LEGIFRANCE_CODE_COMMERCE },
    ],
    millesime: '2026',
    tags: ['acte-4', 'lbo', 'financement'],
  },

  'codex/procedures-collectives': {
    id: 'codex/procedures-collectives',
    titre: `Procédures collectives : la boîte à outils`,
    resume: `Le dépôt de bilan n'est pas une honte : c'est un outil légal de protection, gradué de la conciliation à la liquidation. Plus tu agis tôt, plus il te reste d'options.`,
    corps: `### Qui est concerné
Toute entreprise en difficulté — et tout dirigeant qui croit encore que « déposer le bilan » est une honte.

### Quoi
Une boîte à outils GRADUÉE, pensée pour sauver ce qui peut l'être. En amont, tant que tu n'es pas en cessation des paiements : mandat ad hoc et conciliation (négociations confidentielles avec les créanciers), procédure de sauvegarde (gel des dettes sous la protection du tribunal). Après la cessation : redressement judiciaire — période d'observation de {ref:LEGAL_FR_2026.procedures.observationRJMois.0} à {ref:LEGAL_FR_2026.procedures.observationRJMois.1} mois, l'activité continue, les dettes antérieures sont gelées, et un plan de continuation peut étaler le passif jusqu'à {ref:LEGAL_FR_2026.procedures.planRJAnneesMax} ans. En dernier recours : la liquidation judiciaire.

### Quand
Dès la cessation des paiements constatée, tu as {ref:LEGAL_FR_2026.procedures.declarationCessationJoursMax} jours pour la déclarer au tribunal. Avant ce stade, TOUTES les portes sont encore ouvertes — c'est précisément pour ça qu'il faut y aller tôt.

### Combien
La sauvegarde et le redressement gèlent les poursuites et les dettes antérieures : de l'oxygène légal, pas une punition.

### Si tu oublies
Déclarer trop tard, c'est une faute de gestion : comblement de passif sur ton patrimoine personnel et interdiction de gérer possibles.

### Le piège classique
Attendre « que ça reparte » en brûlant la trésorerie. Chaque semaine d'attente ferme une option : la sauvegarde d'abord, le redressement ensuite, la liquidation à la fin. Le tribunal de commerce n'est pas ton ennemi — le déni, oui.`,
    sources: [
      { label: `Service-Public Entreprendre — Déclaration de cessation des paiements (dépôt de bilan)`, url: SP('F22352') },
      { label: `Service-Public Entreprendre — Procédure de sauvegarde d'une société`, url: SP('F22311') },
      { label: `Service-Public Entreprendre — Redressement judiciaire`, url: SP('F22314') },
    ],
    millesime: '2026',
    tags: ['acte-2', 'procedures-collectives', 'difficultes'],
    quiz: {
      question: `La procédure de sauvegarde s'ouvre…`,
      choix: [
        `Après la liquidation`,
        `Uniquement sur demande des créanciers`,
        `AVANT la cessation des paiements, à ta demande`,
        `Après deux exercices déficitaires`,
      ],
      bonneReponseIndex: 2,
      explication: `La sauvegarde est réservée aux entreprises PAS ENCORE en cessation des paiements : c'est l'outil du dirigeant qui anticipe. Une fois la cessation constatée, il reste le redressement ou la liquidation.`,
    },
  },

  'codex/cessation-paiements': {
    id: 'codex/cessation-paiements',
    titre: `Cessation des paiements : le test précis`,
    resume: `La cessation des paiements est un test de trésorerie précis : actif disponible contre passif exigible. Le rater de bonne foi arrive ; ne pas le déclarer à temps engage ton patrimoine personnel.`,
    corps: `### Qui est concerné
Tout dirigeant dont la trésorerie se tend — savoir faire ce test peut sauver ton patrimoine personnel.

### Quoi
La cessation des paiements a une définition PRÉCISE : l'actif disponible (trésorerie, lignes de crédit mobilisables) ne couvre plus le passif exigible (dettes échues que l'on peut te réclamer aujourd'hui). Ce n'est ni « je vais mal », ni « je suis en perte » : une entreprise déficitaire avec de la trésorerie n'y est pas ; une entreprise rentable au compte vide peut y être.

### Quand
Dès que le test est négatif, le compte à rebours démarre : {ref:LEGAL_FR_2026.procedures.declarationCessationJoursMax} jours pour déposer la déclaration au greffe du tribunal (le « dépôt de bilan »), sauf à obtenir l'ouverture d'une conciliation.

### Combien
La déclaration en elle-même ne coûte presque rien. La retarder coûte tout : le passif s'aggrave sous ta responsabilité.

### Si tu oublies
Au-delà du délai, la faute de gestion est constituée : le tribunal peut mettre une partie des dettes à TA charge personnelle et prononcer une interdiction de gérer.

### Le piège classique
Faire le mort et payer le fournisseur le plus bruyant en laissant filer l'URSSAF et les impôts : ce sont eux qui t'assigneront. Fais le test actif disponible contre passif exigible chaque mois de tension, par écrit, daté.`,
    sources: [
      { label: `Service-Public Entreprendre — Déclaration de cessation des paiements (dépôt de bilan)`, url: SP('F22352') },
      { label: `Code de commerce, art. L631-1 et suivants (Légifrance)`, url: URL_LEGIFRANCE_CODE_COMMERCE },
    ],
    millesime: '2026',
    tags: ['acte-2', 'procedures-collectives', 'difficultes'],
    quiz: {
      question: `La cessation des paiements, c'est précisément…`,
      choix: [
        `Deux mois de pertes consécutifs`,
        `Un découvert bancaire non autorisé`,
        `L'actif disponible qui ne couvre plus le passif exigible`,
        `Le refus d'un prêt par ta banque`,
      ],
      bonneReponseIndex: 2,
      explication: `C'est un test de trésorerie, pas de rentabilité : dettes échues exigibles d'un côté, liquidités et crédits mobilisables de l'autre. Négatif = le délai légal de déclaration au tribunal commence à courir.`,
    },
  },

  'codex/controle-urssaf-fiscal': {
    id: 'codex/controle-urssaf-fiscal',
    titre: `Contrôle URSSAF ou fiscal : le déroulé réel`,
    resume: `Un contrôle est une procédure encadrée, avec avis préalable, assistance possible et phase contradictoire. Le réflexe d'or : toujours déclarer, même quand on ne peut pas payer.`,
    corps: `### Qui est concerné
Toute entreprise, un jour ou l'autre. Un contrôle n'est pas une accusation : c'est une procédure encadrée, avec des droits des deux côtés.

### Quoi
Comment ça se passe vraiment : un avis préalable t'annonce le contrôle (sauf soupçon de travail dissimulé), l'inspecteur ou le vérificateur examine les pièces sur une période limitée (en règle générale les trois dernières années), tu peux te faire assister du conseil de ton choix, et RIEN n'est définitif avant la fin de la phase contradictoire : tu réponds aux constats avant tout redressement.

### Quand
L'avis arrive en recommandé ou dans ton espace en ligne, avec la période et les impôts ou cotisations visés. Prépare les classeurs et réponds dans les délais indiqués — chaque silence te coûte des options.

### Combien
Si redressement : intérêt de retard de {ref:LEGAL_FR_2026.controles.interetRetardMensuel} % par mois, plus une majoration selon la gravité — {ref:LEGAL_FR_2026.controles.majorations.retard} % pour un simple retard ou une erreur, {ref:LEGAL_FR_2026.controles.majorations.manquementDelibere} % pour un manquement délibéré, {ref:LEGAL_FR_2026.controles.majorations.manoeuvresFrauduleuses} % pour des manœuvres frauduleuses.

### Si tu oublies
Ignorer le contrôle ou refuser de répondre mène à la taxation d'office : l'administration évalue seule, au plus haut, et c'est à toi de prouver le contraire.

### Le piège classique
Paniquer et « égarer » des pièces : tu transformes une erreur majorée à {ref:LEGAL_FR_2026.controles.majorations.retard} % en manœuvres majorées à {ref:LEGAL_FR_2026.controles.majorations.manoeuvresFrauduleuses} %. Et retiens le réflexe d'or : TOUJOURS déclarer, même sans pouvoir payer. Déclarer sans payer se négocie en échéancier ; ne pas déclarer se paie en majorations.`,
    sources: [
      { label: `URSSAF — le contrôle URSSAF`, url: URL_URSSAF },
      { label: `impots.gouv.fr — droits et garanties du contribuable vérifié`, url: URL_IMPOTS_PRO },
    ],
    millesime: '2026',
    tags: ['acte-1', 'controles', 'urssaf'],
    quiz: {
      question: `Tu ne peux pas payer ta TVA ce mois-ci. Le bon réflexe ?`,
      choix: [
        `Ne pas déclarer, pour gagner un mois`,
        `Déclarer quand même, puis demander un échéancier au comptable public`,
        `Déclarer un montant réduit en attendant`,
        `Fermer le compte bancaire professionnel`,
      ],
      bonneReponseIndex: 1,
      explication: `Déclarer sans payer, c'est un impayé négociable en échéancier. Ne pas déclarer, c'est un manquement déclaratif : majorations, taxation d'office, et la confiance de l'administration en moins.`,
    },
  },
}

/** Liste ordonnée des ids du codex. */
export const CODEX_IDS = Object.keys(CODEX) as CodexId[]

/** Liste fermée de toutes les références `{ref:...}` utilisées par le codex (testée). */
export const REFS_CODEX: string[] = [
  ...new Set(
    CODEX_IDS.flatMap((id) => {
      const fiche = CODEX[id]
      const textes = [
        fiche.resume,
        fiche.corps,
        fiche.quiz?.question ?? '',
        ...(fiche.quiz?.choix ?? []),
        fiche.quiz?.explication ?? '',
      ]
      return textes.flatMap(extraireRefsCodex)
    }),
  ),
]
