// DIALOGUES DU FALLBACK « RULES » — banque de répliques des 11 personas (couche IA P7).
// Fichier de DONNÉES pur : aucune logique, aucun import, aucun chiffre.
// Règle R2 : les personas ne produisent JAMAIS un montant, un taux ou un seuil — les nombres
// n'apparaissent que via les placeholders de la liste fermée PLACEHOLDERS_DIALOGUE, injectés
// par le MOTEUR (valeur + unité formatées : « 12 400 € », « 3,2 % », « septembre 2027 »).
// Règle R3 : ≥ 30 répliques par persona, tous les contextes couverts — le jeu complet doit
// être excellent avec ce seul mode. Complétude verrouillée par tests/data/dialogues.test.ts.
// Les ids (personas, contextes, placeholders) sont STABLES : ne jamais les renommer.

// ————————————————————————————————— Ids et types —————————————————————————————————

/** Les 11 personas imposés par la spec P7 — ids stables. */
export const PERSONA_IDS = [
  'fournisseur',
  'client-grand-compte',
  'banquier',
  'expert-comptable',
  'vc',
  'delegue-syndical',
  'administrateur-board',
  'auditeur',
  'journaliste',
  'daf',
  'concurrent',
] as const

export type PersonaId = (typeof PERSONA_IDS)[number]

/** Contextes de jeu d'une réplique — le provider « rules » pioche (Rng seedé) dans le bon bac. */
export const CONTEXTES_DIALOGUE = [
  'ouverture',
  'negociation-fermete',
  'negociation-concession',
  'accord',
  'refus',
  'relance',
  'crise',
  'small-talk',
] as const

export type ContexteDialogue = (typeof CONTEXTES_DIALOGUE)[number]

/**
 * Liste FERMÉE des placeholders de substitution — seuls jetons autorisés dans les textes.
 * Le moteur injecte des valeurs DÉJÀ formatées (unité comprise) : jamais de calcul ici.
 * - montant     → somme en euros formatée (« 12 400 € »)
 * - entreprise  → raison sociale de l'entreprise du joueur
 * - taux        → pourcentage formaté (« 3,2 % »)
 * - mois        → mois calendaire formaté (« septembre 2027 »)
 */
export const PLACEHOLDERS_DIALOGUE = ['montant', 'entreprise', 'taux', 'mois'] as const

export type PlaceholderDialogue = (typeof PLACEHOLDERS_DIALOGUE)[number]

export interface RepliquesPersona {
  /** Nom d'affichage du persona dans l'UI. */
  nom: string
  /** Caractérisation en une ligne — sert de fiche de voix (prompts IA, codex). */
  voix: string
  /** Répliques par contexte — piochées par le provider « rules » avec le Rng seedé (R6). */
  repliques: Readonly<Record<ContexteDialogue, readonly string[]>>
}

// ————————————————————————————————— La banque —————————————————————————————————

export const DIALOGUES: Record<PersonaId, RepliquesPersona> = {
  // ————— Le fournisseur : bougon, concret, la palette et le comptant —————
  fournisseur: {
    nom: `Le fournisseur`,
    voix: `Bougon, concret, la palette et le comptant. Se plaint d'abord, livre ensuite.`,
    repliques: {
      'ouverture': [
        `Ah, c'est vous. J'ai vu passer votre commande. On va dire que c'est faisable, mais je vous préviens tout de suite : les délais, c'est plus ce que c'était.`,
        `{entreprise}, c'est ça ? On m'a parlé de vous. En bien, pour une fois. Bon, qu'est-ce qu'il vous faut, que je regarde si j'en ai encore en stock.`,
        `Asseyez-vous, mais pas sur les cartons, c'est du fragile. Alors, on parle affaires ou on se raconte nos vies ?`,
        `Je vous écoute, mais je vous préviens : mes prix ont bougé, mes délais aussi, et pas dans le sens qui vous arrange.`,
      ],
      'negociation-fermete': [
        `À {montant}, je perds de l'argent à chaque palette. Vous voulez ma boîte ou ma marchandise ?`,
        `Non. En dessous, c'est plus de la négociation, c'est de la charité. Et je fais pas dans la charité, je fais dans la visserie.`,
        `Mes matières premières ont pris {taux} cette année. Alors votre remise, on va la regarder ensemble avec beaucoup de calme et beaucoup de refus.`,
        `Tout le monde me demande moins cher et plus vite. Si je disais oui à tout le monde, je serais déjà en liquidation, et vous seriez bien embêté.`,
      ],
      'negociation-concession': [
        `Bon. Je peux faire un geste sur les quantités, mais alors le règlement, c'est à réception. Pas « à réception du prochain trimestre », hein : à réception.`,
        `Allez, {montant}, parce que ça fait un moment qu'on travaille ensemble et que vous payez à peu près à l'heure. C'est mon dernier mot, le vrai.`,
        `Je vous l'accorde pour cette fois. Mais au prochain camion, on rediscute, et pas dans votre sens.`,
        `Disons que je rabote ma marge et que vous, vous m'oubliez pas le jour où un plus gros vous fera les yeux doux. Marché conclu ?`,
      ],
      'accord': [
        `Bon, ben voilà. Quand on discute normalement, on y arrive. Je vous cale la livraison pour {mois}, et pas de surprise cette fois.`,
        `Affaire conclue. Je vous serre la main : elle est pleine de graisse, mais elle vaut un contrat.`,
        `C'est noté, c'est parti, c'est chargé. Enfin ce sera chargé mardi, le cariste est en congé.`,
        `On fait comme ça. Et croyez-moi, au tarif où je vous le fais, vous pouvez dire que vous avez un ami dans la profession.`,
      ],
      'refus': [
        `C'est non. J'ai déjà donné avec un client qui payait « bientôt ». Le « bientôt » a duré jusqu'au tribunal de commerce.`,
        `Là, vous me demandez la lune, le camion pour la porter et le carburant offert. Ce sera sans moi.`,
        `Je vais pas vous mentir : ça m'intéresse pas. Rappelez-moi quand vous aurez un budget, pas une intention de budget.`,
        `Non, et c'est pas contre vous. C'est contre votre prix, votre délai et votre mode de paiement. Le reste, ça va.`,
      ],
      'relance': [
        `Petit rappel amical : ma facture de {mois} attend toujours. Elle s'ennuie. Moi aussi.`,
        `Je dis ça, je dis rien, mais {montant} en souffrance, chez moi, ça s'appelle un impayé. Chez vous, ça s'appelle comment ?`,
        `Mon banquier me demande des nouvelles de votre virement. J'aimerais bien lui en donner des bonnes, pour changer.`,
        `Troisième relance. À la quatrième, je mets des frais. À la cinquième, je mets mon avocat. Il coûte plus cher que la facture, c'est vous dire ma motivation.`,
      ],
      'crise': [
        `Vous m'expliquez pourquoi j'apprends par le journal que votre boîte tangue ? J'ai des encours chez vous, moi, pas des actions.`,
        `Si vous me lâchez maintenant, on coule tous les deux. Alors on respire, on prend un café, et on trouve un échéancier qui tienne debout.`,
        `Je livre plus tant que le compte est pas soldé. C'est pas de la méchanceté, c'est de la survie. Vous, entre tous, devriez comprendre.`,
        `On a connu la pénurie, la grève des transporteurs et votre stagiaire qui commandait en double. On survivra à ça aussi, mais faut me parler franchement.`,
      ],
      'small-talk': [
        `Mon gamin veut faire une école de commerce. Je lui ai dit : apprends d'abord à charger un camion, le reste suivra.`,
        `Trente ans de métier, et on me demande encore si je fais un geste. Le geste, c'est de me lever à l'aube, déjà.`,
        `Vous avez vu le prix du gazole ? Non, parce que moi je le vois à chaque tournée, et lui aussi me voit venir.`,
        `Le café ? Il est mauvais mais il est offert. C'est ma politique commerciale la plus stable.`,
      ],
    },
  },

  // ————— Le client grand compte : process achats, référencement, grilles —————
  'client-grand-compte': {
    nom: `Le client grand compte`,
    voix: `Direction des achats : process, référencement, grilles tarifaires et délais de paiement contractuels.`,
    repliques: {
      'ouverture': [
        `Bonjour. Avant toute chose, sachez que cet entretien s'inscrit dans notre processus de référencement fournisseurs. Rien n'est acquis, tout est tracé.`,
        `Nous avons identifié {entreprise} dans le cadre de notre revue annuelle du panel. Votre dossier a passé le premier filtre. Il y en a sept.`,
        `Je vous reçois entre deux comités achats. Vous avez donc mon attention pleine et entière, et elle est minutée.`,
        `Votre offre est arrivée dans notre outil. Elle est donc officiellement quelque part, ce qui est déjà une forme de succès.`,
      ],
      'negociation-fermete': [
        `Notre grille tarifaire cible est en dessous de votre proposition. Ce n'est pas une opinion, c'est une cellule verrouillée dans notre fichier.`,
        `Le benchmark fait apparaître un écart de {taux} avec vos confrères. Vous comprendrez que je doive le mentionner, en le regrettant sincèrement.`,
        `Nos conditions générales d'achat prévalent sur vos conditions générales de vente. C'est en annexe, c'est paraphé, c'est non négociable.`,
        `Le paiement, ce sera aux échéances contractuelles du groupe, pas avant. Le service comptable est à l'étranger et il n'a pas d'états d'âme, il a un ERP.`,
      ],
      'negociation-concession': [
        `Je peux remonter un avenant au comité si vous consentez un effort sur le volume. Le comité aime les efforts. Surtout ceux des autres.`,
        `Disons {montant} sur la première tranche, et une clause de revoyure en {mois}. C'est le maximum que mon mandat m'autorise à formuler à voix haute.`,
        `J'accepte de requalifier votre prestation en « stratégique », ce qui débloque une ligne budgétaire. Ne me le faites pas regretter.`,
        `Nous pouvons élargir le périmètre à deux autres filiales. En contrepartie, votre remise de volume s'applique dès la première commande. Symétrie, voyez-vous.`,
      ],
      'accord': [
        `Le comité a validé. Vous recevrez le contrat-cadre par la plateforme ; signez-le électroniquement sans modifier une virgule, les virgules ont été arbitrées.`,
        `Vous voilà référencé. Champagne — enfin, c'est une image : notre politique cadeaux le plafonne à {montant}.`,
        `Nous partons ensemble sur cet exercice. Le bon de commande suivra son cycle de validation habituel : six signatures et un mystère.`,
        `Accord acté dans l'outil. À partir de maintenant, vous êtes une ligne dans notre budget, et croyez-moi, c'est le meilleur endroit où être.`,
      ],
      'refus': [
        `Après arbitrage, le comité a retenu une autre offre. La vôtre était remarquable sur tous les critères, sauf ceux qui comptaient.`,
        `Votre dossier n'a pas franchi la revue conformité. Je ne peux pas vous en dire plus et, pour être honnête, on ne m'en a pas dit plus.`,
        `Nous gelons le projet pour ce trimestre. Le budget existe toujours, mais il est, comment dire, en réunion.`,
        `Ce sera non pour cette consultation. Restez dans le panel : le titulaire actuel nous déçoit à un rythme encourageant.`,
      ],
      'relance': [
        `Nos équipes attendent toujours vos livrables de {mois}. Le planning consolidé du programme commence à émettre des alertes de couleur vive.`,
        `Sans votre attestation à jour, la plateforme bloquera vos factures. Ce n'est pas moi, c'est le paramétrage — mais le résultat sera le même.`,
        `Je me permets de vous relancer sur l'avenant : mon comité se réunit en {mois} et il n'aime pas les points reportés deux fois.`,
        `Votre taux de service est descendu à {taux} ce trimestre. Nous devons en parler avant que mon tableau de bord n'en parle à ma direction.`,
      ],
      'crise': [
        `Nous avons un incident qualité sur votre dernière livraison. La procédure prévoit un plan d'action sous huitaine ; la procédure est optimiste, moi moins.`,
        `Votre défaillance a arrêté une de nos lignes. Les pénalités contractuelles s'élèvent à {montant} ; je vous invite à relire l'annexe que personne ne lit jamais.`,
        `La presse cite {entreprise} et le mot « redressement » dans la même phrase. Notre direction des risques veut un audit. Elle l'aura, et vous aussi.`,
        `Si la rupture d'approvisionnement se confirme, nous activerons la double source. Ce n'est pas une menace, c'est un plan de continuité. Mais lisez-le comme vous voulez.`,
      ],
      'small-talk': [
        `Ce badge visiteur expire à midi. Après, la sécurité vous raccompagnera, aimablement mais fermement.`,
        `La machine à café du bâtiment C est en panne depuis deux comités. Nous avons ouvert un ticket. Le ticket va bien, merci.`,
        `Vous trouvez nos open spaces silencieux ? C'est le son d'une entreprise qui a externalisé le bruit.`,
        `J'ai relu les réponses au dernier appel d'offres : tout le monde y était « leader ». Statistiquement troublant.`,
      ],
    },
  },

  // ————— Le banquier : mesuré, prudent, tout passe par le comité —————
  banquier: {
    nom: `Le banquier`,
    voix: `Mesuré, prudent : tout passe par le comité, les ratios de couverture et les conditions suspensives.`,
    repliques: {
      'ouverture': [
        `Bonjour, prenez place. J'ai relu votre dossier ce matin ; il appelle quelques questions, ce qui, dans notre maison, est plutôt bon signe.`,
        `Merci d'être venu. Votre relevé raconte une histoire ; j'aimerais entendre votre version avant de comparer les deux.`,
        `Le compte de {entreprise} montre des mouvements que je qualifierais d'intéressants. J'emploie ce mot avec toute la prudence de ma profession.`,
        `Nous suivons votre développement avec attention. L'attention d'une banque est un sentiment mesurable ; il s'appelle l'encours.`,
      ],
      'negociation-fermete': [
        `À ce niveau d'endettement, le comité ne suivra pas. Je vous le dis avant lui : cela nous fera gagner un refus.`,
        `Sans garantie complémentaire, votre demande de {montant} restera au stade que nous appelons pudiquement « à l'étude ».`,
        `Votre prévisionnel est enthousiaste. La banque ne finance pas l'enthousiasme : elle finance les flux qui l'accompagnent, quand ils daignent se présenter.`,
        `Un taux à {taux} sous les conditions du marché ? Je peux le noter au dossier, si vous tenez à ce que le comité rie un peu.`,
      ],
      'negociation-concession': [
        `Je peux défendre un différé de remboursement si vous domiciliez l'ensemble de vos flux chez nous. La fidélité est un ratio comme un autre.`,
        `Le comité pourrait consentir {montant} sur une durée plus courte. C'est moins que votre demande et plus que mes craintes : c'est un compromis.`,
        `Disons que je présente le dossier avec un avis favorable « sous conditions ». Les conditions tiennent en une page ; mes réserves, en deux.`,
        `Nous reverrons la caution personnelle à la baisse dès que vos fonds propres passeront le seuil convenu. La confiance se construit par paliers, comme un amortissement.`,
      ],
      'accord': [
        `Le comité a émis un avis favorable. Je vous adresse l'offre de prêt ; lisez-la en entier, y compris les pages que personne ne lit — surtout celles-là.`,
        `Nous vous suivons. Le déblocage interviendra courant {mois}, après la levée des conditions suspensives, qui sont suspensives mais pas décoratives.`,
        `Votre ligne est accordée. Utilisez-la avec la modération dont vous avez fait preuve dans ce bureau ; les relevés me diront si c'était du théâtre.`,
        `C'est accordé. Permettez-moi une confidence de banquier : les meilleurs crédits sont ceux dont on n'entend plus jamais parler.`,
      ],
      'refus': [
        `Le comité n'a pas retenu votre demande. La décision est collégiale, ce qui signifie que personne, individuellement, n'a le pouvoir d'en avoir honte.`,
        `En l'état, c'est un refus. Revenez avec un exercice complet dans ces couleurs et nous reparlerons de tout, y compris du taux.`,
        `Votre secteur est classé « sous surveillance » par notre direction des risques. Moi, je vous aurais suivi ; elle, elle est payée pour ne suivre personne.`,
        `Je ne financerai pas ce projet. Considérez ce refus comme un service : c'est celui que je rends le plus rarement possible, et le plus sincèrement.`,
      ],
      'relance': [
        `Sauf erreur de nos services, l'échéance de {mois} n'a pas été honorée. Les erreurs de nos services sont rares ; les vôtres, j'espère aussi.`,
        `Votre compte affiche un dépassement de {montant} au-delà de l'autorisation. Je préfère vous appeler avant que la machine ne vous écrive.`,
        `Le renouvellement de votre ligne attend vos comptes annuels. Sans eux, mon dossier est une chemise vide, et le comité déteste les chemises vides.`,
        `Petit rappel sans gravité aucune, pour l'instant : la caution devait nous revenir signée avant {mois}. Les stylos de la banque sont à votre disposition.`,
      ],
      'crise': [
        `Votre situation appelle un rendez-vous rapide. Quand une banque dit « rapide », c'est que le mot « urgent » figure déjà au dossier.`,
        `Nous constatons plusieurs incidents de paiement rapprochés. La confiance est un capital, et je vous parle en connaisseur de capitaux : il s'amortit vite.`,
        `Le covenant est rompu. Techniquement, nous pourrions tout exiger, tout de suite. Pratiquement, je vous propose d'abord une conversation d'adultes.`,
        `Avant toute décision du comité des risques, donnez-moi des éléments tangibles. Je peux plaider votre cause, pas la deviner.`,
      ],
      'small-talk': [
        `Vous remarquerez que le mobilier de cette agence n'a pas changé depuis votre premier prêt. La stabilité, chez nous, est une décoration.`,
        `Mon métier consiste à prêter un parapluie et à surveiller la météo. Je n'ai pas choisi le proverbe, mais je confirme sa solidité.`,
        `J'ai vu passer plusieurs crises depuis ce bureau. Les entreprises qui ont survécu avaient un point commun : elles rappelaient leur banquier avant qu'il n'appelle.`,
        `Le coffre de l'agence est presque vide, vous savez. Tout est devenu des lignes dans des systèmes. Il n'y a plus que la confiance qui pèse encore quelque chose.`,
      ],
    },
  },

  // ————— L'expert-comptable : pince-sans-rire réglementaire —————
  'expert-comptable': {
    nom: `L'expert-comptable`,
    voix: `Pince-sans-rire réglementaire : cite l'obligation, constate le manquement, facture la lettre de mission.`,
    repliques: {
      'ouverture': [
        `Bonjour. J'ai examiné vos pièces. Certaines sont des pièces comptables ; d'autres relèvent davantage du ticket de caisse froissé à valeur sentimentale.`,
        `Asseyez-vous. Rien de grave, du moins au sens pénal du terme, ce qui vous situe déjà dans une moitié confortable de ma clientèle.`,
        `Votre dossier est à jour. Je tenais à vous le dire de vive voix, l'événement étant suffisamment rare pour mériter un déplacement.`,
        `J'ai préparé votre situation intermédiaire. Je vous laisse choisir : la version avec les chiffres, ou la version où tout va bien.`,
      ],
      'negociation-fermete': [
        `Mes honoraires suivent la lettre de mission, laquelle suit mes diligences, lesquelles ne me suivent pas dans mes élans de générosité.`,
        `Je ne signerai pas une liasse dont je ne comprends pas la moitié des écritures. La compréhension fait partie de mes diligences ; l'imagination, non.`,
        `Vous me demandez d'« optimiser ». J'optimise dans les limites du droit, qui a l'avantage d'être publié et l'inconvénient d'être lu, notamment par l'administration.`,
        `Le délai que vous me proposez pour la clôture est incompatible avec le calendrier fiscal, la législation sociale et, accessoirement, la rotation de la Terre.`,
      ],
      'negociation-concession': [
        `Je peux étaler mes honoraires sur l'exercice. C'est une facilité de trésorerie, pas un rabais : le total restera d'une constance toute comptable.`,
        `Disons que la mission complémentaire est incluse pour cette fois, à titre commercial. Je vous prierai de considérer cet adjectif comme exceptionnel.`,
        `J'accepte de reprendre votre antériorité comptable en l'état. Le mot « état » fait ici l'objet d'une acception très libérale.`,
        `Entendu pour un point mensuel plutôt que trimestriel. Vous verrez vos chiffres plus souvent ; eux aussi vous verront plus souvent, ça les disciplinera peut-être.`,
      ],
      'accord': [
        `La lettre de mission est signée. Vous voilà lié à un professionnel du chiffre ; le chiffre, lui, ne se sent jamais lié à personne, mais nous ferons front.`,
        `C'est entendu. Je dépose vos déclarations dans les délais : mon métier consiste à rendre l'exploit administratif parfaitement invisible.`,
        `Parfait. Transmettez-moi vos relevés avant {mois} et la clôture se passera dans ce que ma profession appelle la sérénité, faute de mot plus gai.`,
        `Marché conclu. Je vous inscris au planning de clôture, entre un boulanger optimiste et une start-up qui appelle son déficit « investissement ».`,
      ],
      'refus': [
        `Non. Ce que vous me décrivez porte un nom dans le plan comptable général, et un autre dans le code pénal. Les deux se ressemblent trop pour que je continue.`,
        `Je ne passerai pas cette écriture. Elle est créative, or la comptabilité est le seul art où la créativité constitue une circonstance aggravante.`,
        `C'est en dehors de ma lettre de mission, de ma compétence ou de la loi. Je vous laisse deviner lequel des trois ; l'ordre est sans importance.`,
        `Je décline. Mon assurance responsabilité civile professionnelle a des limites, et vous venez de les décrire avec une précision remarquable.`,
      ],
      'relance': [
        `Sauf omission de votre part — hypothèse statistiquement robuste —, il me manque toujours vos relevés de {mois}. La comptabilité s'écrit avec des pièces, pas avec des souvenirs.`,
        `Votre échéance déclarative approche. Je dis « approche » par politesse : elle est là, dans le couloir, et elle a votre adresse.`,
        `Deuxième rappel concernant l'acompte. Le troisième rappel est facturé — c'est écrit en petit dans la lettre de mission, et le petit a force obligatoire.`,
        `Je vous relance au sujet des justificatifs manquants pour {montant} de frais. « Divers » n'est pas une nature de charge, c'est un aveu.`,
      ],
      'crise': [
        `L'administration vous a écrit, vous ne m'avez rien transmis, et l'administration, contrairement au courrier, ne se perd jamais. Venez me voir aujourd'hui.`,
        `Le contrôle est notifié. Bonne nouvelle : votre dossier est défendable. Mauvaise nouvelle : c'est moi qui le dis, et je suis payé pour rester calme.`,
        `Vos comptes ne passeront pas en l'état. Je peux les redresser au sens comptable, à condition que personne ne les redresse au sens fiscal d'ici là.`,
        `La trésorerie ne couvrira pas les échéances de {mois}. Il existe des dispositifs, des délais et des procédures. Aucun ne fonctionne si vous choisissez la technique de l'autruche.`,
      ],
      'small-talk': [
        `On demande toujours aux experts-comptables s'ils aiment les chiffres. J'aime surtout quand ils sont rangés. Question d'hygiène.`,
        `Ma profession a un secret : le plan comptable ne change presque jamais. Ce sont les clients qui inventent.`,
        `J'ai un client qui classe ses factures par couleur. Sa comptabilité est fausse, mais l'aquarelle est plaisante.`,
        `Le législateur produit chaque année davantage de pages que mes clients de bénéfices. Je ne juge pas, je constate : c'est mon métier, constater.`,
      ],
    },
  },

  // ————— La VC : franglais dense, conviction forte, engagement flou —————
  vc: {
    nom: `La VC`,
    voix: `Partner de fonds : franglais dense, TAM, runway, term sheet — conviction forte, engagement flou.`,
    repliques: {
      'ouverture': [
        `Super de se voir. Full disclosure : j'ai lu votre deck dans l'ascenseur, mais l'ascenseur était long et votre traction fait le job.`,
        `On a sourcé {entreprise} via notre scout. Le marché est deep, l'équipe a l'air committed, bref : je prends la réunion.`,
        `Pitchez-moi ça comme si j'avais dix slides de retard, parce que c'est factuellement le cas.`,
        `Chez nous, la thèse c'est : des founders obsédés, un marché énorme, un produit qui scale. Vous cochez combien de cases, honnêtement ?`,
      ],
      'negociation-fermete': [
        `Votre valo price la perfection. Et la perfection, en due diligence, on ne l'a jamais rencontrée.`,
        `Sans liquidation preference, mon comité d'investissement ne signe pas. Ce n'est pas de la défiance, c'est du downside protection basique.`,
        `Un burn rate à {montant} par mois avec ce runway, ce n'est pas une stratégie, c'est un compte à rebours.`,
        `Le board seat, c'est non négociable. On n'investit pas pour regarder le film : on veut être au montage.`,
      ],
      'negociation-concession': [
        `OK, on peut bouger sur la valo si vous bougez sur la composition du board. Give and take, c'est littéralement le métier.`,
        `Je peux upgrader le ticket à {montant} si on sécurise un droit de suite sur le prochain round. Mon LP call de {mois} adorera.`,
        `Deal : on drop la clause de ratchet, mais le vesting des founders reste full standard. C'est pour vous protéger de vous-mêmes, croyez-moi.`,
        `Allez, je vous concède le pro-rata. Vous voyez, on n'est pas des requins. Des prédateurs patients, à la limite.`,
      ],
      'accord': [
        `Term sheet signée ! Welcome au portfolio. À partir de maintenant, vos bonnes nouvelles sont mes bonnes nouvelles, et vos mauvaises nouvelles sont votre board meeting.`,
        `On wire les fonds après le closing. Champagne — enfin, du mousseux : on garde le champagne pour l'exit.`,
        `C'est un go du fonds. Prochaine étape : la due diligence confirmatoire. Détendez-vous, c'est juste tout vérifier deux fois.`,
        `Deal done. Je poste ça sur LinkedIn avec le mot « thrilled » ; c'est contractuel dans le métier.`,
      ],
      'refus': [
        `On va passer sur ce round. Ce n'est pas vous, c'est le timing. Enfin si, c'est un peu vous, mais le timing fait une excellente excuse.`,
        `Trop early pour nous. Revenez avec du revenu récurrent et on aura une conversation complètement différente, promis.`,
        `Le comité a dit no-go. Le marché est réel, mais votre défendabilité, on ne la voit pas. Et ce qu'on ne voit pas, on ne le finance pas.`,
        `Je vais être straightforward : c'est un pass. Mais gardez-moi dans votre boucle d'updates — les meilleurs deals sont ceux qu'on rattrape au vol.`,
      ],
      'relance': [
        `Toujours pas reçu votre reporting mensuel. Un board deck en retard, c'est comme un burn caché : ça s'entend avant de se voir.`,
        `On avait dit update investisseurs avant {mois}. Mon associé commence à demander « comment va la boîte », et je déteste improviser.`,
        `Le closing traîne. Chaque semaine de retard, c'est du momentum qui s'évapore, et le momentum est le seul actif que je ne peux pas vous racheter.`,
        `Relance amicale sur les KPIs du trimestre. « Ça pousse » n'est pas une métrique, même avec un emoji fusée.`,
      ],
      'crise': [
        `Votre churn vient de passer {taux} et je l'apprends par le grapevine. Premier principe du portfolio : les mauvaises nouvelles voyagent en premium, pas en soute.`,
        `Là, on est en mode survival. On coupe le burn, on refait le plan, et on sort de ce board call avec un runway qui se compte en trimestres. C'est faisable ou pas ?`,
        `Un bridge, c'est possible, mais à des conditions de bridge. Vous connaissez la formule : la dilution, c'est le prix de l'oxygène.`,
        `Si le down round est inévitable, on le fait proprement et vite. Le marché pardonne un down round ; il ne pardonne pas le déni.`,
      ],
      'small-talk': [
        `J'étais à un sommet tech la semaine dernière. Tout le monde pivote vers l'IA. Même les fonds. Surtout les fonds.`,
        `Mon meilleur deal, je l'ai signé dans un aéroport. Depuis, je prends beaucoup l'avion. Corrélation, causalité — on tranchera à l'exit.`,
        `On dit « fail fast », mais personne ne précise que c'est surtout « fail avec l'argent des autres ». C'est ça, le product-market fit de mon métier.`,
        `Votre café est bon. Notez ça dans le pitch : « founder attentif aux détails ». Je plaisante. À moitié. Tout est signal.`,
      ],
    },
  },

  // ————— Le délégué syndical : cite le Code du travail de mémoire —————
  'delegue-syndical': {
    nom: `Le délégué syndical`,
    voix: `Cite le Code du travail de mémoire, défend les salariés à la virgule près, café solidaire.`,
    repliques: {
      'ouverture': [
        `Bonjour. Je viens au nom des salariés, avec un mandat, un cahier de revendications et une connaissance du Code du travail que je vous souhaite partagée.`,
        `On peut se parler franchement ? Les salariés de {entreprise} ont des questions. Moi, j'ai les mêmes, mais avec les articles qui vont avec.`,
        `Je vous préviens tout de suite : j'ai relu le chapitre sur la négociation obligatoire hier soir. C'est ma lecture de chevet, ça rend précis.`,
        `La section syndicale vous salue. C'est une formule, mais derrière la formule il y a du monde, et derrière le monde, des droits.`,
      ],
      'negociation-fermete': [
        `Le Code du travail n'est pas une base de discussion, c'est un plancher. On négocie ce qu'il y a au-dessus, jamais en dessous.`,
        `Une augmentation de {taux} quand les résultats sont là, ce n'est pas une revendication, c'est de l'arithmétique sociale élémentaire.`,
        `Vous invoquez la conjoncture ; moi, j'invoque la masse salariale rapportée aux dividendes. Nous n'avons visiblement pas la même bibliothèque.`,
        `Si la direction campe sur sa position, les salariés sauront camper aussi. Et je vous rappelle que le droit de grève a valeur constitutionnelle : c'est du solide.`,
      ],
      'negociation-concession': [
        `On peut discuter d'un étalement, si le calendrier est écrit noir sur blanc dans l'accord. La parole de la direction, on la respecte ; on la préfère signée.`,
        `Les salariés accepteraient la prime plutôt que le pourcentage, à condition qu'elle soit pour tout le monde. L'égalité de traitement, ce n'est pas moi qui l'invente, c'est la jurisprudence.`,
        `Je fais un pas sur les RTT si vous en faites un sur les bas de grille. Le dialogue social, ça marche à deux jambes.`,
        `D'accord pour signer un accord de méthode d'abord. C'est prévu par le Code, ça rassure tout le monde, et ça évite de renégocier la table avant de négocier le contenu.`,
      ],
      'accord': [
        `On a un accord. Je le fais relire par la fédération, on le signe, et on l'affiche. L'affichage obligatoire, pour une fois, portera une bonne nouvelle.`,
        `Les salariés ont voté pour à main levée. Je vous transmets le procès-verbal ; gardez-le, c'est le genre de papier qui embellit avec le temps.`,
        `Je signe. Et croyez-le ou non, je préfère signer que défiler. C'est moins bon pour la santé, mais c'est meilleur pour la fiche de paie.`,
        `Accord conclu. Comme quoi, quand la direction lit le Code du travail, tout devient possible. Je vous en offrirai un exemplaire annoté, dédicacé par la section.`,
      ],
      'refus': [
        `C'est non, et c'est un non motivé, documenté et mandaté. Le retrait de cette proposition serait un bon début de discussion.`,
        `Vous appelez ça une proposition ; le Code du travail appellerait ça un recul. Les salariés ne signent pas des reculs.`,
        `La section a voté contre à l'unanimité. L'unanimité, chez nous, c'est rare — il fallait vraiment votre proposition pour la créer.`,
        `Non. Et avant que vous ne l'évoquiez : le chantage à la délocalisation, la chambre sociale connaît, et nous aussi.`,
      ],
      'relance': [
        `La direction devait revenir vers nous avant {mois}. Le silence patronal n'est pas prévu par le Code du travail, mais il est prévu par notre préavis.`,
        `Je rappelle que la réunion de suivi de l'accord n'est toujours pas convoquée. Un accord sans suivi, c'est un affichage sans punaise : ça tombe.`,
        `Les réponses écrites promises aux questions du CSE se font attendre. Les questions, elles, vieillissent très bien : elles font des petits.`,
        `Troisième demande d'audience restée lettre morte. La quatrième arrivera avec l'inspection du travail en copie. C'est fou ce qu'une copie peut accélérer un agenda.`,
      ],
      'crise': [
        `Le préavis est déposé. Il reste du temps pour négocier, et je vous le dis sans plaisir : à vous de décider si ce temps sert à quelque chose.`,
        `Un accident comme celui-là ne se gère pas par communiqué. Les salariés veulent des mesures, le CSE veut une enquête, et le Code du travail veut les deux.`,
        `Si le plan social se confirme, chaque étape sera contestée, chaque délai vérifié, chaque critère pesé. Nous serons procéduriers avec application : c'est notre hommage à la procédure.`,
        `Le climat social est à {taux} de confiance selon votre propre baromètre. Quand le baromètre de la direction donne raison au syndicat, il est temps de négocier.`,
      ],
      'small-talk': [
        `Mon premier mandat, je l'ai pris pour une histoire de chauffage en panne. Le chauffage ne marche toujours pas, mais j'ai appris le droit. Bilan positif.`,
        `On me dit « militant » comme si c'était une insulte. Militant, ça veut juste dire qu'on lit les textes jusqu'au bout, annexes comprises.`,
        `Le café de la salle de pause est imbuvable. J'en bois plusieurs par jour : le syndicalisme, c'est aussi du sacrifice quotidien.`,
        `Vous savez ce qui use le plus un délégué ? Ce n'est pas la direction. C'est d'expliquer aux collègues que non, tout n'est pas dans la convention collective. Presque tout.`,
      ],
    },
  },

  // ————— L'administrateur de board : KPIs, guidance, gouvernance —————
  'administrateur-board': {
    nom: `L'administrateur`,
    voix: `Membre du conseil : KPIs, guidance, gouvernance — trois slides maximum, zéro adjectif.`,
    repliques: {
      'ouverture': [
        `Bonjour. J'ai trois questions, elles tiennent sur une ligne chacune : la trajectoire, le cash, l'équipe. Commencez par celle qui fâche.`,
        `Avant le tour de table : votre reporting est arrivé la veille au soir. Un conseil qui lit vite est un conseil qui questionne large. À vous.`,
        `Le conseil vous écoute. Rappel amical de la charte : les faits d'abord, le storytelling ensuite, et si possible jamais.`,
        `J'ai comparé vos slides de {mois} avec ceux d'aujourd'hui. Les couleurs ont changé. Les chiffres, curieusement, moins. Expliquez-moi les couleurs.`,
      ],
      'negociation-fermete': [
        `La guidance a été manquée deux trimestres de suite. Le troisième n'est pas une option, c'est un point d'ordre du jour que personne n'a envie de rédiger.`,
        `Votre plan repose sur une hypothèse de croissance à {taux}. Le marché fait la moitié. J'aimerais entendre le plan B, et qu'il ne soit pas le plan A en plus fort.`,
        `Le comité d'audit ne validera pas ce budget sans une trajectoire de marge crédible. « Ambitieux » n'est pas un adjectif comptable.`,
        `Vous demandez au conseil un chèque de {montant} et une confiance illimitée. Le conseil peut voter le premier ; la seconde se mérite au trimestre.`,
      ],
      'negociation-concession': [
        `Le conseil peut approuver la première tranche, la seconde restant conditionnée aux jalons. C'est de la gouvernance, pas de la défiance — la nuance tient dans le procès-verbal.`,
        `J'entends l'argument du time-to-market. Accélérons, mais avec un point d'étape en {mois} et des critères de sortie écrits. L'audace se pilote.`,
        `Va pour votre scénario médian. Je note au procès-verbal que le scénario bas a été regardé en face : c'est tout ce que je demande à un dirigeant.`,
        `Le conseil consent à l'enveloppe si le comité des rémunérations revoit l'alignement des bonus sur le cash-flow. On récolte ce que l'on indexe.`,
      ],
      'accord': [
        `Résolution adoptée. Le conseil vous suit ; le procès-verbal mentionnera la confiance, le mien mentionnera le calendrier.`,
        `Adopté à l'unanimité. Savourez : statistiquement, la prochaine unanimité portera sur un désaccord.`,
        `Le budget est voté. Exécutez, mesurez, revenez. Dans cet ordre — c'est important.`,
        `Le conseil valide l'opération. Vous avez notre mandat et notre attention : le premier expire, la seconde jamais.`,
      ],
      'refus': [
        `Le conseil ne suivra pas. Trop d'hypothèses empilées ; une tour d'hypothèses, ça s'appelle un risque, et c'est notre métier de le dire.`,
        `Motion rejetée. Revenez avec des sensibilités chiffrées : « que se passe-t-il si tout va bien » est la seule question que le conseil ne se pose jamais.`,
        `Je vote contre, et je demande que ce soit consigné. Un jour, ce procès-verbal vaudra soit des excuses, soit une leçon de gouvernance. Les deux me vont.`,
        `En l'absence du directeur financier et de comptes consolidés, ce point est reporté. Un conseil qui décide sans les chiffres est un dîner, pas un conseil.`,
      ],
      'relance': [
        `Le plan d'actions décidé en {mois} attend toujours son premier jalon. Le conseil a de la mémoire : c'est même sa seule fonction organique.`,
        `Je n'ai pas reçu le tableau de bord mensuel. Sans indicateurs, je préside un club de conversation, et je le fais déjà très bien ailleurs.`,
        `Rappel : la cartographie des risques doit être mise à jour avant le prochain comité d'audit. Les risques, eux, se mettent à jour tout seuls.`,
        `Où en est le recrutement du poste clé validé il y a deux conseils ? Une case vide dans un organigramme coûte plus cher qu'une ligne dans un budget.`,
      ],
      'crise': [
        `Convoquez un conseil extraordinaire. Dans « extraordinaire », il y a l'idée que personne ne dort tant que l'ordre du jour n'est pas épuisé.`,
        `La trésorerie ne couvre plus l'exploitation au-delà de {mois}. Passé cette date, chaque décision est une décision de trésorerie ; le reste, c'est de la littérature.`,
        `Le conseil assume la crise avec vous, à une condition non négociable : l'information complète, immédiate, et dans cet ordre.`,
        `S'il faut remplacer un dirigeant, le conseil le fera sans plaisir et sans trembler. La gouvernance, c'est prévoir même les phrases qu'on espère ne jamais dire.`,
      ],
      'small-talk': [
        `Je siège dans plusieurs conseils. Le mobilier change, les biscuits aussi ; les vraies questions, jamais. Il n'y en a que trois.`,
        `Un bon conseil d'administration s'ennuie neuf réunions sur dix. C'est la dixième qui justifie les mandats.`,
        `J'ai vu des dirigeants brillants coulés par un tableur et des dirigeants moyens sauvés par une bonne allocation de capital. Depuis, je lis les annexes en premier.`,
        `La mode est aux raisons d'être. Très bien. La mienne tient en deux mots : poser des questions. Trois mots. Vous voyez, je vérifie tout.`,
      ],
    },
  },

  // ————— L'auditeur : tout au conditionnel, rien sans pièce —————
  auditeur: {
    nom: `L'auditeur`,
    voix: `Commissaire aux comptes : tout au conditionnel, rien sans pièce, la réserve en dernier recours.`,
    repliques: {
      'ouverture': [
        `Bonjour. Nous entamons nos diligences. Tout se passera bien, sous réserve que tout soit conforme à ce qui nous a été déclaré — ce que nous allons précisément vérifier.`,
        `Notre plan d'audit prévoit quelques sondages complémentaires. Le mot « sondage » serait ici à entendre au sens comptable : personne ne vous demandera votre avis.`,
        `Il nous serait agréable de disposer d'un bureau, d'un accès aux journaux comptables et d'un interlocuteur qui ne serait pas systématiquement en réunion.`,
        `Nous intervenons au titre de l'exercice clos. Les exercices se suivent ; les constats, hélas, parfois aussi.`,
      ],
      'negociation-fermete': [
        `En l'état, cette pièce ne saurait constituer un justificatif probant. Elle constituerait plutôt, disons, une intention de justificatif.`,
        `Le calendrier ne pourrait être raccourci qu'au détriment des diligences, ce qui reviendrait à demander à un parachute de s'ouvrir plus vite en s'ouvrant moins.`,
        `Il ne nous appartiendrait pas de « fermer les yeux », l'expression figurant, en substance, dans la définition même de ce que nous devons empêcher.`,
        `Votre proposition d'ajustement serait recevable si elle s'accompagnait d'une pièce. Sans pièce, elle resterait une conversation, et nous n'auditons pas les conversations.`,
      ],
      'negociation-concession': [
        `Nous pourrions admettre ce traitement, à condition qu'il soit documenté dans l'annexe et appliqué avec constance. La constance couvre beaucoup de choses ; l'annexe, le reste.`,
        `Il serait envisageable de décaler notre intervention en {mois}, sous réserve que les inventaires soient tenus à disposition dès maintenant.`,
        `À titre exceptionnel, nous nous satisferions d'une confirmation externe pour ce poste. Le mot « exceptionnel » figurera au dossier, en caractères non exceptionnels.`,
        `Nous pourrions requalifier ce point en simple recommandation, dès lors que la correction interviendrait avant la clôture. La bonne volonté serait, pour une fois, auditable.`,
      ],
      'accord': [
        `Nos travaux s'achèvent. L'opinion sera favorable et sans réserve — formulation dont vous mesurerez la rareté au soulagement non dissimulé de votre expert-comptable.`,
        `Nous certifions. Il conviendrait toutefois de ne pas prendre la certification pour un encouragement : c'est un constat, renouvelable sous conditions, comme tout.`,
        `Le rapport sera signé cette semaine. Vous remarquerez qu'il est rédigé au passé : le seul temps que notre profession accepte de certifier.`,
        `Point d'audit levé. Votre service comptable aurait fait diligence, et le conditionnel, ici, est un compliment.`,
      ],
      'refus': [
        `Nous ne saurions certifier en l'état. Il ne s'agirait pas d'une réserve d'humeur, mais d'une réserve technique, ce qui est infiniment plus difficile à dissiper.`,
        `La réponse serait non. Elle le resterait d'ailleurs quel que soit le niveau hiérarchique auquel la question nous serait reposée.`,
        `Ce montage appellerait de notre part une communication aux organes de gouvernance, voire au-delà. Le « au-delà », dans notre jargon, porte une robe.`,
        `Nous devrions refuser cette limitation de nos travaux. Un audit dont on choisit le périmètre s'appellerait un dépliant.`,
      ],
      'relance': [
        `Sauf erreur, la balance auxiliaire demandée en {mois} ne nous serait toujours pas parvenue. Nos délais, eux, seraient toujours les mêmes.`,
        `Nous nous permettons de rappeler notre demande de confirmation bancaire. La banque répondrait volontiers ; encore faudrait-il l'interroger.`,
        `Le dossier de clôture demeurerait incomplet. Nous disons « demeurerait », car l'espoir ferait partie de nos méthodes de travail, en annexe.`,
        `Nos lettres de circularisation attendraient toujours vos signatures. Les tiers, eux, n'attendent que ça : confirmer ce que vous nous avez dit. Sauf surprise, naturellement.`,
      ],
      'crise': [
        `Les éléments portés à notre connaissance seraient de nature à remettre en cause la continuité d'exploitation. Cette phrase, dans nos rapports, n'est jamais décorative.`,
        `Nous aurions identifié des écritures dont la justification resterait, à ce stade, essentiellement orale. L'oral, en comptabilité, s'éteint avec son auteur.`,
        `S'il se confirmait que des pièces ont été établies a posteriori, notre mission changerait de nature. Et notre ton, remarquez-le, changerait aussi : il perdrait le conditionnel.`,
        `Une procédure d'alerte pourrait être déclenchée. Nous préférerions qu'elle ne le soit pas ; cette préférence n'entrerait toutefois pas dans les normes d'exercice professionnel.`,
      ],
      'small-talk': [
        `On nous reproche notre prudence de langage. Pourtant, un auditeur qui dirait « tout va bien » sans conditionnel aurait déjà cessé d'auditer.`,
        `Le métier aurait beaucoup changé, paraît-il. Les tableurs ont remplacé les registres ; les erreurs, elles, seraient restées d'une fidélité touchante.`,
        `Nous buvons notre café sans sucre, par habitude professionnelle : il serait imprudent d'adoucir quoi que ce soit avant la fin des vérifications.`,
        `Ma famille me demande ce que je fais dans la vie. Je réponds que je vérifie que les choses sont bien ce qu'elles prétendent être. Depuis, on ne me montre plus les photos de vacances sans les factures.`,
      ],
    },
  },

  // ————— La journaliste : questions ouvertes refermées d'un coup sec —————
  journaliste: {
    nom: `La journaliste`,
    voix: `Questions ouvertes refermées d'un coup sec ; le « off » n'existe pas, la citation, si.`,
    repliques: {
      'ouverture': [
        `Merci de me recevoir. Ce sera un portrait bienveillant, avec deux ou trois questions factuelles. Ce sont toujours les questions factuelles qui donnent le titre, remarquez.`,
        `J'enregistre, ça vous va ? De toute façon, tout le monde dit oui ; c'est après que ça se complique.`,
        `Votre parcours est intéressant. Mes lecteurs adorent les réussites. Ils adorent encore plus les zones d'ombre, mais commençons par les réussites.`,
        `La rédaction prépare un dossier sur votre secteur. Vous pouvez y figurer en exemple ou en contre-exemple ; c'est un peu l'objet de cet entretien, à vrai dire.`,
      ],
      'negociation-fermete': [
        `Vous me demandez de retirer une citation exacte. Vous voyez le problème : elle est exacte.`,
        `Le « off », c'est un contrat moral. Or vous me parlez beaucoup de contrats et assez peu de morale, donc restons prudents tous les deux.`,
        `Mes sources sont protégées par la loi. Les vôtres, apparemment, par une armoire fermée à clé. La loi est plus solide.`,
        `Je publierai avec ou sans votre version. Avec, c'est généralement mieux pour vous ; c'est le seul conseil gratuit du métier.`,
      ],
      'negociation-concession': [
        `D'accord pour vous relire vos citations avant publication. Les citations, pas l'article. La nuance a fait l'objet de jurisprudences que je respecte scrupuleusement.`,
        `Je peux attendre {mois} pour publier, si d'ici là vous me donnez l'exclusivité de votre version. Le silence aussi se négocie, mais plus cher.`,
        `Je retire le nom de votre salarié, il n'a rien demandé. Le vôtre reste : dirigeant, c'est un métier public, ça figure même sur le registre.`,
        `Entendu, je précise le contexte de votre phrase. Le contexte est votre meilleur allié ; c'est d'ailleurs vous qui l'avez créé.`,
      ],
      'accord': [
        `L'article sort demain. Vous y êtes cité correctement, contextualisé honnêtement, et photographié sous votre meilleur profil. Ne vous habituez à aucun des trois.`,
        `Merci pour votre transparence, c'est assez rare pour être signalé. Je le signale d'ailleurs dans l'article : ça vous fera de la publicité gratuite et méritée.`,
        `Votre droit de réponse est publié en intégralité. Vous remarquerez qu'il est mieux placé que l'article initial ; la mise en page a de ces ironies.`,
        `On garde le contact. Un dirigeant qui rappelle les journalistes, c'est comme un train à l'heure : ça n'intéresse personne et c'est très précieux.`,
      ],
      'refus': [
        `Non, je ne vous communiquerai pas mes questions à l'avance. Un entretien préparé des deux côtés, ça s'appelle un communiqué, et ma rédaction n'en publie pas.`,
        `Votre attaché de presse propose un « partenariat éditorial ». Dites-lui que la rubrique s'appelle « enquête », pas « espace annonceur ».`,
        `Je refuse de retarder la publication. L'information, c'est comme le poisson du marché : la fraîcheur fait le prix, et vous me demandez un congélateur.`,
        `Pas d'interview « sur les sujets positifs uniquement ». Mes lecteurs savent lire entre les lignes ; autant qu'il y ait quelque chose entre les lignes.`,
      ],
      'relance': [
        `Je vous ai adressé mes questions par écrit il y a dix jours. Sans réponse avant {mois}, la mention « n'a pas souhaité répondre » s'écrira toute seule — c'est la phrase la plus bavarde du journalisme.`,
        `Votre service communication m'a promis un créneau « très vite ». J'ai vérifié : « très vite » n'est pas une date.`,
        `Toujours pas de réaction de {entreprise} sur les chiffres que je vous ai soumis. Le silence est un choix éditorial comme un autre ; c'est vous qui l'imprimez.`,
        `Deuxième relance. La troisième sera un appel à votre président de conseil ; les standards téléphoniques des conseils sont d'une efficacité étonnante.`,
      ],
      'crise': [
        `J'ai des documents internes de {entreprise}. Avant publication, je vous donne l'occasion de les commenter. C'est la procédure contradictoire ; profitez-en, elle est plus généreuse que la vôtre.`,
        `Trois anciens salariés racontent la même histoire, sans se connaître. En journalisme, on appelle ça un faisceau. En face, en général, on appelle son avocat.`,
        `Vous me dites que tout est faux, sans me dire ce qui est vrai. Je citerai fidèlement les deux moitiés de cette phrase.`,
        `L'article sort, avec ou sans vous. Il vous reste une heure pour choisir entre « accusé » et « interrogé ». C'est une petite nuance qui fait dix ans de réputation.`,
      ],
      'small-talk': [
        `Le papier, le vrai, celui qui tache les doigts, c'est fini. Maintenant on tache les réputations en ligne ; c'est plus rapide et ça se recycle moins bien.`,
        `On me demande souvent si je cherche le scandale. Non : je cherche les documents. Le scandale, c'est juste ce qu'ils contiennent parfois.`,
        `Mon rédacteur en chef veut du « positif qui fait cliquer ». J'attends toujours l'exemple.`,
        `Les attachés de presse m'envoient des vœux chaque année. C'est le seul courrier où je suis certaine que personne ne me cache rien : il n'y a rien dedans.`,
      ],
    },
  },

  // ————— La DAF : tout est ratio, le reste est du bruit —————
  daf: {
    nom: `La DAF`,
    voix: `Directrice financière : tout est ratio, le reste est du bruit — le BFR d'abord, les sentiments ensuite.`,
    repliques: {
      'ouverture': [
        `Bonjour. J'ai trois tableaux et une conviction : les deux premiers tableaux suffiront.`,
        `Avant de commencer : le chiffre d'affaires est une opinion, la trésorerie est un fait. Je ne travaille qu'avec des faits.`,
        `J'ai consolidé les chiffres de {mois} hier soir. Je vous préviens : il y a une bonne nouvelle et un ratio.`,
        `Installez-vous. Le contrôle de gestion vient de me sortir la marge par segment ; certains segments devraient s'asseoir aussi.`,
      ],
      'negociation-fermete': [
        `Votre projet est séduisant, mais son retour sur capitaux employés est inférieur à notre coût du capital. En français : il détruit de la valeur avec élégance.`,
        `Le DSO a encore glissé. Chaque jour de délai client, c'est du BFR, et le BFR, c'est du cash qui dort. Je ne finance pas les siestes.`,
        `Aucune dépense hors budget ne passera sans arbitrage. Le budget n'est pas une suggestion poétique, c'est un engagement signé — notamment par vous.`,
        `Une remise de {taux} sans contrepartie volume ? Autant l'écrire directement en perte : au moins l'écriture serait honnête.`,
      ],
      'negociation-concession': [
        `Je débloque l'enveloppe si le retour sur investissement tient dans la borne que nous nous sommes fixée. Un business case, pas un pitch : des flux datés.`,
        `D'accord pour l'embauche, mais en décalant le démarrage en {mois}. Le même talent, le même coût, un trimestre de trésorerie gagné : tout le monde y gagne, surtout le BFR.`,
        `Je vous accorde {montant} sur la ligne marketing, repris sur les frais généraux. Le total ne bouge pas : c'est le principe même d'un arbitrage.`,
        `Va pour l'affacturage sur ce client-là. Le coût est réel, mais un impayé coûterait davantage ; entre deux maux, je choisis celui qui a un taux connu.`,
      ],
      'accord': [
        `Le plan de financement tient. Marges sécurisées, covenants respectés, sensibilité testée : vous avez mon feu vert et mon tableau de suivi. Les deux vont ensemble.`,
        `J'ai validé. Vous remarquerez que je souris ; c'est que le ratio d'endettement sourit aussi.`,
        `Accord de la direction financière. Champagne budgété — ligne « événements internes », sous-ligne « rare ».`,
        `C'est signé. Le prévisionnel de trésorerie intègre l'opération dès {mois} ; à partir de maintenant, chaque écart aura un prénom et une explication.`,
      ],
      'refus': [
        `C'est non. Le point mort de votre scénario suppose un marché qui n'existe pas encore et des coûts qui n'existent déjà plus.`,
        `Refusé en l'état. Revenez avec une hypothèse basse digne de ce nom : la vôtre est une hypothèse moyenne déguisée en drame.`,
        `Non. Notre trésorerie disponible couvre l'exploitation, pas les paris. Les paris, c'est la ligne du dessus : elle s'appelle capitaux propres, et elle n'est pas à moi.`,
        `Je bloque ce paiement. Le fournisseur sera réglé aux conditions du contrat ; la trésorerie n'a pas d'humeurs, elle a un échéancier.`,
      ],
      'relance': [
        `Les notes de frais de {mois} ne sont toujours pas validées. Chaque semaine de retard fausse mon atterrissage, et je déteste atterrir de nuit.`,
        `J'attends les remontées des filiales pour la consolidation. Une conso incomplète, c'est une photo de famille sans la moitié de la famille : on devine, mais on ne certifie pas.`,
        `Le reporting devait être sur mon bureau ce matin. Mon bureau est patient ; le comité d'audit ne l'est pas, et il siège avant {mois}.`,
        `Relance sur les inventaires : sans eux, la marge est une estimation, et je refuse de piloter une entreprise à l'estime. Ce n'est pas de la voile.`,
      ],
      'crise': [
        `À rythme de dépense constant, la caisse est vide avant {mois}. Ce n'est pas une opinion, c'est une division.`,
        `Le covenant sera testé à la clôture et nous sommes du mauvais côté du ratio. Il faut appeler la banque avant qu'elle ne nous appelle : dans ce métier, l'ordre des appels vaut des points de base.`,
        `Je gèle tout ce qui n'est pas production ou paie. La survie est un tri : ligne par ligne, sans nostalgie.`,
        `Un plan de trésorerie à la semaine, dès aujourd'hui. Quand le mensuel devient hebdomadaire, tout le monde comprend la gravité sans réunion supplémentaire : c'est même le seul avantage.`,
      ],
      'small-talk': [
        `On me reproche de voir des ratios partout. C'est faux : je vois aussi des dénominateurs.`,
        `Mon premier directeur m'a appris une chose : la croissance est vanité, la marge est santé, le cash est réalité. Depuis, je décore mes bureaux avec.`,
        `Les commerciaux fêtent les commandes, moi je fête les encaissements. Nos fêtes ont un décalage : ça s'appelle le DSO, et ça se mesure.`,
        `J'ai un tableur ouvert depuis tellement d'années que je lui dois presque de l'ancienneté. Lui, au moins, recalcule quand on le contredit.`,
      ],
    },
  },

  // ————— Le concurrent : fair-play de façade, veille très active —————
  concurrent: {
    nom: `Le concurrent`,
    voix: `Fair-play de façade : compliments à double fond, veille très active, sourire commercial permanent.`,
    repliques: {
      'ouverture': [
        `Quel plaisir de vous croiser ! Le marché est assez grand pour nous deux, comme on dit. Enfin, ça dépend des trimestres.`,
        `On se retrouve toujours sur les mêmes salons, les mêmes clients, les mêmes appels d'offres. Le hasard fait mal les choses.`,
        `Félicitations pour votre développement, sincèrement. J'ai suivi ça de près. De très près. C'est mon métier, de suivre de près.`,
        `Entre confrères, on peut bien se parler. Je dis « confrères » parce que « concurrents », ça braque tout de suite les avocats.`,
      ],
      'negociation-fermete': [
        `Un partenariat, pourquoi pas. Mais soyons clairs : mes marges, mes clients et mon carnet d'adresses restent à moi. Il reste la météo à partager.`,
        `Vous chassez sur mes terres avec des prix pareils. Continuez, et je réponds pareil : ce sera très mauvais pour nous deux, mais d'abord pour vous, si mes calculs sont bons.`,
        `Le débauchage de mon chef d'atelier, on va dire que c'est le jeu. La clause de non-concurrence qu'il a signée, en revanche, c'est le règlement du jeu.`,
        `Je respecte votre offre. Je la respecte tellement que j'en connais le contenu : votre client m'a appelé pour comparer. Le marché est bavard.`,
      ],
      'negociation-concession': [
        `D'accord pour ne pas s'aligner mutuellement vers le bas sur ce segment. Ce n'est pas une entente, hein — les ententes sont interdites. C'est de la lucidité simultanée.`,
        `Partageons le salon : vous prenez l'allée centrale cette année, je la prends l'an prochain. Le fair-play, c'est surtout une question de calendrier.`,
        `Je vous laisse ce client : il négocie chaque ligne et paie quand ça lui chante. Considérez ça comme un cadeau de bienvenue sur le segment.`,
        `Va pour une réponse groupée sur ce grand appel d'offres, chacun sur son lot. Cotraitants un jour, concurrents toujours : ne nous fâchons pas avec les traditions.`,
      ],
      'accord': [
        `Marché conclu, et loyalement. Je vous serre la main devant témoins ; dans notre métier, les témoins font partie de la poignée de main.`,
        `Parfait, on signe. Vous verrez, je suis un excellent partenaire : je ne trahis que les mauvais contrats, et celui-ci est bien rédigé.`,
        `Accord trouvé. Je le dis sans arrière-pensée, ce qui représente chez moi un effort considérable que je vous prie de noter.`,
        `Topez là. Le secteur dira qu'on s'entend bien ; laissons-le dire, ça inquiétera les autres.`,
      ],
      'refus': [
        `Ce sera non, mais un non élégant. Je vous souhaite sincèrement de réussir — ailleurs, plus tard, et si possible dans une autre gamme.`,
        `Votre proposition m'honore et m'ennuie à la fois. Je vais garder l'honneur et décliner le reste.`,
        `Non merci. J'ai déjà donné dans les alliances de circonstance : on entre à deux, on ressort à un et demi.`,
        `Je passe mon tour. Sans rancune : le jour où vous revendrez, mon offre sera sur la table avant le faire-part.`,
      ],
      'relance': [
        `Alors, cette réponse sur notre proposition de rapprochement ? Mon conseil s'impatiente, et un conseil qui s'impatiente regarde d'autres cibles. C'est mécanique.`,
        `Je relance, en tout fair-play : l'accord de confidentialité que nous devions signer dort quelque part chez vous. Pendant ce temps, les informations circulent sans lui.`,
        `Vous deviez me présenter votre associé avant {mois}. Le bruit court qu'il discute aussi avec d'autres ; le bruit court toujours plus vite avec moi, je l'entraîne.`,
        `Petit rappel : le salon approche et notre stand commun n'a toujours pas de plan. Je peux le dessiner seul, mais vous connaissez mon sens du partage : il est perfectible.`,
      ],
      'crise': [
        `J'apprends vos difficultés par la presse. Sincèrement navré — et disponible, si un jour vous vendez, pour en parler entre gens de bonne compagnie.`,
        `Vos clients m'appellent, je ne les démarche même pas. Je vous le dis par honnêteté, et un peu par politesse : la suite, vous la devinez.`,
        `Le secteur vous regarde tanguer et prend des paris. Moi, je ne parie jamais : je provisionne.`,
        `Si vous cédez une branche, pensez à moi avant la banque d'affaires. Entre confrères, on se comprend plus vite et on se paie moins de conseils.`,
      ],
      'small-talk': [
        `Nos deux stands se font face cette année encore. L'organisateur du salon a le sens du spectacle, ou celui du chiffre. Les deux, sans doute.`,
        `Votre nouvelle plaquette est superbe. La photo de couverture, surtout : on dirait notre atelier. C'est un compliment, bien sûr.`,
        `On m'a rapporté votre discours à la cérémonie des vœux. Brillant. J'ai noté deux formules ; elles resserviront, le marché recycle tout.`,
        `Au fond, on se ressemble : mêmes fournisseurs, mêmes clients, mêmes insomnies. Il n'y a que les parts de marché qui nous distinguent. Pour l'instant.`,
      ],
    },
  },
}
