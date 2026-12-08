import { useEffect, useState } from 'react'
import { retryAfter } from '../../../lib/errors'

export function useCooldown() {
  const [until, setUntil] = useState(0)
  const [remaining, setRemaining] = useState(0)

  useEffect(() => {
    if (!until) return
    const timer = window.setInterval(() => {
      const seconds = Math.max(0, Math.ceil((until - Date.now()) / 1000))
      setRemaining(seconds)
      if (!seconds) window.clearInterval(timer)
    }, 250)
    return () => window.clearInterval(timer)
  }, [until])

  return {
    remaining,
    registerError(error: unknown) {
      const delay = retryAfter(error)
      if (delay) {
        setUntil(Date.now() + delay * 1000)
        setRemaining(delay)
      }
    },
  }
}
