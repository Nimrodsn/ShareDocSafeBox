import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
// #region agent log
import { debugLog } from '../debugLog'
// #endregion

const IDLE_TIMEOUT_SECONDS = 120

interface LockContextValue {
  unlocked: boolean
  unlock: () => void
  lock: () => void
  suspendLock: () => void
  resumeLock: () => void
}

const LockContext = createContext<LockContextValue | null>(null)

export function LockProvider({ children }: { children: ReactNode }) {
  const [unlocked, setUnlocked] = useState(false)
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const suspendLockRef = useRef(false)

  const lock = useCallback(() => setUnlocked(false), [])
  const unlock = useCallback(() => setUnlocked(true), [])
  const suspendLock = useCallback(() => {
    suspendLockRef.current = true
  }, [])
  const resumeLock = useCallback(() => {
    suspendLockRef.current = false
  }, [])

  useEffect(() => {
    function onVisibilityChange() {
      // #region agent log
      debugLog(
        'lockContext.tsx:onVisibilityChange',
        'visibility changed',
        { hidden: document.hidden, suspended: suspendLockRef.current, willLock: document.hidden && !suspendLockRef.current },
        'B',
      )
      // #endregion
      if (document.hidden && !suspendLockRef.current) lock()
    }
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => document.removeEventListener('visibilitychange', onVisibilityChange)
  }, [lock])

  useEffect(() => {
    if (!unlocked) return

    function resetTimer() {
      if (idleTimer.current) clearTimeout(idleTimer.current)
      idleTimer.current = setTimeout(() => {
        // #region agent log
        debugLog(
          'lockContext.tsx:idleTimer',
          'idle timeout fired - locking',
          { idleSeconds: IDLE_TIMEOUT_SECONDS, suspended: suspendLockRef.current, hidden: document.hidden },
          'A',
        )
        // #endregion
        lock()
      }, IDLE_TIMEOUT_SECONDS * 1000)
    }

    const events = ['pointerdown', 'keydown', 'touchstart'] as const
    events.forEach((ev) => window.addEventListener(ev, resetTimer))
    resetTimer()

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, resetTimer))
      if (idleTimer.current) clearTimeout(idleTimer.current)
    }
  }, [unlocked, lock])

  return (
    <LockContext.Provider value={{ unlocked, unlock, lock, suspendLock, resumeLock }}>{children}</LockContext.Provider>
  )
}

export function useLock(): LockContextValue {
  const ctx = useContext(LockContext)
  if (!ctx) throw new Error('useLock must be used within LockProvider')
  return ctx
}
