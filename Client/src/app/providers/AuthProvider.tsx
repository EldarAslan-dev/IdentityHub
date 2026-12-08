import { useEffect, type PropsWithChildren } from 'react'
import { session } from '../../features/auth/hooks/session'

export function AuthProvider({ children }: PropsWithChildren) {
  useEffect(() => { void session.bootstrap() }, [])
  return children
}
