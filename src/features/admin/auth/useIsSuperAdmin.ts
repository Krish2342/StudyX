import { useEffect, useState } from 'react'
import { useAuth } from '@/features/auth/useAuth'
import { supabase } from '@/lib/supabase'

/**
 * Asks the server whether the signed-in account holds the super_admin role.
 *
 * The answer comes from `public.is_super_admin()`, which reads the protected
 * `user_roles` table inside Postgres. It is never read from the session, user
 * metadata or localStorage — the browser can edit all three.
 *
 * Fails closed: no client, no user, or any error means "not an admin". This
 * only decides whether a shortcut is *shown*; the real boundary is RLS.
 */
export function useIsSuperAdmin(): boolean {
  const { user } = useAuth()
  const [verified, setVerified] = useState<{ userId: string; isAdmin: boolean } | null>(null)

  useEffect(() => {
    if (!supabase || !user) return

    const client = supabase
    const userId = user.id
    let active = true

    void client.rpc('is_super_admin').then(({ data, error }) => {
      if (!active) return
      setVerified({ userId, isAdmin: !error && data === true })
    })

    return () => {
      active = false
    }
  }, [user])

  // Tie the answer to the account that asked, so switching accounts can never
  // inherit the previous answer while the new request is in flight.
  if (!user || !verified) return false
  return verified.userId === user.id && verified.isAdmin
}
