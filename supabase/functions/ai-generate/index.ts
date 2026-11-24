import { createClient } from 'npm:@supabase/supabase-js@2.49.1'
import { corsHeadersFor, jsonResponse } from '../_shared/cors.ts'
import { generateText, providerConfigured } from '../_shared/providers.ts'

const maxInputCharacters = 4_000
const maxRequestsPerDay = 20
const allowedTools = new Set([
  'assignment',
  'exam_answer',
  'knowledge_answer',
  'explain',
  'translate',
  'pdf_translate',
  'quiz',
  'flashcards',
  'simple_explanation',
  'study_plan',
  'paper_prediction',
  'weak_topics',
  'summary',
  'question_generator',
])

function cleanText(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? value.trim().slice(0, maxLength) : ''
}

function cleanOptions(value: unknown): Record<string, string> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, item]) => typeof item === 'string')
      .map(([key, item]) => [key, cleanText(item, 120)]),
  )
}

function buildPrompt(
  tool: string,
  input: string,
  sourceLanguage: string,
  targetLanguage: string,
  options: Record<string, string>,
): string {
  const context = Object.entries(options)
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}: ${value}`)
    .join('\n')
  const details = context ? `\n\nAdditional requirements:\n${context}` : ''
  const prompts: Record<string, string> = {
    assignment: 'Write an original college assignment answer. Use clear headings, accurate reasoning, and a concise conclusion. Do not invent citations or claim access to uploaded sources.',
    exam_answer: 'Write an exam-ready answer for a college student. Match the requested marks and answer style, define important terms, and use numbered points where useful. Do not invent citations.',
    knowledge_answer: 'Give a thorough knowledge answer for a college student. Explain the concept, connect it to practical examples, and finish with key takeaways. Do not invent citations.',
    translate: `Translate the text from ${sourceLanguage} to ${targetLanguage}. Preserve meaning, formatting, and technical terms. Return only the translation.`,
    pdf_translate: `Translate the pasted PDF text from ${sourceLanguage} to ${targetLanguage}. Preserve headings and paragraph structure. Return only the translation.`,
    quiz: 'Create a useful practice quiz from the supplied topic. Return the requested number of questions, four options per multiple-choice question, the correct answer, and a one-sentence explanation.',
    flashcards: 'Create concise study flashcards from the supplied topic. Format each card as Question, Answer, and Memory tip. Avoid repeating cards.',
    simple_explanation: 'Explain the topic in very simple language without losing correctness. Use an everyday analogy, a short example, and three things to remember.',
    study_plan: 'Create a realistic study plan with sessions, topics, durations, revision checkpoints, and a final self-test. Respect the available time and goals in the requirements.',
    paper_prediction: 'Review the supplied previous-paper text and identify repeated themes, common question patterns, important topics, and lower-frequency topics. Clearly label this as study guidance, not a guarantee.',
    weak_topics: 'Identify likely weak topics from the supplied answers or self-assessment. Explain the evidence, rank the topics, and give a focused improvement action for each.',
    summary: 'Summarize the supplied study text with a short overview, key terms, important points, and a final revision checklist. Keep the original meaning.',
    question_generator: 'Generate useful practice questions from the supplied topic. Mix short-answer, conceptual, and application questions, and include an answer key when requested.',
  }
  return `${prompts[tool] ?? prompts.knowledge_answer}${details}\n\nStudent input:\n${input}`
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeadersFor(request) })

  // Availability is only exposed to signed-in users. This prevents an
  // unauthenticated caller from probing provider configuration.
  if (request.method === 'GET') {
    const authorization = request.headers.get('Authorization')
    if (!authorization?.startsWith('Bearer ')) {
      return jsonResponse({ error: 'AUTH_REQUIRED' }, request, 401)
    }
    const supabaseUrl = Deno.env.get('SUPABASE_URL')
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
    if (!supabaseUrl || !anonKey) {
      return jsonResponse({ error: 'FUNCTION_NOT_CONFIGURED' }, request, 500)
    }
    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    })
    const { data: userData, error: userError } = await userClient.auth.getUser()
    if (userError || !userData.user) {
      return jsonResponse({ error: 'AUTH_REQUIRED' }, request, 401)
    }
    return jsonResponse({ ready: providerConfigured() }, request)
  }

  if (request.method !== 'POST') return jsonResponse({ error: 'METHOD_NOT_ALLOWED' }, request, 405)

  const authorization = request.headers.get('Authorization')
  if (!authorization?.startsWith('Bearer ')) return jsonResponse({ error: 'AUTH_REQUIRED' }, request, 401)

  const supabaseUrl = Deno.env.get('SUPABASE_URL')
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY')
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'FUNCTION_NOT_CONFIGURED' }, request, 500)
  }

  const userClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false },
  })
  const { data: userData, error: userError } = await userClient.auth.getUser()
  if (userError || !userData.user) return jsonResponse({ error: 'AUTH_REQUIRED' }, request, 401)

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  })

  let payload: {
    tool?: unknown
    input?: unknown
    sourceLanguage?: unknown
    targetLanguage?: unknown
    options?: unknown
  }
  try {
    payload = await request.json()
  } catch {
    return jsonResponse({ error: 'INVALID_JSON' }, request, 400)
  }

  const tool = cleanText(payload.tool, 30)
  const input = cleanText(payload.input, maxInputCharacters)
  const sourceLanguage = cleanText(payload.sourceLanguage, 40)
  const targetLanguage = cleanText(payload.targetLanguage, 40)
  const options = cleanOptions(payload.options)
  if (!allowedTools.has(tool) || input.length < 3 || input.length > maxInputCharacters) {
    return jsonResponse({ error: 'INVALID_INPUT' }, request, 400)
  }
  if (tool === 'translate' && (!sourceLanguage || !targetLanguage || sourceLanguage === targetLanguage)) {
    return jsonResponse({ error: 'INVALID_LANGUAGES' }, request, 400)
  }

  // Check the provider before spending the user's daily quota, so a
  // misconfigured project never burns requests.
  if (!providerConfigured()) return jsonResponse({ error: 'PROVIDER_UNAVAILABLE' }, request, 503)

  const { error: usageError } = await userClient.rpc('consume_ai_request', {
    requested_characters: input.length,
    max_requests: maxRequestsPerDay,
    max_input_characters: maxInputCharacters,
  })
  if (usageError) {
    const status = usageError.message.includes('limit') ? 429 : 400
    return jsonResponse({ error: status === 429 ? 'DAILY_LIMIT_REACHED' : 'USAGE_NOT_AVAILABLE' }, request, status)
  }

  const prompt = buildPrompt(tool, input, sourceLanguage, targetLanguage, options)

  try {
    const result = await generateText(prompt)
    const { data: history, error: historyError } = await adminClient.from('ai_history').insert({
      user_id: userData.user.id,
      tool,
      title: options.title || null,
      input_text: input,
      output_text: result.text,
      source_language: sourceLanguage || null,
      target_language: targetLanguage || null,
      provider: result.provider,
      status: 'completed',
    }).select('id').single()
    if (historyError) return jsonResponse({ error: 'HISTORY_WRITE_FAILED' }, request, 500)
    return jsonResponse({ text: result.text, provider: result.provider, historyId: history?.id }, request)
  } catch {
    await adminClient.from('ai_history').insert({
      user_id: userData.user.id,
      tool,
      input_text: input,
      output_text: null,
      source_language: sourceLanguage || null,
      target_language: targetLanguage || null,
      provider: null,
      status: 'failed',
      error_code: 'PROVIDER_UNAVAILABLE',
    })
    return jsonResponse({ error: 'PROVIDER_UNAVAILABLE' }, request, 503)
  }
})
