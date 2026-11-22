import { AnimatePresence, motion } from 'motion/react'
import { LogOut, Settings, ShieldCheck, User } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { useToast } from '@/hooks/useToast'
import { useAuth } from '@/features/auth/useAuth'
import { useIsSuperAdmin } from '@/features/admin/auth/useIsSuperAdmin'

export interface ProfileMenuProps {
  open: boolean
  onToggle: () => void
  onClose: () => void
}

export function ProfileMenu({ open, onToggle, onClose }: ProfileMenuProps) {
  const navigate = useNavigate()
  const { toast } = useToast()
  const { user, profile, signOut } = useAuth()
  const isSuperAdmin = useIsSuperAdmin()
  const displayName = profile?.full_name ?? user?.email ?? 'Student'
  const initials = displayName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join('') || 'S'

  function go(path: string) {
    onClose()
    navigate(path)
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        aria-label="Open profile menu"
        className="flex size-10 items-center justify-center rounded-full border border-ink-hairline bg-ink-raised text-xs font-semibold text-paper transition-colors hover:border-sky/50"
      >
        {initials}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -8, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.97 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-white/10 bg-ink-raised-2 shadow-[0_24px_60px_rgba(0,0,0,0.5)]"
          >
            <div className="border-b border-ink-hairline px-4 py-3.5">
              <p className="truncate text-sm font-semibold text-paper">{displayName}</p>
              <p className="truncate text-xs text-paper-faint">{user?.email}</p>
              <p className="mt-1 truncate text-[11px] text-paper-dim">
                {profile?.branch?.name ?? 'Profile setup required'}
                {profile?.semester?.number ? ` · Sem ${profile.semester.number}` : ''}
              </p>
            </div>

            {isSuperAdmin && (
              <div className="border-b border-ink-hairline p-1.5">
                <button
                  type="button"
                  onClick={() => go('/admin')}
                  className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-medium text-paper transition-colors hover:bg-white/7"
                >
                  <ShieldCheck className="size-4 shrink-0 text-sky" aria-hidden="true" />
                  Admin panel
                </button>
              </div>
            )}

            <div className="p-1.5">
              <Item icon={User} label="My profile" onClick={() => go('/app/profile')} />
              <Item icon={Settings} label="Settings" onClick={() => go('/app/settings')} />
              <Item
                icon={LogOut}
                label="Sign out"
                onClick={() => {
                  onClose()
                  void signOut()
                    .then(() => navigate('/login', { replace: true }))
                    .catch((error: unknown) =>
                      toast(error instanceof Error ? error.message : 'Unable to sign out.', 'error'),
                    )
                }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

function Item({ icon: Icon, label, onClick }: { icon: LucideIcon; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm text-paper-dim transition-colors hover:bg-white/7 hover:text-paper"
    >
      <Icon className="size-4" aria-hidden="true" />
      {label}
    </button>
  )
}
