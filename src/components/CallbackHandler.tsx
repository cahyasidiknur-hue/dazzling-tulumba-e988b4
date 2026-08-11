import { useEffect } from 'react'
import { handleAuthCallback } from '@netlify/identity'

const AUTH_HASH_PATTERN =
  /^#(confirmation_token|recovery_token|invite_token|email_change_token|access_token)=/

export function CallbackHandler({ children }: { children: React.ReactNode }) {
  useEffect(() => {
    const hash = window.location.hash
    if (!AUTH_HASH_PATTERN.test(hash)) return

    let cancelled = false

    ;(async () => {
      try {
        const result = await handleAuthCallback()

        // Netlify Identity handles the recovery token. After it creates the
        // authenticated recovery session, send the browser to the dedicated
        // reset page where the user chooses the new password.
        if (!cancelled && hash.startsWith('#recovery_token=')) {
          window.location.replace('/reset-password')
          return
        }

        if (result) {
          window.history.replaceState({}, document.title, window.location.pathname + window.location.search)
        }
      } catch (error) {
        console.error('[Identity] Auth callback failed:', error)
        if (!cancelled && hash.startsWith('#recovery_token=')) {
          window.location.replace('/reset-password?error=recovery')
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  return <>{children}</>
}
