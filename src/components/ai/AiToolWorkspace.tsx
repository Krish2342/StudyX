import { ArrowRightLeft, LoaderCircle, Sparkles } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Input'
import type { AiToolDefinition } from '@/services/aiService'

const LANGUAGE_OPTIONS = ['English', 'Hindi', 'Gujarati', 'Marathi', 'Bengali'].map((value) => ({ value, label: value }))

interface AiToolWorkspaceProps {
  definition: AiToolDefinition
  values: Record<string, string>
  input: string
  sourceLanguage: string
  targetLanguage: string
  answer: string
  provider: string
  busy: boolean
  ready: boolean
  error: string | null
  onInput: (value: string) => void
  onOption: (key: string, value: string) => void
  onSourceLanguage: (value: string) => void
  onTargetLanguage: (value: string) => void
  onPdfFile: (file: File) => void
  pdfFileName: string
  onSubmit: () => void
  onCopy: () => void
}

export function AiToolWorkspace({
  definition,
  values,
  input,
  sourceLanguage,
  targetLanguage,
  answer,
  provider,
  busy,
  ready,
  error,
  onInput,
  onOption,
  onSourceLanguage,
  onTargetLanguage,
  onPdfFile,
  pdfFileName,
  onSubmit,
  onCopy,
}: AiToolWorkspaceProps) {
  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)]">
      <Card interactive={false} className="p-6 sm:p-7">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-sky-wash text-sky">
            <Sparkles className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-xl font-semibold text-paper">{definition.name}</h2>
            <p className="mt-1 text-sm leading-6 text-paper-dim">{definition.description}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4">
          {definition.languages && (
            <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
              <Select label="From" value={sourceLanguage} onChange={onSourceLanguage} options={LANGUAGE_OPTIONS} />
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mb-0.5 p-2.5"
                aria-label="Swap source and target languages"
                onClick={() => {
                  onSourceLanguage(targetLanguage)
                  onTargetLanguage(sourceLanguage)
                }}
              >
                <ArrowRightLeft className="size-4" aria-hidden="true" />
              </Button>
              <Select label="To" value={targetLanguage} onChange={onTargetLanguage} options={LANGUAGE_OPTIONS} />
            </div>
          )}

          {definition.options.map((option) => (
            <Select
              key={option.key}
              label={option.label}
              value={values[option.key] ?? option.values[0]}
              onChange={(value) => onOption(option.key, value)}
              options={option.values.map((value) => ({ value, label: value }))}
            />
          ))}

          {definition.id === 'pdf_translate' && (
            <label className="flex cursor-pointer flex-col gap-1.5 rounded-control border border-dashed border-white/15 bg-white/3 p-4 text-sm text-paper-dim hover:border-sky/50">
              <span className="font-medium text-paper">Or choose a PDF file</span>
              <span className="text-xs text-paper-faint">PDF text is extracted in your browser. Maximum 10 MB.</span>
              <input
                type="file"
                accept="application/pdf,.pdf"
                className="mt-1 text-xs text-paper-faint file:mr-3 file:rounded-control file:border-0 file:bg-sky file:px-3 file:py-2 file:font-semibold file:text-ink"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) onPdfFile(file)
                }}
              />
              {pdfFileName && <span className="text-xs text-sky">{pdfFileName}</span>}
            </label>
          )}

          <Textarea
            label={definition.inputLabel}
            value={input}
            onChange={(event) => onInput(event.target.value)}
            maxLength={4000}
            placeholder={definition.placeholder}
          />
          <div className="flex items-center justify-between text-xs text-paper-faint">
            <span>Input is sent to the configured AI provider for this request.</span>
            <span className="tabular-nums">{input.length}/4000</span>
          </div>
          <Button
            fullWidth
            disabled={busy || !ready || input.trim().length < 3}
            onClick={onSubmit}
            icon={busy ? <LoaderCircle className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
          >
            {busy ? 'Generating…' : `Generate ${definition.name.toLowerCase()}`}
          </Button>
          {!ready && (
            <p className="text-xs leading-5 text-paper-faint">
              AI providers are not available. Configure a provider on the server before generating results.
            </p>
          )}
          {error && (
            <p className="rounded-xl border border-sky/30 bg-sky-wash px-4 py-3 text-sm leading-6 text-sky" role="alert">
              {error}
            </p>
          )}
        </div>
      </Card>

      <Card interactive={false} className="min-h-96 p-6 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-sky uppercase">Result</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-paper">Your study material</h2>
          </div>
          {provider && <span className="text-xs text-paper-faint">Provider: {provider}</span>}
        </div>
        {answer ? (
          <div className="mt-6">
            <div className="whitespace-pre-wrap text-sm leading-7 text-paper-dim">{answer}</div>
            <Button className="mt-6" variant="secondary" size="sm" onClick={onCopy}>
              Copy result
            </Button>
          </div>
        ) : (
          <p className="mt-6 rounded-xl border border-white/8 bg-white/3 p-5 text-sm leading-6 text-paper-faint">
            Your result will appear here after a successful request. Generated results are saved to your private AI history.
          </p>
        )}
      </Card>
    </div>
  )
}
