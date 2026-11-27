import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { MessageCircle, Users } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Input, Textarea } from '@/components/ui/Input'
import { useAuth } from '@/features/auth/useAuth'
import { supabase } from '@/lib/supabase'

interface Post {
  id: string
  title: string
  body: string
  created_at: string
  author?: { full_name: string | null } | null
  replies?: { id: string; body: string; author?: { full_name: string | null } | null }[]
}

async function fetchPosts(): Promise<Post[]> {
  if (!supabase) return []
  const { data, error } = await supabase
    .from('community_posts')
    .select('id, title, body, created_at, author:profiles(full_name), replies:community_replies(id, body, author:profiles(full_name))')
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw new Error(`Unable to load discussions: ${error.message}`)
  return (data ?? []) as unknown as Post[]
}

export function Community() {
  const { user } = useAuth()
  const [posts, setPosts] = useState<Post[]>([])
  const [form, setForm] = useState({ title: '', body: '' })
  const [reply, setReply] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [dbUnavailable, setDbUnavailable] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)

  async function load() {
    try {
      const data = await fetchPosts()
      setPosts(data)
      setDbUnavailable(false)
    } catch {
      // Community tables may not be migrated yet — show coming soon state
      setDbUnavailable(true)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!supabase || !user) return
    setError(null)
    if (form.title.trim().length < 5) { setError('Title must be at least 5 characters.'); return }
    if (form.body.trim().length < 10) { setError('Question must be at least 10 characters.'); return }
    setSubmitting(true)
    try {
      const { error: insertError } = await supabase
        .from('community_posts')
        .insert({ title: form.title.trim(), body: form.body.trim(), user_id: user.id })
      if (insertError) throw new Error(insertError.message)
      setForm({ title: '', body: '' })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to create discussion.')
    } finally {
      setSubmitting(false)
    }
  }

  async function addReply(postId: string) {
    if (!supabase || !user || !reply[postId]?.trim()) return
    try {
      const { error: insertError } = await supabase
        .from('community_replies')
        .insert({ post_id: postId, body: reply[postId].trim(), user_id: user.id })
      if (insertError) throw new Error(insertError.message)
      setReply({ ...reply, [postId]: '' })
      await load()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to post reply.')
    }
  }

  /* ── Coming soon state when DB tables are not ready ── */
  if (dbUnavailable) {
    return (
      <div className="flex flex-col items-center justify-center gap-6 py-24 text-center">
        <div className="rounded-2xl bg-white/5 p-5">
          <Users className="size-10 text-sky" />
        </div>
        <div>
          <h1 className="font-display text-3xl font-semibold text-paper">Community</h1>
          <p className="mt-3 max-w-sm text-sm leading-6 text-paper-dim">
            The community forum is coming soon. You'll be able to ask questions,
            share tips, and learn from other students at your college.
          </p>
        </div>
        <span className="rounded-full border border-sky/30 bg-sky/10 px-4 py-1.5 text-xs font-semibold tracking-wide text-sky uppercase">
          Coming soon
        </span>
      </div>
    )
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]">
      {/* Post form */}
      <Card interactive={false} className="p-6">
        <p className="text-xs font-semibold tracking-[0.16em] text-sky uppercase">Community</p>
        <h1 className="mt-3 font-display text-3xl font-semibold text-paper">Learn together</h1>
        <p className="mt-2 text-sm leading-6 text-paper-dim">
          Ask focused academic questions and help other students with useful replies.
        </p>
        <form onSubmit={submit} className="mt-6 grid gap-4">
          <Input
            label="Discussion title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            minLength={5}
            maxLength={160}
            required
          />
          <Textarea
            label="Question or context"
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
            minLength={10}
            maxLength={5000}
            required
          />
          <Button type="submit" disabled={submitting}>
            {submitting ? 'Posting…' : 'Start discussion'}
          </Button>
          {error && <p className="text-sm text-sky" role="alert">{error}</p>}
        </form>
      </Card>

      {/* Posts list */}
      <div className="grid gap-4">
        {loading ? (
          <Card interactive={false} className="p-8 text-center text-sm text-paper-faint">
            Loading discussions…
          </Card>
        ) : posts.length === 0 ? (
          <Card interactive={false} className="p-8 text-center text-sm text-paper-faint">
            No discussions yet. Start the first one!
          </Card>
        ) : posts.map((post) => (
          <Card key={post.id} interactive={false} className="p-5">
            <div className="flex items-start gap-3">
              <MessageCircle className="mt-1 size-5 text-sky" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 className="font-display text-xl font-semibold text-paper">{post.title}</h2>
                <p className="mt-1 text-xs text-paper-faint">
                  {post.author?.full_name ?? 'Student'} · {new Date(post.created_at).toLocaleDateString()}
                </p>
                <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-paper-dim">{post.body}</p>
                <div className="mt-5 grid gap-3">
                  {post.replies?.map((item) => (
                    <div key={item.id} className="rounded-xl bg-white/4 p-3">
                      <p className="text-xs text-paper-faint">{item.author?.full_name ?? 'Student'}</p>
                      <p className="mt-1 text-sm text-paper-dim">{item.body}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-4 flex gap-2">
                  <input
                    aria-label={`Reply to ${post.title}`}
                    value={reply[post.id] ?? ''}
                    onChange={(e) => setReply({ ...reply, [post.id]: e.target.value })}
                    placeholder="Write a helpful reply"
                    className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-white/4 px-3 text-sm text-paper placeholder:text-paper-faint focus:border-sky/70 focus:outline-none"
                  />
                  <Button size="sm" onClick={() => void addReply(post.id)}>Reply</Button>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
