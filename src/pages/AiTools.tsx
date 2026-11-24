import { useEffect, useMemo, useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { AiHistoryPanel } from '@/components/ai/AiHistoryPanel'
import { AiToolWorkspace } from '@/components/ai/AiToolWorkspace'
import {
  AI_TOOLS,
  checkAiAvailability,
  deleteAiHistory,
  fetchAiHistory,
  generateAiText,
  renameAiHistory,
  type AiHistoryItem,
} from '@/services/aiService'
import { useAuth } from '@/features/auth/useAuth'
import { useToast } from '@/hooks/useToast'
import { supabase } from '@/lib/supabase'
import { extractPdfText } from '@/services/pdfText'

const GROUPS = ['Generate', 'Understand', 'Prepare'] as const

export function AiTools() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [toolId, setToolId] = useState(AI_TOOLS[0].id)
  const [input, setInput] = useState('')
  const [options, setOptions] = useState<Record<string, string>>(
    Object.fromEntries(AI_TOOLS[0].options.map((option) => [option.key, option.values[0]])),
  )
  const [sourceLanguage, setSourceLanguage] = useState('English')
  const [targetLanguage, setTargetLanguage] = useState('Hindi')
  const [pdfFileName, setPdfFileName] = useState('')
  const [answer, setAnswer] = useState('')
  const [provider, setProvider] = useState('')
  const [busy, setBusy] = useState(false)
  const [historyBusyId, setHistoryBusyId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const [history, setHistory] = useState<AiHistoryItem[]>([])
  const definition = useMemo(() => AI_TOOLS.find((item) => item.id === toolId) ?? AI_TOOLS[0], [toolId])

  useEffect(() => {
    let active = true
    if (!supabase || !user) return
    void Promise.all([checkAiAvailability(supabase), fetchAiHistory(supabase, user.id)])
      .then(([availability, items]) => {
        if (!active) return
        setReady(availability.ready)
        setHistory(items)
      })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : 'Unable to load AI tools.')
      })
    return () => { active = false }
  }, [user])

  function chooseTool(nextId: typeof toolId) {
    const next = AI_TOOLS.find((item) => item.id === nextId) ?? AI_TOOLS[0]
    setToolId(next.id)
    setOptions(Object.fromEntries(next.options.map((option) => [option.key, option.values[0]])))
    setInput('')
    setAnswer('')
    setProvider('')
    setPdfFileName('')
    setError(null)
  }

  async function handlePdfFile(file: File) {
    setError(null)
    setBusy(true)
    try {
      setInput(await extractPdfText(file))
      setPdfFileName(file.name)
      toast('PDF text extracted. Review it before generating a translation.', 'success')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to read this PDF.')
    } finally {
      setBusy(false)
    }
  }

  async function submit() {
    if (!supabase) {
      setError('AI tools need a connected account before they can run.')
      return
    }
    setBusy(true)
    setError(null)
    setAnswer('')
    try {
      const result = await generateAiText(supabase, {
        tool: definition.id,
        input: input.trim(),
        sourceLanguage,
        targetLanguage,
        options: { ...options, title: definition.name },
      })
      setAnswer(result.text)
      setProvider(result.provider)
      const items = await fetchAiHistory(supabase, user?.id ?? '')
      setHistory(items)
      toast('Result generated and saved to your private history.', 'success')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Unable to generate an answer.')
    } finally {
      setBusy(false)
    }
  }

  async function copyAnswer() {
    if (!answer) return
    try {
      await navigator.clipboard.writeText(answer)
      toast('Result copied to your clipboard.', 'success')
    } catch {
      toast('Copy was blocked by the browser. Select the result and copy it manually.', 'error')
    }
  }

  async function handleRename(id: string, title: string) {
    if (!supabase || !user) return
    setHistoryBusyId(id)
    try {
      await renameAiHistory(supabase, user.id, id, title)
      setHistory((items) => items.map((item) => item.id === id ? { ...item, title: title.trim() || 'AI result' } : item))
      toast('History title updated.', 'success')
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : 'Unable to rename history.', 'error')
    } finally {
      setHistoryBusyId(null)
    }
  }

  async function handleDelete(id: string) {
    if (!supabase || !user || !window.confirm('Delete this AI result from your private history?')) return
    setHistoryBusyId(id)
    try {
      await deleteAiHistory(supabase, user.id, id)
      setHistory((items) => items.filter((item) => item.id !== id))
      toast('AI result deleted.', 'success')
    } catch (reason) {
      toast(reason instanceof Error ? reason.message : 'Unable to delete history.', 'error')
    } finally {
      setHistoryBusyId(null)
    }
  }

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8">
      <header>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-xs font-semibold tracking-[0.16em] text-sky uppercase">AI study tools</p>
          <Badge tone={ready ? 'success' : 'warning'} dot>{ready ? 'Ready' : 'Needs configuration'}</Badge>
        </div>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-paper sm:text-4xl">Study with more clarity</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-paper-dim">
          Generate study material, understand difficult topics, prepare for exams, and translate your notes. Results are saved to your private history.
        </p>
      </header>

      <div className="grid gap-3">
        {GROUPS.map((group) => (
          <section key={group} aria-labelledby={`${group}-tools`}>
            <h2 id={`${group}-tools`} className="mb-2 text-xs font-semibold tracking-[0.14em] text-paper-faint uppercase">{group}</h2>
            <div className="flex gap-2 overflow-x-auto pb-2">
              {AI_TOOLS.filter((item) => item.group === group).map((item) => (
                <Button key={item.id} size="sm" variant={item.id === toolId ? 'primary' : 'secondary'} onClick={() => chooseTool(item.id)}>
                  {item.name}
                </Button>
              ))}
            </div>
          </section>
        ))}
      </div>

      <AiToolWorkspace
        definition={definition}
        values={options}
        input={input}
        sourceLanguage={sourceLanguage}
        targetLanguage={targetLanguage}
        answer={answer}
        provider={provider}
        busy={busy}
        ready={ready}
        error={error}
        onInput={setInput}
        onOption={(key, value) => setOptions((current) => ({ ...current, [key]: value }))}
        onSourceLanguage={setSourceLanguage}
        onTargetLanguage={setTargetLanguage}
        onPdfFile={(file) => void handlePdfFile(file)}
        pdfFileName={pdfFileName}
        onSubmit={() => void submit()}
        onCopy={() => void copyAnswer()}
      />

      <AiHistoryPanel items={history} busyId={historyBusyId} onRename={(id, title) => void handleRename(id, title)} onDelete={(id) => void handleDelete(id)} onOpen={(item) => { setAnswer(item.output_text ?? ''); setProvider(item.provider ?? '') }} />
      <p className="text-xs leading-5 text-paper-faint">AI output can contain mistakes. Review generated material against your course notes before submitting or studying from it.</p>
    </div>
  )
}
