import { createContext, useCallback, useContext, useMemo, useState } from 'react'
import type { ReactNode } from 'react'
import { LoginRequired } from '../components/LoginRequired'
import type { LoginRequiredReason } from '../components/LoginRequired'

export interface LoginPromptOptions {
  /** Halaman tujuan setelah login (dibawa sebagai ?redirect=). */
  redirectTo?: string
  reason?: LoginRequiredReason
  /** Kalimat aksi, mis. "memesan produk". Default: "membuka halaman {nama}". */
  action?: string
}

interface LoginPromptState extends LoginPromptOptions {
  open: boolean
}

interface LoginPromptApi {
  /** Tampilkan pop-up "harus masuk" di atas halaman yang sedang dibuka. */
  requireLogin: (options?: LoginPromptOptions) => void
}

const LoginPromptContext = createContext<LoginPromptApi>({ requireLogin: () => undefined })

/** Satu pop-up "harus masuk" / "akses tidak tersedia" untuk seluruh aplikasi (dipasang di App, di atas semua rute). */
export function LoginPromptProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<LoginPromptState>({ open: false })

  const requireLogin = useCallback((options: LoginPromptOptions = {}) => {
    setState({ open: true, ...options })
  }, [])

  const close = useCallback(() => setState((current) => ({ ...current, open: false })), [])
  const api = useMemo(() => ({ requireLogin }), [requireLogin])

  return (
    <LoginPromptContext.Provider value={api}>
      {children}
      <LoginRequired
        open={state.open}
        onClose={close}
        reason={state.reason}
        redirectTo={state.redirectTo}
        action={state.action}
      />
    </LoginPromptContext.Provider>
  )
}

export function useLoginPrompt() {
  return useContext(LoginPromptContext)
}
