import type { SupabaseClient } from '@supabase/supabase-js'

export type AiToolId =
  | 'assignment'
  | 'exam_answer'
  | 'knowledge_answer'
  | 'translate'
  | 'pdf_translate'
  | 'quiz'
  | 'flashcards'
  | 'simple_explanation'
  | 'study_plan'
  | 'paper_prediction'
  | 'weak_topics'
  | 'summary'
  | 'question_generator'

export interface AiToolDefinition {
  id: AiToolId
  name: string
  description: string
  inputLabel: string
  placeholder: string
  group: 'Generate' | 'Understand' | 'Prepare'
  languages?: boolean
  options: Array<{ key: string; label: string; values: string[] }>
}

export interface AiRequest {
  tool: AiToolId
  input: string
  sourceLanguage?: string
  targetLanguage?: string
  options?: Record<string, string>
}

export interface AiResult {
  text: string
  provider: string
  historyId?: string
}

export interface AiHistoryItem {
  id: string
  tool: AiToolId | 'explain'
  title: string | null
  input_text: string
  output_text: string | null
  source_language: string | null
  target_language: string | null
  provider: string | null
  status: 'completed' | 'failed'
  created_at: string
}

export interface AiAvailability {
  ready: boolean
}

export const AI_TOOLS: AiToolDefinition[] = [
  {
    id: 'assignment',
    name: 'Assignment generator',
    description: 'Turn a question and requirements into a structured assignment draft.',
    inputLabel: 'Assignment question or topic',
    placeholder: 'Explain deadlock in operating systems with an example and conclusion.',
    group: 'Generate',
    options: [
      { key: 'answerStyle', label: 'Answer style', values: ['Exam Ready', 'Knowledge'] },
      { key: 'marks', label: 'Marks', values: ['2', '4', '5', '7', '10'] },
    ],
  },
  {
    id: 'exam_answer',
    name: 'Exam-ready answer',
    description: 'Create a focused answer matched to marks and writing style.',
    inputLabel: 'Question',
    placeholder: 'What is normalization? Explain its types with examples.',
    group: 'Prepare',
    options: [
      { key: 'marks', label: 'Marks', values: ['2', '4', '5', '7', '10'] },
      { key: 'answerStyle', label: 'Answer style', values: ['Exam Ready', 'Knowledge'] },
    ],
  },
  {
    id: 'knowledge_answer',
    name: 'Knowledge answer',
    description: 'Understand a topic with context, examples, and key takeaways.',
    inputLabel: 'Topic or question',
    placeholder: 'How does the TCP three-way handshake work?',
    group: 'Understand',
    options: [],
  },
  {
    id: 'translate',
    name: 'Text translator',
    description: 'Translate study text while preserving technical meaning.',
    inputLabel: 'Text to translate',
    placeholder: 'Paste the study text you want to translate.',
    group: 'Understand',
    languages: true,
    options: [],
  },
  {
    id: 'pdf_translate',
    name: 'PDF text translator',
    description: 'Translate text copied from a PDF and preserve its structure.',
    inputLabel: 'Paste text copied from your PDF',
    placeholder: 'Copy the relevant PDF text here. PDF file parsing will be added separately.',
    group: 'Understand',
    languages: true,
    options: [],
  },
  {
    id: 'quiz',
    name: 'Quiz generator',
    description: 'Build a practice quiz with answers and explanations.',
    inputLabel: 'Topic or notes',
    placeholder: 'Generate a quiz about data structures and complexity.',
    group: 'Prepare',
    options: [
      { key: 'questionCount', label: 'Questions', values: ['5', '10', '15'] },
      { key: 'difficulty', label: 'Difficulty', values: ['Beginner', 'Intermediate', 'Advanced'] },
    ],
  },
  {
    id: 'flashcards',
    name: 'Flashcard generator',
    description: 'Create short question-and-answer cards for revision.',
    inputLabel: 'Topic or notes',
    placeholder: 'Create flashcards for the OSI model.',
    group: 'Prepare',
    options: [{ key: 'questionCount', label: 'Cards', values: ['5', '10', '15'] }],
  },
  {
    id: 'simple_explanation',
    name: 'Simple explanation',
    description: 'Break a difficult concept down into plain language.',
    inputLabel: 'Difficult concept',
    placeholder: 'Explain recursion like I am new to programming.',
    group: 'Understand',
    options: [],
  },
  {
    id: 'study_plan',
    name: 'Study plan',
    description: 'Create a realistic plan with revision and self-test checkpoints.',
    inputLabel: 'Goal, subjects, and available time',
    placeholder: 'I have 7 days for my DBMS exam and 2 hours each evening.',
    group: 'Prepare',
    options: [{ key: 'answerStyle', label: 'Plan style', values: ['Balanced', 'Exam intensive'] }],
  },
  {
    id: 'paper_prediction',
    name: 'Previous paper analysis',
    description: 'Find repeated themes and priority topics from past papers.',
    inputLabel: 'Paste previous-paper questions',
    placeholder: 'Paste questions from multiple years, one question per line.',
    group: 'Prepare',
    options: [],
  },
  {
    id: 'weak_topics',
    name: 'Weak topic detection',
    description: 'Use your answers or self-assessment to prioritize revision.',
    inputLabel: 'Topics and what you find difficult',
    placeholder: 'I can define joins but struggle with query optimization...',
    group: 'Prepare',
    options: [],
  },
  {
    id: 'summary',
    name: 'Summary generator',
    description: 'Convert long study text into a revision-friendly summary.',
    inputLabel: 'Study text',
    placeholder: 'Paste the chapter or notes you want summarized.',
    group: 'Understand',
    options: [],
  },
  {
    id: 'question_generator',
    name: 'Question generator',
    description: 'Create varied practice questions from your topic.',
    inputLabel: 'Topic or notes',
    placeholder: 'Create practice questions about computer networks.',
    group: 'Prepare',
    options: [
      { key: 'questionCount', label: 'Questions', values: ['5', '10', '15'] },
      { key: 'difficulty', label: 'Difficulty', values: ['Beginner', 'Intermediate', 'Advanced'] },
    ],
  },
]

const FUNCTION_MESSAGES: Record<string, string> = {
  AUTH_REQUIRED: 'Your session expired. Sign in again to use AI tools.',
  INVALID_INPUT: 'Enter at least 3 characters to continue.',
  INVALID_LANGUAGES: 'Choose two different languages to translate.',
  DAILY_LIMIT_REACHED: 'You have reached the 20-request daily limit. Try again tomorrow.',
  USAGE_NOT_AVAILABLE: 'Usage tracking is unavailable right now. Try again later.',
  PROVIDER_UNAVAILABLE: 'AI providers are not configured or available right now.',
  FUNCTION_NOT_CONFIGURED: 'AI tools are not configured on the server yet.',
  HISTORY_WRITE_FAILED: 'The answer was generated but could not be saved to history.',
}

type FunctionErrorLike = { message: string; context?: unknown }

async function describeFunctionError(error: FunctionErrorLike): Promise<string> {
  const context = error.context
  if (context && typeof (context as Response).json === 'function') {
    try {
      const body = (await (context as Response).clone().json()) as { error?: string }
      if (body?.error && FUNCTION_MESSAGES[body.error]) return FUNCTION_MESSAGES[body.error]
    } catch {
      // Keep the original error when the function did not return JSON.
    }
  }
  if (error.message.includes('Failed to send a request')) {
    return 'AI tools are not reachable right now. Check your connection and try again.'
  }
  return error.message
}

export async function generateAiText(
  client: SupabaseClient | null,
  request: AiRequest,
): Promise<AiResult> {
  if (!client) throw new Error('Sign in to use AI tools.')
  if (request.input.trim().length < 3) throw new Error('Enter at least 3 characters to continue.')

  const { data, error } = await client.functions.invoke<{
    text?: string
    provider?: string
    historyId?: string
    error?: string
  }>('ai-generate', { body: request })

  if (error) throw new Error(await describeFunctionError(error))
  if (!data?.text || !data.provider) {
    throw new Error((data?.error && FUNCTION_MESSAGES[data.error]) ?? 'The AI service returned no answer.')
  }
  return { text: data.text, provider: data.provider, historyId: data.historyId }
}

export async function checkAiAvailability(client: SupabaseClient | null): Promise<AiAvailability> {
  if (!client) return { ready: false }
  const { data, error } = await client.functions.invoke<{ ready?: boolean }>('ai-generate', { method: 'GET' })
  return { ready: !error && data?.ready === true }
}

export async function fetchAiHistory(client: SupabaseClient, userId: string): Promise<AiHistoryItem[]> {
  const { data, error } = await client
    .from('ai_history')
    .select('id, tool, title, input_text, output_text, source_language, target_language, provider, status, created_at')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(30)
  if (error) throw new Error(`Unable to load AI history: ${error.message}`)
  return (data ?? []) as AiHistoryItem[]
}

export async function renameAiHistory(client: SupabaseClient, userId: string, id: string, title: string): Promise<void> {
  const { error } = await client
    .from('ai_history')
    .update({ title: title.trim().slice(0, 80) || 'AI result' })
    .eq('id', id)
    .eq('user_id', userId)
  if (error) throw new Error(`Unable to rename AI history: ${error.message}`)
}

export async function deleteAiHistory(client: SupabaseClient, userId: string, id: string): Promise<void> {
  const { error } = await client.from('ai_history').delete().eq('id', id).eq('user_id', userId)
  if (error) throw new Error(`Unable to delete AI history: ${error.message}`)
}
