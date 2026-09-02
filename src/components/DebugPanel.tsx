// #region agent log
// Temporary on-screen debug log viewer. Remove once the camera capture issue is resolved.
import { useEffect, useState } from 'react'
import { BUILD_ID, DEBUG_EVENT, DEBUG_STORE_KEY, readDebugEntries, type DebugEntry } from '../lib/debugLog'

const ENABLE_KEY = 'debug-8cc855-enabled'

export function isDebugPanelEnabled(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('debug') === '1') {
      sessionStorage.setItem(ENABLE_KEY, '1')
      return true
    }
    return sessionStorage.getItem(ENABLE_KEY) === '1'
  } catch {
    return false
  }
}

export function DebugPanel() {
  const [entries, setEntries] = useState<DebugEntry[]>(() => readDebugEntries())
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    function refresh() {
      setEntries(readDebugEntries())
    }
    window.addEventListener(DEBUG_EVENT, refresh)
    return () => window.removeEventListener(DEBUG_EVENT, refresh)
  }, [])

  async function copyAll() {
    const text = readDebugEntries()
      .map((e) => JSON.stringify(e))
      .join('\n')
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  function clearAll() {
    sessionStorage.removeItem(DEBUG_STORE_KEY)
    setEntries([])
  }

  const start = entries[0]?.timestamp ?? 0

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[60] pointer-events-none text-[10px] text-lime-300 font-mono"
      dir="ltr"
    >
      <div className="flex items-center gap-2 px-2 py-1 border-b border-lime-900 bg-black/90 pointer-events-auto">
        <button type="button" onClick={() => setOpen((v) => !v)} className="text-lime-200 underline">
          {open ? 'hide' : `show (${entries.length})`}
        </button>
        <span className="text-fuchsia-400 font-bold">{BUILD_ID}</span>
        <span className="text-lime-500">logs: {entries.length}</span>
        <button type="button" onClick={copyAll} className="ml-auto text-lime-200 underline">
          {copied ? 'copied!' : 'copy'}
        </button>
        <button type="button" onClick={clearAll} className="text-lime-200 underline">
          clear
        </button>
      </div>
      {open && (
        <div className="max-h-52 overflow-y-auto px-2 py-1 space-y-0.5 bg-black/90 pointer-events-auto">
          {entries.length === 0 && <p className="text-lime-600">no logs yet</p>}
          {entries.map((e, i) => (
            <p key={i} className="break-all leading-tight">
              <span className="text-lime-600">+{((e.timestamp - start) / 1000).toFixed(1)}s </span>
              <span className="text-amber-300">[{e.hypothesisId}] </span>
              {e.location.replace(/^.*?:/, '')} | {e.message} | {JSON.stringify(e.data)}
            </p>
          ))}
        </div>
      )}
    </div>
  )
}
// #endregion
