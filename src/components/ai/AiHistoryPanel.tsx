import { Check, Pencil, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import type { AiHistoryItem } from '@/services/aiService'

interface AiHistoryPanelProps {
  items: AiHistoryItem[]
  busyId: string | null
  onRename: (id: string, title: string) => void
  onDelete: (id: string) => void
  onOpen: (item: AiHistoryItem) => void
}

export function AiHistoryPanel({ items, busyId, onRename, onDelete, onOpen }: AiHistoryPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null)
  const [title, setTitle] = useState('')

  return (
    <Card interactive={false} className="p-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.16em] text-sky uppercase">Private history</p>
          <h2 className="mt-2 font-display text-xl font-semibold text-paper">Recent AI results</h2>
        </div>
        <span className="text-xs text-paper-faint">{items.length}/30</span>
      </div>
      {items.length ? (
        <div className="mt-5 divide-y divide-white/8">
          {items.map((item) => (
            <div key={item.id} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <button type="button" className="min-w-0 text-left hover:text-sky" onClick={() => onOpen(item)}>
                <span className="block truncate text-sm font-medium text-paper">{item.title || 'AI result'}</span>
                <span className="mt-1 block text-xs text-paper-faint">
                  {item.tool.replaceAll('_', ' ')} · {new Date(item.created_at).toLocaleDateString()}
                </span>
              </button>
              {editingId === item.id ? (
                <div className="flex items-center gap-1">
                  <input
                    autoFocus
                    value={title}
                    maxLength={80}
                    onChange={(event) => setTitle(event.target.value)}
                    className="h-9 w-40 rounded-control border border-white/12 bg-white/4 px-3 text-sm text-paper focus:border-sky/70 focus:outline-none"
                    aria-label="History title"
                  />
                  <Button size="sm" variant="ghost" aria-label="Save title" onClick={() => { onRename(item.id, title); setEditingId(null) }}>
                    <Check className="size-4" />
                  </Button>
                  <Button size="sm" variant="ghost" aria-label="Cancel rename" onClick={() => setEditingId(null)}>
                    <X className="size-4" />
                  </Button>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <Button size="sm" variant="ghost" aria-label={`Rename ${item.title || 'AI result'}`} onClick={() => { setEditingId(item.id); setTitle(item.title || '') }}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button size="sm" variant="ghost" aria-label={`Delete ${item.title || 'AI result'}`} disabled={busyId === item.id} onClick={() => onDelete(item.id)}>
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-5 rounded-xl border border-white/8 bg-white/3 p-5 text-sm text-paper-dim">
          Your completed AI results will appear here.
        </p>
      )}
    </Card>
  )
}
