// Relevé de trésorerie — courbe des 12 derniers mois (tresoFin des rapports du moteur),
// imprimée sur papier quel que soit le mode (un relevé bancaire reste un document imprimé) :
// fond papier, encre pour les axes, bleu Marianne pour la courbe, repère zéro au rouge tampon.
// Animation Recharts désactivée d'office : le document arrive imprimé (et prefers-reduced-motion
// est ainsi respecté par construction).

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { RapportMensuel } from '../../engine/sim/state'
import { Carte } from '../composants/Carte'
import { FORMAT_EURO, FORMAT_EURO_COMPACT } from './formats'

// Palette de la charte (document imprimé — identique en mode papier et de nuit).
const ENCRE = '#1b1b22'
const MARIANNE = '#000091'
const TAMPON = '#e1000f'
const GRILLE = '#c9c7bd'

const NB_MOIS_AFFICHES = 12
const POLICE_CHIFFRES = "'IBM Plex Mono', ui-monospace, monospace"

export interface GraphiqueTresoProps {
  historique: RapportMensuel[]
}

export function GraphiqueTreso({ historique }: GraphiqueTresoProps) {
  const donnees = historique
    .slice(-NB_MOIS_AFFICHES)
    .map((rapport) => ({ mois: `M${rapport.mois}`, treso: rapport.tresoFin }))

  return (
    <Carte numero="CADRE 4" libelle="Relevé de trésorerie — 12 derniers mois" repliable>
      {donnees.length < 2 ? (
        <p className="text-sm opacity-75">
          Le relevé s'imprimera après deux mois d'exercice révolus. L'encre est commandée.
        </p>
      ) : (
        <figure className="border-2 border-trait bg-papier p-2 text-encre">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={donnees} margin={{ top: 8, right: 12, bottom: 4, left: 4 }}>
              <CartesianGrid stroke={GRILLE} strokeDasharray="4 4" />
              <XAxis
                dataKey="mois"
                stroke={ENCRE}
                tick={{ fill: ENCRE, fontSize: 11, fontFamily: POLICE_CHIFFRES }}
                tickLine={{ stroke: ENCRE }}
              />
              <YAxis
                stroke={ENCRE}
                width={64}
                tickFormatter={(valeur) => FORMAT_EURO_COMPACT.format(Number(valeur))}
                tick={{ fill: ENCRE, fontSize: 11, fontFamily: POLICE_CHIFFRES }}
                tickLine={{ stroke: ENCRE }}
              />
              <ReferenceLine y={0} stroke={TAMPON} strokeWidth={2} strokeDasharray="6 3" />
              <Tooltip
                formatter={(valeur) => [FORMAT_EURO.format(Number(valeur)), 'Trésorerie fin de mois']}
                labelFormatter={(label) => `Mois de jeu ${String(label).replace('M', '')}`}
                contentStyle={{
                  backgroundColor: '#ffffff',
                  border: `2px solid ${ENCRE}`,
                  color: ENCRE,
                  fontFamily: POLICE_CHIFFRES,
                  fontSize: 12,
                }}
              />
              <Line
                type="monotone"
                dataKey="treso"
                stroke={MARIANNE}
                strokeWidth={2.5}
                dot={{ r: 2.5, fill: MARIANNE, stroke: MARIANNE }}
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
          <figcaption className="libelle-cerfa mt-1 text-center text-xs opacity-75">
            Trésorerie en fin de mois — le pointillé rouge marque le zéro, frontière officielle
            de la sérénité.
          </figcaption>
        </figure>
      )}
    </Carte>
  )
}
