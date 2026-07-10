// Tests du moteur de détection des SUCCÈS (engine/sim/achievements) : conditions unitaires
// sur états FORGÉS (dérivation pure, zéro RNG — R6), filtre « jamais re-débloqué »
// (dejaDebloques), plusieurs succès le même mois, pureté (entrées gelées).

import { describe, expect, it } from 'vitest'
import { creerPartie } from '../../../src/engine/sim/init'
import {
  LIBELLE_REDRESSEMENT_URSSAF,
  LIBELLE_TOP_UP_PILIER2,
  achievementsDuMois,
} from '../../../src/engine/sim/achievements'
import type { EntreesDetectionAchievements } from '../../../src/engine/sim/achievements'
import { ID_EFFET_GREVE_NAO, PREFIXE_LIBELLE_DIVIDENDE } from '../../../src/engine/sim/saviezVous'
import type {
  EtatPartie,
  FilialeEtat,
  GuichetEtat,
  RapportMensuel,
} from '../../../src/engine/sim/state'
import type { CodePays } from '../../../src/data/countries2026'

// ————— Forge d'états : une base REALISTE/SPRINT, clonée puis mutée par test —————

const BASE = creerPartie({
  seed: 4242,
  archetypeId: 'conseil-b2b',
  nomEntreprise: 'Forge des Succès',
  statut: 'SASU',
  difficulte: 'REALISTE',
  modeRun: 'SPRINT',
})

function forger(mutation: (e: EtatPartie) => void): EtatPartie {
  const copie = structuredClone(BASE)
  mutation(copie)
  return copie
}

function guichetVide(): GuichetEtat {
  return {
    periodiciteUrssaf: 'MENSUELLE',
    declarations: [],
    caMicroPeriodeEnCours: 0,
    acomptesTVAVersesN1: 0,
    acomptesISVersesN1: 0,
    acomptesTVAVersesAnneeCourante: 0,
    acomptesISVersesAnneeCourante: 0,
    manquantes12Mois: 0,
    moisConsecutifsSansManquement: 0,
    moisCANulConsecutifs: 0,
    releve: {},
  }
}

function rapportVide(etat: EtatPartie): RapportMensuel {
  return {
    mois: etat.meta.mois,
    moisCalendaire: etat.meta.moisCalendaire,
    annee: etat.meta.annee,
    caFacture: 0,
    ventesUnites: 0,
    encaissements: [],
    decaissements: [],
    totalEncaissements: 0,
    totalDecaissements: 0,
    tresoDebut: 0,
    tresoFin: 0,
    partMarche: 0,
    carnetCommandesUnites: 0,
    bfr: 0,
    evenements: [],
    echeancesImpayees: [],
    alertes: [],
    leSaviezVous: null,
  }
}

function filialeMinimale(id: string, pays?: CodePays): FilialeEtat {
  return {
    id,
    nom: `Filiale ${id}`,
    archetypeId: 'conseil-b2b',
    ...(pays !== undefined ? { pays } : {}),
    detentionPct: 1,
    ebitdaMensuelMoyen: 100_000,
    ca: 400_000,
    treso: 50_000,
    detteFinanciere: 0,
    managementFeesMensuels: 0,
    acquiseAuMois: 1,
  }
}

/** Ids des succès détectés sur (avant, apres, rapport) sans aucune méta acquise. */
function ids(input: Partial<EntreesDetectionAchievements> & { apres: EtatPartie }): string[] {
  const avant = input.avant ?? BASE
  const rapport = input.rapport ?? rapportVide(input.apres)
  return achievementsDuMois({ avant, apres: input.apres, rapport }, []).map((a) => a.id)
}

// ————————————————————————————————— Conditions unitaires —————————————————————————————————

describe('achievements — guichet réel (§5.4, ids réservés)', () => {
  it('premier-cerfa : première déclaration au relevé « à l\'heure »', () => {
    const apres = forger((e) => {
      e.guichet = guichetVide()
      e.guichet.releve['URSSAF_MICRO'] = { dues: 1, aLHeure: 1, tardives: 0, taxeesOffice: 0 }
    })
    expect(ids({ apres })).toContain('premier-cerfa')
    expect(ids({ apres: BASE })).not.toContain('premier-cerfa')
  })

  it('annee-blanche : douze mois consécutifs sans manquement — REALISTE+, jamais en DECOUVERTE', () => {
    const apres = forger((e) => {
      e.guichet = guichetVide()
      e.guichet.moisConsecutifsSansManquement = 12
    })
    expect(ids({ apres })).toContain('annee-blanche')
    const onzeMois = forger((e) => {
      e.guichet = guichetVide()
      e.guichet.moisConsecutifsSansManquement = 11
    })
    expect(ids({ apres: onzeMois })).not.toContain('annee-blanche')
    const decouverte = forger((e) => {
      e.meta.difficulte = 'DECOUVERTE'
      e.guichet = guichetVide()
      e.guichet.moisConsecutifsSansManquement = 12
    })
    expect(ids({ apres: decouverte })).not.toContain('annee-blanche')
  })

  it("taxe-doffice : au moins une taxation d'office au relevé (succès honteux, secret)", () => {
    const apres = forger((e) => {
      e.guichet = guichetVide()
      e.guichet.releve['CA3'] = { dues: 3, aLHeure: 1, tardives: 1, taxeesOffice: 1 }
    })
    const succes = achievementsDuMois({ avant: BASE, apres, rapport: rapportVide(apres) }, [])
    const taxe = succes.find((a) => a.id === 'taxe-doffice')
    expect(taxe).toBeDefined()
    expect(taxe?.secret).toBe(true)
  })

  it('larnaque-ne-prend-pas : cinq plis pièges ignorés — pas quatre', () => {
    const cinq = forger((e) => {
      e.guichet = guichetVide()
      e.guichet.piegesIgnores = 5
    })
    expect(ids({ apres: cinq })).toContain('larnaque-ne-prend-pas')
    const quatre = forger((e) => {
      e.guichet = guichetVide()
      e.guichet.piegesIgnores = 4
    })
    expect(ids({ apres: quatre })).not.toContain('larnaque-ne-prend-pas')
  })

  it('mandat-de-confiance : douze mois consécutifs de mandat EC actif — pas onze', () => {
    const douze = forger((e) => {
      e.guichet = guichetVide()
      e.guichet.mandatEC = {
        actif: true,
        honorairesMensuels: 250,
        moisHonorairesImpayes: 0,
        moisConsecutifsActifs: 12,
      }
    })
    expect(ids({ apres: douze })).toContain('mandat-de-confiance')
    const onze = forger((e) => {
      e.guichet = guichetVide()
      e.guichet.mandatEC = {
        actif: true,
        honorairesMensuels: 250,
        moisHonorairesImpayes: 0,
        moisConsecutifsActifs: 11,
      }
    })
    expect(ids({ apres: onze })).not.toContain('mandat-de-confiance')
  })
})

describe('achievements — actes I à III', () => {
  it('premier-euro et premier-benefice mordent sur les compteurs fiscaux', () => {
    const apres = forger((e) => {
      e.compteurs.caEncaisseAnnee = 1_000
      e.compteurs.resultatCumuleAnnee = 500
    })
    const debloques = ids({ apres })
    expect(debloques).toContain('premier-euro')
    expect(debloques).toContain('premier-benefice')
    expect(ids({ apres: BASE })).not.toContain('premier-euro')
  })

  it('premier-salarie dès un salarié ; seuil-des-50 dès cinquante ETP en pools (R9)', () => {
    const unSalarie = forger((e) => {
      e.salaries.push({
        id: 's1',
        poste: 'Consultant',
        brutMensuel: 2500,
        contrat: 'CDI',
        anneeContratApprenti: null,
        moisEmbauche: 1,
        productiviteUnitesMois: 10,
      })
    })
    expect(ids({ apres: unSalarie })).toContain('premier-salarie')
    expect(ids({ apres: unSalarie })).not.toContain('seuil-des-50')
    const cinquante = forger((e) => {
      e.poolsETP = [{ service: 'PRODUCTION', etp: 50, brutMoyenMensuel: 2600 }]
    })
    const debloques = ids({ apres: cinquante })
    expect(debloques).toContain('seuil-des-50')
    expect(debloques).toContain('comite-daccueil')
  })

  it('controle-blanc : contrôle URSSAF traité ce tour SANS redressement décaissé', () => {
    const avant = forger((e) => {
      e.evenementsEnAttente = [{ evenementId: 'ctrl-urssaf', moisTirage: 3 }]
    })
    const apres = forger((e) => {
      e.evenementsVus.push('ctrl-urssaf')
    })
    expect(ids({ avant, apres })).toContain('controle-blanc')
    // Avec redressement décaissé : pas de succès.
    const rapportRedresse = rapportVide(apres)
    rapportRedresse.decaissements.push({ libelle: LIBELLE_REDRESSEMENT_URSSAF, montant: 5_000 })
    expect(ids({ avant, apres, rapport: rapportRedresse })).not.toContain('controle-blanc')
    // Sans contrôle en attente au tour précédent : rien.
    expect(ids({ avant: BASE, apres })).not.toContain('controle-blanc')
  })

  it('premiere-levee dès un INVESTISSEUR au capital ; paix-sociale à la NAO refermée sans grève', () => {
    const levee = forger((e) => {
      e.capTable = {
        parts: [
          { id: 'fondateur', nom: 'Fondateur', role: 'FONDATEUR', pct: 0.8 },
          { id: 'vc', nom: 'Fonds Alpha', role: 'INVESTISSEUR', pct: 0.2 },
        ],
      }
    })
    expect(ids({ apres: levee })).toContain('premiere-levee')

    const avantNAO = forger((e) => {
      e.naoEnCours = {
        bornes: { augmentationMin: 0.01, augmentationMax: 0.04, primeMax: 500 },
        moisOuverture: 10,
      }
    })
    const apresNAO = forger((e) => {
      e.naoAnneeFaite = e.meta.annee
    })
    expect(ids({ avant: avantNAO, apres: apresNAO })).toContain('paix-sociale')
    // La même résolution AVEC grève active ne donne rien.
    const apresGreve = forger((e) => {
      e.naoAnneeFaite = e.meta.annee
      e.effetsActifs.push({
        evenementId: ID_EFFET_GREVE_NAO,
        type: 'CAPACITE_MULT',
        facteur: 0.7,
        moisFin: e.meta.mois + 1,
      })
    })
    expect(ids({ avant: avantNAO, apres: apresGreve })).not.toContain('paix-sociale')
  })
})

describe('achievements — actes IV et V', () => {
  it('tete-de-groupe, premiere-acquisition, groupe-integre, premier-lbo, sursis-bancaire', () => {
    const apres = forger((e) => {
      e.groupe = {
        holdingCreee: true,
        integrationFiscaleActive: true,
        filiales: [filialeMinimale('f1')],
      }
      e.lboEnCours = {
        detteRestante: 4_000_000,
        mensualite: 60_000,
        tauxAnnuel: 0.05,
        covenantSeuil: 4.5,
        waiversUtilises: 1,
      }
    })
    const debloques = ids({ apres })
    for (const attendu of [
      'tete-de-groupe',
      'premiere-acquisition',
      'groupe-integre',
      'premier-lbo',
      'sursis-bancaire',
    ]) {
      expect(debloques, attendu).toContain(attendu)
    }
    expect(debloques).not.toContain('tete-de-pont') // filiale domestique uniquement
  })

  it('remontee-de-dividende sur le libellé pivot du rapport ; redresse-mais-vivant à la sortie de procédure', () => {
    const apres = structuredClone(BASE)
    const rapport = rapportVide(apres)
    rapport.encaissements.push({ libelle: `${PREFIXE_LIBELLE_DIVIDENDE} — Filiale f1`, montant: 100_000 })
    expect(ids({ apres, rapport })).toContain('remontee-de-dividende')

    const avantRJ = forger((e) => {
      e.procedure = { etape: 'REDRESSEMENT_JUDICIAIRE', moisRestants: 0, observationMoisTotal: 12 }
    })
    const apresRJ = structuredClone(BASE) // procédure refermée, gameOver null
    expect(ids({ avant: avantRJ, apres: apresRJ })).toContain('redresse-mais-vivant')
    const apresLJ = forger((e) => {
      e.gameOver = 'LIQUIDATION_JUDICIAIRE'
    })
    expect(ids({ avant: avantRJ, apres: apresLJ })).not.toContain('redresse-mais-vivant')
  })

  it('tete-de-pont, cloche-euronext, forteresse (OPA repoussée), impot-plancher', () => {
    const apres = forger((e) => {
      e.groupe = { holdingCreee: true, filiales: [filialeMinimale('de', 'DE')] }
      e.bourse = { coteeDepuisMois: 30, moisCalendaireIntroduction: 6, flottantPct: 0.3 }
    })
    const debloques = ids({ apres })
    expect(debloques).toContain('tete-de-pont')
    expect(debloques).toContain('cloche-euronext')

    const avantOPA = forger((e) => {
      e.opaEnCours = { titresAcquisPct: 0.2, primePct: 0.25, lanceeAuMois: 40 }
    })
    expect(ids({ avant: avantOPA, apres })).toContain('forteresse')
    const apresPerdue = forger((e) => {
      e.gameOver = 'PERTE_CONTROLE_OPA'
    })
    expect(ids({ avant: avantOPA, apres: apresPerdue })).not.toContain('forteresse')

    const rapportPilier2 = rapportVide(apres)
    rapportPilier2.decaissements.push({ libelle: LIBELLE_TOP_UP_PILIER2, montant: 2_000_000 })
    expect(ids({ apres, rapport: rapportPilier2 })).toContain('impot-plancher')
  })

  it('neuf-drapeaux : les neuf pays du jeu couverts (FR + huit filiales étrangères) — pas huit', () => {
    const paysEtrangers: CodePays[] = ['DE', 'US', 'UK', 'ES', 'IT', 'PL', 'MA', 'CN']
    const complet = forger((e) => {
      e.groupe = {
        holdingCreee: true,
        filiales: paysEtrangers.map((p) => filialeMinimale(p.toLowerCase(), p)),
      }
    })
    expect(ids({ apres: complet })).toContain('neuf-drapeaux')
    const incomplet = forger((e) => {
      e.groupe = {
        holdingCreee: true,
        filiales: paysEtrangers.slice(0, 7).map((p) => filialeMinimale(p.toLowerCase(), p)),
      }
    })
    expect(ids({ apres: incomplet })).not.toContain('neuf-drapeaux')
  })
})

describe('achievements — fins de run', () => {
  function sprintFini(mutation: (e: EtatPartie) => void = () => {}): EtatPartie {
    return forger((e) => {
      e.meta.mois = 61 // 60e tour résolu, bascule appliquée
      e.historique = [rapportVide(e)]
      mutation(e)
    })
  }

  it('ligne-darrivee : sprint bouclé sans game over — jamais en EMPIRE ni après un game over', () => {
    expect(ids({ apres: sprintFini() })).toContain('ligne-darrivee')
    const empire = sprintFini((e) => {
      e.meta.modeRun = 'EMPIRE'
    })
    expect(ids({ apres: empire })).not.toContain('ligne-darrivee')
    const mort = sprintFini((e) => {
      e.gameOver = 'LIQUIDATION_JUDICIAIRE'
    })
    expect(ids({ apres: mort })).not.toContain('ligne-darrivee')
  })

  it('cauchemar-dompte : le même sprint fini, mais en CAUCHEMAR', () => {
    expect(ids({ apres: sprintFini() })).not.toContain('cauchemar-dompte')
    const cauchemar = sprintFini((e) => {
      e.meta.difficulte = 'CAUCHEMAR'
    })
    expect(ids({ apres: cauchemar })).toContain('cauchemar-dompte')
  })

  it('casier-vierge : aucun impayé, aucune sanction décaissée, relevé sans tardive ni taxation', () => {
    expect(ids({ apres: sprintFini() })).toContain('casier-vierge')
    const avecImpaye = sprintFini((e) => {
      e.historique[0]!.echeancesImpayees.push('URSSAF — micro-social (CA du mois précédent)')
    })
    expect(ids({ apres: avecImpaye })).not.toContain('casier-vierge')
    const avecPenalite = sprintFini((e) => {
      e.historique[0]!.decaissements.push({
        libelle: 'Pénalité — déclaration URSSAF non souscrite (mars)',
        montant: 60,
      })
    })
    expect(ids({ apres: avecPenalite })).not.toContain('casier-vierge')
    const avecTardive = sprintFini((e) => {
      e.guichet = guichetVide()
      e.guichet.releve['CA3'] = { dues: 10, aLHeure: 9, tardives: 1, taxeesOffice: 0 }
    })
    expect(ids({ apres: avecTardive })).not.toContain('casier-vierge')
  })

  it('raye-de-la-carte : la radiation, succès honteux', () => {
    const radie = forger((e) => {
      e.gameOver = 'RADIATION'
    })
    expect(ids({ apres: radie })).toContain('raye-de-la-carte')
    expect(ids({ apres: BASE })).not.toContain('raye-de-la-carte')
  })
})

// ————————————————————————————————— achievementsDuMois —————————————————————————————————

describe('achievementsDuMois — filtre méta et pureté', () => {
  it('ne re-débloque JAMAIS un succès déjà acquis (méta entre les runs)', () => {
    const apres = forger((e) => {
      e.compteurs.caEncaisseAnnee = 1_000
      e.compteurs.resultatCumuleAnnee = 500
    })
    const entrees = { avant: BASE, apres, rapport: rapportVide(apres) }
    const premierPassage = achievementsDuMois(entrees, []).map((a) => a.id)
    expect(premierPassage).toContain('premier-euro')
    const secondPassage = achievementsDuMois(entrees, premierPassage).map((a) => a.id)
    expect(secondPassage).toHaveLength(0)
  })

  it('peut débloquer plusieurs succès le même mois, dans l\'ordre du fichier de données', () => {
    const apres = forger((e) => {
      e.compteurs.caEncaisseAnnee = 1_000
      e.compteurs.resultatCumuleAnnee = 500
    })
    const succes = achievementsDuMois({ avant: BASE, apres, rapport: rapportVide(apres) }, [])
    expect(succes.length).toBeGreaterThanOrEqual(2)
    const ordre = succes.map((a) => a.id)
    expect(ordre.indexOf('premier-euro')).toBeLessThan(ordre.indexOf('premier-benefice'))
  })

  it('une partie fraîche ne débloque rien', () => {
    expect(ids({ avant: BASE, apres: BASE })).toHaveLength(0)
  })

  it('pureté : entrées gelées, aucune mutation (R5)', () => {
    const apres = forger((e) => {
      e.compteurs.caEncaisseAnnee = 1_000
    })
    const rapport = rapportVide(apres)
    Object.freeze(apres)
    Object.freeze(apres.compteurs)
    Object.freeze(rapport)
    Object.freeze(rapport.decaissements)
    const dejaDebloques = Object.freeze<string[]>([])
    expect(() =>
      achievementsDuMois({ avant: BASE, apres, rapport }, dejaDebloques),
    ).not.toThrow()
  })
})
