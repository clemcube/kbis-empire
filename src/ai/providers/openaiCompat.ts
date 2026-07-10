// P7 — Aide partagée pour les APIs au format « chat completions » compatible OpenAI
// (Groq, OpenRouter). Fetch simple, zéro dépendance ; fetchImpl injectable pour des tests
// SANS réseau. Aucune clé en dur nulle part (R4) : elle arrive en paramètre.

import type { ChatMsg, ChatOpts } from '../provider'

interface ReponseChatCompletions {
  choices?: { message?: { content?: unknown } }[]
}

export async function chatFormatOpenAI(input: {
  url: string
  entetes: Record<string, string>
  modele: string
  msgs: ChatMsg[]
  opts?: ChatOpts
  fetchImpl: typeof fetch
  nomProvider: string
}): Promise<string> {
  const { url, entetes, modele, msgs, opts, fetchImpl, nomProvider } = input
  const reponse = await fetchImpl(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...entetes },
    body: JSON.stringify({
      model: modele,
      messages: msgs,
      ...(opts?.maxTokens !== undefined ? { max_tokens: opts.maxTokens } : {}),
      ...(opts?.temperature !== undefined ? { temperature: opts.temperature } : {}),
      ...(opts?.json === true ? { response_format: { type: 'json_object' } } : {}),
    }),
  })
  if (!reponse.ok) throw new Error(`${nomProvider} : HTTP ${reponse.status}`)
  const corps = (await reponse.json()) as ReponseChatCompletions
  const texte = corps.choices?.[0]?.message?.content
  if (typeof texte !== 'string' || texte.length === 0) {
    throw new Error(`${nomProvider} : réponse sans contenu`)
  }
  return texte
}
