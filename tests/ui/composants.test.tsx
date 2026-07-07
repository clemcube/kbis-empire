// @vitest-environment jsdom
// Tests des primitives UI — charte « paperasse française gamifiée ».
// L'UI affiche, elle ne calcule pas : on vérifie ici le rendu, le formatage
// fr-FR, l'accessibilité et le bornage d'affichage des indicateurs.

import { afterEach, describe, expect, it, vi } from 'vitest'
import '@testing-library/jest-dom/vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Bouton } from '../../src/ui/composants/Bouton'
import { Carte } from '../../src/ui/composants/Carte'
import { Tampon } from '../../src/ui/composants/Tampon'
import { MontantEuro } from '../../src/ui/composants/MontantEuro'
import { JaugeEnergie } from '../../src/ui/composants/JaugeEnergie'
import { EtoilesReputation } from '../../src/ui/composants/EtoilesReputation'
import { BadgeLegalite } from '../../src/ui/composants/BadgeLegalite'
import { Courrier } from '../../src/ui/composants/Courrier'

afterEach(cleanup)

describe('Bouton', () => {
  it('rend un bouton primaire bleu Marianne et déclenche le clic', () => {
    const onClic = vi.fn()
    render(<Bouton onClick={onClic}>Déposer le dossier</Bouton>)
    const bouton = screen.getByRole('button', { name: 'Déposer le dossier' })
    expect(bouton).toHaveAttribute('type', 'button')
    expect(bouton.className).toContain('bg-marianne')
    fireEvent.click(bouton)
    expect(onClic).toHaveBeenCalledTimes(1)
  })

  it('distingue les variantes secondaire et danger', () => {
    render(
      <>
        <Bouton variante="secondaire">Annuler</Bouton>
        <Bouton variante="danger">Radier</Bouton>
      </>,
    )
    expect(screen.getByRole('button', { name: 'Annuler' }).className).toContain('bg-carte')
    expect(screen.getByRole('button', { name: 'Radier' }).className).toContain('bg-tampon')
  })

  it("désactivé, il n'appelle pas onClick", () => {
    const onClic = vi.fn()
    render(
      <Bouton disabled onClick={onClic}>
        Guichet fermé
      </Bouton>,
    )
    const bouton = screen.getByRole('button', { name: 'Guichet fermé' })
    expect(bouton).toBeDisabled()
    fireEvent.click(bouton)
    expect(onClic).not.toHaveBeenCalled()
  })
})

describe('Carte', () => {
  it('affiche le libellé en petites capitales, le coin numéroté et le contenu', () => {
    render(
      <Carte numero="CADRE 7" libelle="Identification du déclarant">
        <p>Contenu du cadre</p>
      </Carte>,
    )
    expect(screen.getByText('Identification du déclarant')).toBeInTheDocument()
    expect(screen.getByText('CADRE 7')).toBeInTheDocument()
    expect(screen.getByText('Contenu du cadre')).toBeInTheDocument()
  })
})

describe('Tampon', () => {
  it('rend le libellé dans un cadre rouge tampon avec rôle status poli', () => {
    render(<Tampon libelle="DÉPOSÉ" />)
    const tampon = screen.getByRole('status')
    expect(tampon).toHaveTextContent('DÉPOSÉ')
    expect(tampon).toHaveAttribute('aria-live', 'polite')
    expect(tampon.className).toContain('border-tampon')
  })

  it("appelle onFini à la fin de l'animation de frappe", () => {
    const onFini = vi.fn()
    render(<Tampon libelle="PAYÉ" onFini={onFini} />)
    expect(onFini).not.toHaveBeenCalled()
    fireEvent.animationEnd(screen.getByRole('status'))
    expect(onFini).toHaveBeenCalledTimes(1)
  })

  it('appelle onFini immédiatement quand le mouvement est réduit', () => {
    Reflect.set(window, 'matchMedia', (media: string) => ({ matches: true, media }))
    try {
      const onFini = vi.fn()
      render(<Tampon libelle="EMBAUCHÉ" onFini={onFini} />)
      expect(onFini).toHaveBeenCalledTimes(1)
    } finally {
      Reflect.deleteProperty(window, 'matchMedia')
    }
  })
})

describe('MontantEuro', () => {
  it('formate en fr-FR avec espaces insécables : 1 234,56 €', () => {
    render(<MontantEuro montant={1234.56} />)
    const montant = screen.getByText(/234,56/)
    expect(montant.textContent).toMatch(/^1[\u202F\u00A0]234,56[\u202F\u00A0]€$/)
    expect(montant.className).toContain('chiffres')
  })

  it('affiche les montants négatifs au rouge tampon', () => {
    render(<MontantEuro montant={-980.5} />)
    const montant = screen.getByText(/980,50/)
    expect(montant.className).toContain('text-tampon')
  })

  it('ajoute le signe + sur demande pour les montants positifs', () => {
    render(<MontantEuro montant={250} signe />)
    expect(screen.getByText(/250,00/).textContent).toMatch(/^\+250,00[\u202F\u00A0]€$/)
  })
})

describe('JaugeEnergie', () => {
  it("expose un compteur accessible « Énergie du dirigeant »", () => {
    render(<JaugeEnergie valeur={64} />)
    const jauge = screen.getByRole('meter', { name: 'Énergie du dirigeant' })
    expect(jauge).toHaveAttribute('aria-valuenow', '64')
    expect(jauge).toHaveAttribute('aria-valuemin', '0')
    expect(jauge).toHaveAttribute('aria-valuemax', '100')
  })

  it("borne l'affichage entre 0 et 100", () => {
    const { unmount } = render(<JaugeEnergie valeur={150} />)
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '100')
    unmount()
    render(<JaugeEnergie valeur={-20} />)
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '0')
  })
})

describe('EtoilesReputation', () => {
  it('annonce la note au demi-point près en français', () => {
    render(<EtoilesReputation valeur={3.5} />)
    expect(screen.getByRole('img', { name: 'Réputation : 3,5 sur 5' })).toBeInTheDocument()
  })

  it('borne la note entre 0 et 5', () => {
    const { unmount } = render(<EtoilesReputation valeur={7} />)
    expect(screen.getByRole('img', { name: 'Réputation : 5 sur 5' })).toBeInTheDocument()
    unmount()
    render(<EtoilesReputation valeur={-1} />)
    expect(screen.getByRole('img', { name: 'Réputation : 0 sur 5' })).toBeInTheDocument()
  })
})

describe('BadgeLegalite', () => {
  it('affiche le libellé « Score Légalité » et la note sur 100', () => {
    render(<BadgeLegalite score={92} />)
    expect(screen.getByText('Score Légalité')).toBeInTheDocument()
    expect(screen.getByText('92/100')).toBeInTheDocument()
  })

  it('vert au-dessus de 80, surligneur entre 50 et 80, rouge en dessous de 50', () => {
    const { container: haut } = render(<BadgeLegalite score={92} />)
    expect((haut.firstElementChild as HTMLElement).className).toContain('bg-valide')
    const { container: moyen } = render(<BadgeLegalite score={65} />)
    expect((moyen.firstElementChild as HTMLElement).className).toContain('bg-surligneur')
    const { container: bas } = render(<BadgeLegalite score={30} />)
    expect((bas.firstElementChild as HTMLElement).className).toContain('bg-tampon')
  })

  it("borne le score affiché à l'intervalle 0-100", () => {
    render(<BadgeLegalite score={130} />)
    expect(screen.getByText('100/100')).toBeInTheDocument()
  })
})

describe('Courrier', () => {
  it("affiche l'expéditeur, l'objet surligné, le corps et les pièces jointes", () => {
    render(
      <Courrier
        expediteur="URSSAF — Direction du recouvrement"
        titre="Avis amiable avant contrôle"
        corps="Nous vous informons qu'un agent assermenté se présentera à votre siège social."
        enfants={<button type="button">Accuser réception</button>}
      />,
    )
    expect(screen.getByText('URSSAF — Direction du recouvrement')).toBeInTheDocument()
    const objet = screen.getByText('Avis amiable avant contrôle')
    expect(objet.className).toContain('surligne')
    expect(
      screen.getByText(/un agent assermenté se présentera à votre siège social/),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Accuser réception' })).toBeInTheDocument()
  })
})
