// Racine de l'application — routage par écran (store Zustand) : Accueil → Assistant de
// création → Cockpit → Fin de run, avec le registre des sauvegardes en modale et le tampon
// encreur superposé à chaque décision frappée. P8 : le coach du tutoriel (bulle papier) et
// les toasts de succès vivent ICI, au-dessus des écrans — ils suivent le joueur partout.
// Aucune logique de jeu ici : le store orchestre, le moteur calcule, l'App affiche.

import { useEffect, useRef, useState } from 'react'
import { useGameStore } from './store/gameStore'
import type { Ecran } from './store/gameStore'
import type { EtatPartie } from './engine/sim/state'
import { Accueil } from './ui/ecrans/Accueil'
import { AssistantCreation } from './ui/creation/AssistantCreation'
import { Cockpit } from './ui/cockpit/Cockpit'
import { Codex } from './ui/ecrans/Codex'
import { FinDeRun } from './ui/ecrans/FinDeRun'
import { GestionSauvegardes } from './ui/ecrans/GestionSauvegardes'
import { ReglagesIA } from './ui/ecrans/ReglagesIA'
import { CoachTutoriel } from './ui/composants/CoachTutoriel'
import { Tampon } from './ui/composants/Tampon'
import { ToastsSucces } from './ui/composants/ToastsSucces'

/** Durée d'affichage du tampon superposé (frappe 400 ms + temps de lecture). */
const TAMPON_DUREE_MS = 1100

function SurimpressionTampon({ libelle }: { libelle: string }) {
  useEffect(() => {
    const minuterie = setTimeout(
      () => useGameStore.setState({ tamponEnCours: null }),
      TAMPON_DUREE_MS,
    )
    return () => clearTimeout(minuterie)
  }, [libelle])

  return (
    <div className="pointer-events-none fixed inset-0 z-50 flex items-center justify-center">
      <span className="bg-carte/95 p-3 shadow-[0.5rem_0.5rem_0_var(--color-ombre)]">
        <Tampon key={libelle} libelle={libelle} />
      </span>
    </div>
  )
}

function EcranAccueil() {
  const allerA = useGameStore((s) => s.allerA)
  const slots = useGameStore((s) => s.chargementSlots)
  const rafraichirSlots = useGameStore((s) => s.rafraichirSlots)
  const metaProfil = useGameStore((s) => s.metaProfil)
  const initialiserMetaProfil = useGameStore((s) => s.initialiserMetaProfil)
  const [registreOuvert, setRegistreOuvert] = useState(false)
  const [reglagesOuverts, setReglagesOuverts] = useState(false)
  const [codexOuvert, setCodexOuvert] = useState(false)

  useEffect(() => {
    void rafraichirSlots()
    // P8 — la méta (succès, tutoriel fait) se charge dès l'accueil (idempotent).
    void initialiserMetaProfil()
  }, [rafraichirSlots, initialiserMetaProfil])

  return (
    <>
      <Accueil
        onNouvellePartie={() => allerA('CREATION')}
        onCharger={() => setRegistreOuvert(true)}
        slots={slots}
        onReglagesIA={() => setReglagesOuverts(true)}
        onOuvrirCodex={() => setCodexOuvert(true)}
        succesDebloques={metaProfil.achievements}
      />
      {registreOuvert && <GestionSauvegardes onFermer={() => setRegistreOuvert(false)} />}
      {reglagesOuverts && <ReglagesIA onFermer={() => setReglagesOuverts(false)} />}
      {codexOuvert && <Codex onFermer={() => setCodexOuvert(false)} />}
    </>
  )
}

/** P8 — « Succès de la run » : accumulation de PRÉSENTATION des rapport.achievements posés
 *  par le store à chaque clôture (l'historique persisté ne les porte pas). Une clôture est
 *  reconnue par sa signature (même seed, mois + 1) ; tout autre changement d'état — nouvelle
 *  partie, chargement, import, retour à l'accueil — remet le compteur de la run à zéro. */
function useSuccesDeLaRun(): string[] {
  const etat = useGameStore((s) => s.etat)
  const dernierRapport = useGameStore((s) => s.dernierRapport)
  const [succes, setSucces] = useState<string[]>([])
  const etatPrecedent = useRef<EtatPartie | null>(null)

  useEffect(() => {
    const avant = etatPrecedent.current
    if (etat === avant) return
    etatPrecedent.current = etat
    if (etat === null) {
      setSucces([])
      return
    }
    const estUneCloture =
      avant !== null && etat.meta.seed === avant.meta.seed && etat.meta.mois === avant.meta.mois + 1
    if (!estUneCloture) {
      setSucces([])
      return
    }
    const nouveaux = dernierRapport?.achievements ?? []
    if (nouveaux.length > 0) {
      setSucces((acquis) => [...acquis, ...nouveaux.filter((id) => !acquis.includes(id))])
    }
  }, [etat, dernierRapport])

  return succes
}

function EcranCourant({ ecran, succesDeLaRun }: { ecran: Ecran; succesDeLaRun: string[] }) {
  switch (ecran) {
    case 'ACCUEIL':
      return <EcranAccueil />
    case 'CREATION':
      return <AssistantCreation />
    case 'COCKPIT':
      return <Cockpit />
    case 'FIN':
      return <FinDeRun succesDeLaRun={succesDeLaRun} />
  }
}

export default function App() {
  const ecran = useGameStore((s) => s.ecran)
  const tamponEnCours = useGameStore((s) => s.tamponEnCours)
  const succesDeLaRun = useSuccesDeLaRun()

  return (
    <>
      <EcranCourant ecran={ecran} succesDeLaRun={succesDeLaRun} />
      <CoachTutoriel />
      <ToastsSucces />
      {tamponEnCours !== null && <SurimpressionTampon libelle={tamponEnCours} />}
    </>
  )
}
