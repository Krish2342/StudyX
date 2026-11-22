import type { SupabaseClient } from '@supabase/supabase-js'

export type AiTool = 'explain' | 'translate'

export interface AiRequest {
  tool: AiTool
  input: string
  sourceLanguage?: string
  targetLanguage?: string
}

export interface AiAvailability {
  /** Keyless public translation services are always reachable. */
  translate: boolean
  /** Explanations need a provider key configured on the edge function. */
  explain: boolean
}

const LANGUAGE_CODES: Record<string, string> = {
  English: 'en',
  Hindi: 'hi',
  Gujarati: 'gu',
  Marathi: 'mr',
  Bengali: 'bn',
}

/** Error codes the `ai-generate` function can return, in student language. */
const FUNCTION_MESSAGES: Record<string, string> = {
  AUTH_REQUIRED: 'Your session expired. Sign in again to use AI tools.',
  INVALID_INPUT: 'Enter at least 3 characters to continue.',
  INVALID_LANGUAGES: 'Choose two different languages to translate.',
  DAILY_LIMIT_REACHED: 'You have reached the 20-request daily limit. Try again tomorrow.',
  USAGE_NOT_AVAILABLE: 'Usage tracking is unavailable right now. Try again later.',
  PROVIDER_UNAVAILABLE: 'AI explanations are not available yet. They need an AI provider on the server.',
  FUNCTION_NOT_CONFIGURED: 'AI tools are not configured on the server yet.',
  HISTORY_WRITE_FAILED: 'The answer could not be saved. Try again.',
}

/** supabase-js returns this when the request never reached a function. */
const NOT_DEPLOYED_HINT = 'Failed to send a request to the Edge Function'

type FunctionErrorLike = { message: string; context?: unknown }

async function describeFunctionError(error: FunctionErrorLike): Promise<string> {
  if (error.message.includes(NOT_DEPLOYED_HINT)) {
    return 'AI tools are not reachable right now. Check your connection and try again.'
  }

  const context = error.context
  if (context && typeof (context as Response).json === 'function') {
    try {
      const body = (await (context as Response).clone().json()) as { error?: string }
      if (body?.error && FUNCTION_MESSAGES[body.error]) return FUNCTION_MESSAGES[body.error]
    } catch {
      // Empty or non-JSON body; fall through to the raw message.
    }
  }

  return error.message
}

/**
 * Translation is deliberately keyless.
 *
 * A translation service that needs no secret means nothing sensitive can leak
 * into the browser — there is no key to leak. The trade-off is quality and rate
 * limits, which is why the site's own API route is tried first and the public
 * service is only the fallback.
 */
async function translateText(
  text: string,
  sourceLanguage = 'English',
  targetLanguage = 'Hindi',
): Promise<{ text: string; provider: string }> {
  if (sourceLanguage === targetLanguage) {
    throw new Error('Choose two different languages to translate.')
  }

  const source = LANGUAGE_CODES[sourceLanguage] ?? 'auto'
  const target = LANGUAGE_CODES[targetLanguage] ?? 'hi'
  const normalise = (value: string) => value.trim().toLowerCase().replace(/\s+/g, ' ')

  /**
   * Some public services answer 200 with the input text unchanged when they
   * have no match. Showing that as a "translation" is worse than an error, so
   * an unchanged answer is treated as a failure and the next provider is tried.
   */
  const isUntranslated = (value: string) => normalise(value) === normalise(text)

  // 1. The site's own route (production only — `vite dev` does not serve /api).
  try {
    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, sourceLanguage, targetLanguage }),
    })
    if (response.ok) {
      const data = (await response.json()) as { text?: string; provider?: string }
      if (typeof data.text === 'string' && data.text.trim() && !isUntranslated(data.text)) {
        return { text: data.text.trim(), provider: data.provider ?? 'Google Translate' }
      }
    }
  } catch {
    // Route missing (local dev) or offline — try the public fallback.
  }

  // 2. Keyless public translation API.
  try {
    const url =
      'https://api.mymemory.translated.net/get' +
      `?q=${encodeURIComponent(text.slice(0, 500))}&langpair=${source}|${target}`
    const response = await fetch(url)
    if (response.ok) {
      const data = (await response.json()) as {
        responseData?: { translatedText?: string }
        matches?: Array<{ translation?: string }>
      }
      const candidates = [
        data.responseData?.translatedText,
        ...(data.matches ?? []).map((match) => match.translation),
      ]
      const translated = candidates.find(
        (value): value is string => typeof value === 'string' && Boolean(value.trim()) && !isUntranslated(value),
      )
      if (translated) return { text: translated.trim(), provider: 'Translation service' }
    }
  } catch {
    // Fall through to the error below.
  }

  throw new Error('Translation is unavailable right now. Please try again in a moment.')
}

export async function generateAiText(
  client: SupabaseClient | null,
  request: AiRequest,
): Promise<{ text: string; provider: string }> {
  if (request.tool === 'translate') {
    return translateText(request.input, request.sourceLanguage, request.targetLanguage)
  }

  if (!client) throw new Error('Sign in to use AI explanations.')

  const { data, error } = await client.functions.invoke<{
    text?: string
    provider?: string
    error?: string
  }>('ai-generate', { body: request })

  if (error) throw new Error(await describeFunctionError(error))

  if (!data?.text || !data.provider) {
    const code = data?.error
    throw new Error((code && FUNCTION_MESSAGES[code]) ?? 'The AI service returned no answer.')
  }

  return { text: data.text, provider: data.provider }
}

/**
 * Translation needs no configuration, so it is always available. Explanations
 * depend on the edge function reporting that a provider key exists. Any error
 * is reported as "not available" — never the optimistic answer.
 */
export async function checkAiAvailability(client: SupabaseClient | null): Promise<AiAvailability> {
  if (!client) return { translate: true, explain: false }

  try {
    const { data, error } = await client.functions.invoke<{ ready?: boolean }>('ai-generate', {
      method: 'GET',
    })
    return { translate: true, explain: !error && data?.ready === true }
  } catch {
    return { translate: true, explain: false }
  }
}
