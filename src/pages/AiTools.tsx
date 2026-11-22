import { useEffect, useState } from 'react'
import { ArrowRightLeft, Languages, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Textarea } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { useAuth } from '@/features/auth/useAuth'
import { checkAiAvailability, generateAiText, type AiAvailability, type AiTool } from '@/services/aiService'
import { supabase } from '@/lib/supabase'

export function AiTools() {
  const { user } = useAuth()
  const [tool, setTool] = useState<AiTool>('translate')
  const [input, setInput] = useState('')
  const [sourceLanguage, setSourceLanguage] = useState('English')
  const [targetLanguage, setTargetLanguage] = useState('Hindi')
  const [answer, setAnswer] = useState('')
  const [provider, setProvider] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [availability, setAvailability] = useState<AiAvailability | null>(null)

  useEffect(() => {
    let active = true
    void checkAiAvailability(supabase).then((next) => {
      if (active) setAvailability(next)
    })
    return () => {
      active = false
    }
  }, [user])

  // Translation runs on keyless public services, so it never depends on the
  // edge function. Explanations stay disabled until the server reports that a
  // provider is configured — no reason to let someone type and then fail.
  const explainReady = availability?.explain === true
  const explainBlocked = tool === 'explain' && availability !== null && !explainReady

  function handleSwapLanguages() {
    setSourceLanguage(targetLanguage)
    setTargetLanguage(sourceLanguage)
  }

  async function submit() {
    setBusy(true)
    setError(null)
    setAnswer('')
    try {
      const result = await generateAiText(supabase, {
        tool,
        input: input.trim(),
        sourceLanguage,
        targetLanguage,
      })
      setAnswer(result.text)
      setProvider(result.provider)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to generate an answer.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-8">
      <header>
        <p className="text-xs font-semibold tracking-[0.16em] text-sky uppercase">AI study tools</p>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-paper sm:text-4xl">
          Understand more, faster
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-paper-dim">
          Translate study material between Indian languages instantly, or get a focused explanation of an academic topic.
        </p>
      </header>

      <div className="grid gap-6 lg:grid-cols-[0.8fr_1.2fr]">
        <Card interactive={false} className="p-6">
          <div className="flex gap-2">
            <Button
              variant={tool === 'translate' ? 'primary' : 'secondary'}
              icon={<Languages className="size-4" />}
              onClick={() => {
                setTool('translate')
                setError(null)
              }}
            >
              Translate
            </Button>
            <Button
              variant={tool === 'explain' ? 'primary' : 'secondary'}
              icon={<Sparkles className="size-4" />}
              onClick={() => {
                setTool('explain')
                setError(null)
              }}
            >
              Explain
            </Button>
          </div>

          {explainBlocked && (
            <p className="mt-5 rounded-control border border-white/12 bg-white/4 px-4 py-3 text-sm leading-6 text-paper-dim">
              AI explanations are not available yet. They switch on automatically once an AI provider is connected to StudyX. Translation works now.
            </p>
          )}

          <div className="mt-6 grid gap-4">
            {tool === 'translate' && (
              <div className="flex items-center gap-2">
                <div className="flex-1">
                  <Select
                    label="From"
                    value={sourceLanguage}
                    onChange={setSourceLanguage}
                    options={LANGUAGE_OPTIONS}
                  />
                </div>
                <div className="pt-6">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="p-2.5"
                    aria-label="Swap source and target languages"
                    onClick={handleSwapLanguages}
                  >
                    <ArrowRightLeft className="size-4" />
                  </Button>
                </div>
                <div className="flex-1">
                  <Select
                    label="To"
                    value={targetLanguage}
                    onChange={setTargetLanguage}
                    options={LANGUAGE_OPTIONS}
                  />
                </div>
              </div>
            )}

            <Textarea
              label={tool === 'explain' ? 'What should StudyX explain?' : 'Text to translate'}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              maxLength={4000}
              placeholder={
                tool === 'explain'
                  ? 'Example: Explain deadlock in operating systems with real-world examples.'
                  : 'Type or paste the student text you want translated...'
              }
            />

            <p className="text-xs text-paper-faint">
              {input.length}/4000 characters
              {tool === 'explain' ? ' · 20 explanations per day' : ''}
            </p>

            <Button onClick={() => void submit()} disabled={busy || input.trim().length < 3 || explainBlocked}>
              {busy ? 'Working…' : tool === 'explain' ? 'Explain this topic' : 'Translate text'}
            </Button>

            {error && (
              <p className="rounded-xl border border-sky/30 bg-sky-wash px-4 py-3 text-sm text-sky" role="alert">
                {error}
              </p>
            )}
          </div>
        </Card>

        <Card interactive={false} className="min-h-72 p-6">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-xl font-semibold text-paper">Your answer</h2>
            {provider && <span className="text-xs text-paper-faint">Provider: {provider}</span>}
          </div>

          {answer ? (
            <div className="mt-5 whitespace-pre-wrap text-sm leading-7 text-paper-dim">{answer}</div>
          ) : (
            <p className="mt-5 text-sm leading-6 text-paper-faint">
              Your result will appear here after a successful request.
            </p>
          )}
        </Card>
      </div>
    </div>
  )
}

const LANGUAGE_OPTIONS = ['English', 'Hindi', 'Gujarati', 'Marathi', 'Bengali'].map((language) => ({
  value: language,
  label: language,
}))
