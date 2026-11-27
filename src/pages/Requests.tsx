import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { CheckCircle, Clock, XCircle } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { createRequest, fetchRequests, type RequestRecord } from '@/services/workflowService'
import { supabase } from '@/lib/supabase'

const STATUS_CONFIG = {
  pending:       { label: 'Pending review', icon: Clock,       color: 'text-paper-faint' },
  added:         { label: 'Added to library', icon: CheckCircle, color: 'text-sky' },
  not_available: { label: 'Not available',   icon: XCircle,    color: 'text-paper-faint' },
} satisfies Record<string, { label: string; icon: React.ElementType; color: string }>

function StatusBadge({ status }: { status: RequestRecord['status'] }) {
  const cfg = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending
  const Icon = cfg.icon
  return (
    <span className={`flex items-center gap-1 text-xs font-medium ${cfg.color}`}>
      <Icon className="size-3.5" />
      {cfg.label}
    </span>
  )
}

export function Requests() {
  const { user } = useAuth()
  const [items, setItems] = useState<RequestRecord[]>([])
  const [form, setForm] = useState({ resourceType: '', description: '', message: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState(false)
  const [loadError, setLoadError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!user || !supabase) return
    try {
      const data = await fetchRequests(supabase, user.id)
      setItems(data)
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Unable to load requests.')
    }
  }, [user])

  useEffect(() => { void load() }, [load])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !user) return
    setBusy(true)
    setError(null)
    setSuccess(false)
    if (form.resourceType.trim().length < 2) {
      setError('Enter a resource type (at least 2 characters).')
      setBusy(false)
      return
    }
    if (form.description.trim().length < 10) {
      setError('Describe what you need (at least 10 characters).')
      setBusy(false)
      return
    }
    try {
      await createRequest(supabase, user.id, form)
      setForm({ resourceType: '', description: '', message: '' })
      setSuccess(true)
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to submit request.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">

      {/* ── Submit form ── */}
      <Card interactive={false} className="p-5">
        <p className="text-xs font-semibold tracking-[0.16em] text-sky uppercase">Resource requests</p>
        <h1 className="mt-2 font-display text-2xl font-semibold text-paper">Need something?</h1>
        <p className="mt-1 text-sm text-paper-dim">
          Request notes, books, or papers. The admin will review and respond.
        </p>

        <form onSubmit={submit} className="mt-5 grid gap-3">
          <Input
            label="Resource type"
            value={form.resourceType}
            onChange={(e) => setForm({ ...form, resourceType: e.target.value })}
            placeholder="Notes, book, previous paper…"
            maxLength={80}
            required
          />
          <Textarea
            label="What do you need?"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Subject, topic, semester…"
            maxLength={1000}
            required
          />
          <Textarea
            label="Additional details (optional)"
            value={form.message}
            onChange={(e) => setForm({ ...form, message: e.target.value })}
            placeholder="Any extra context…"
            maxLength={500}
          />
          <Button type="submit" disabled={busy}>
            {busy ? 'Sending…' : 'Submit request'}
          </Button>
          {success && (
            <p className="rounded-lg border border-sky/30 bg-sky/8 px-3 py-2 text-sm text-sky" role="status">
              Request submitted! The admin will review it soon.
            </p>
          )}
          {error && (
            <p className="rounded-lg border border-sky/20 bg-sky/5 px-3 py-2 text-sm text-sky" role="alert">
              {error}
            </p>
          )}
        </form>
      </Card>

      {/* ── My requests ── */}
      <Card interactive={false} className="p-5">
        <h2 className="font-display text-lg font-semibold text-paper">Your requests</h2>
        <p className="mt-0.5 text-xs text-paper-faint">Only you can see these.</p>

        {loadError && (
          <p className="mt-4 text-sm text-paper-faint">{loadError}</p>
        )}

        {!loadError && items.length === 0 && (
          <p className="mt-5 text-sm text-paper-faint">No requests yet. Submit one on the left.</p>
        )}

        {items.length > 0 && (
          <ul className="mt-4 divide-y divide-white/8">
            {items.map((item) => (
              <li key={item.id} className="py-4 first:pt-0 last:pb-0">
                {/* Type + date */}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-sky capitalize">{item.resource_type}</span>
                  <span className="text-xs text-paper-faint">
                    {new Date(item.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </span>
                </div>

                {/* Description */}
                <p className="mt-1 text-sm text-paper line-clamp-2">{item.request_description}</p>

                {/* Status */}
                <div className="mt-2">
                  <StatusBadge status={item.status} />
                </div>

                {/* Admin reply — only shown if admin wrote one */}
                {item.admin_note && (
                  <div className="mt-2 rounded-lg bg-sky/8 border border-sky/20 px-3 py-2">
                    <p className="text-xs font-semibold text-sky mb-0.5">Admin reply</p>
                    <p className="text-xs text-paper-dim">{item.admin_note}</p>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
