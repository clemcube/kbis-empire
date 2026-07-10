// P7 — Extraction du PREMIER objet JSON équilibré d'un texte (prose, clôtures ```json,
// squelette de format en fin de message…). Scan de profondeur d'accolades, chaînes et
// échappements respectés — partagé par l'orchestrateur (sorties LLM) et le fallback rules
// (lecture du contexte compact dans le message utilisateur).

export function extrairePremierObjetJSON(texte: string): unknown {
  const debut = texte.indexOf('{')
  if (debut === -1) throw new Error('IA : aucune structure JSON dans le texte')
  let profondeur = 0
  let enChaine = false
  let echappe = false
  for (let i = debut; i < texte.length; i++) {
    const caractere = texte[i]
    if (enChaine) {
      if (echappe) echappe = false
      else if (caractere === '\\') echappe = true
      else if (caractere === '"') enChaine = false
      continue
    }
    if (caractere === '"') enChaine = true
    else if (caractere === '{') profondeur++
    else if (caractere === '}') {
      profondeur--
      if (profondeur === 0) return JSON.parse(texte.slice(debut, i + 1))
    }
  }
  throw new Error('IA : objet JSON non terminé')
}
