// Racine de l'application — routage par écran (store Zustand) : Accueil → Assistant de
// création → Cockpit → Fin de run, avec le registre des sauvegardes en modale et le tampon
// encreur superposé à chaque décision frappée. Aucune logique de jeu ici : le store orchestre,
// le moteur calcule, l'App affiche.

import { useEffect, useState } from 'react'
import { useGameStore } from './store/gameStore'
import type { Ecran } from './store/gameStore'
import { Accueil } from './ui/ecrans/Accueil'
import { AssistantCreation } from './ui/creation/AssistantCreation'
import { Cockpit } from './ui/cockpit/Cockpit'
import { Codex } from './ui/ecrans/Codex'
import { FinDeRun } from './ui/ecrans/FinDeRun'
import { GestionSauvegardes } from './ui/ecrans/GestionSauvegardes'
import { ReglagesIA } from './ui/ecrans/ReglagesIA'
import { Tampon } from './ui/composants/Tampon'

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
  const [registreOuvert, setRegistreOuvert] = useState(false)
  const [reglagesOuverts, setReglagesOuverts] = useState(false)
  const [codexOuvert, setCodexOuvert] = useState(false)

  useEffect(() => {
    void rafraichirSlots()
  }, [rafraichirSlots])

  return (
    <>
      <Accueil
        onNouvellePartie={() => allerA('CREATION')}
        onCharger={() => setRegistreOuvert(true)}
        slots={slots}
        onReglagesIA={() => setReglagesOuverts(true)}
        onOuvrirCodex={() => setCodexOuvert(true)}
      />
      {registreOuvert && <GestionSauvegardes onFermer={() => setRegistreOuvert(false)} />}
      {reglagesOuverts && <ReglagesIA onFermer={() => setReglagesOuverts(false)} />}
      {codexOuvert && <Codex onFermer={() => setCodexOuvert(false)} />}
    </>
  )
}

function EcranCourant({ ecran }: { ecran: Ecran }) {
  switch (ecran) {
    case 'ACCUEIL':
      return <EcranAccueil />
    case 'CREATION':
      return <AssistantCreation />
    case 'COCKPIT':
      return <Cockpit />
    case 'FIN':
      return <FinDeRun />
  }
}

export default function App() {
  const ecran = useGameStore((s) => s.ecran)
  const tamponEnCours = useGameStore((s) => s.tamponEnCours)

  return (
    <>
      <EcranCourant ecran={ecran} />
      {tamponEnCours !== null && <SurimpressionTampon libelle={tamponEnCours} />}
    </>
  )
}
