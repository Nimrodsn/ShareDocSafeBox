// #region agent log
// Temporary debug instrumentation. Remove once the camera capture issue is resolved.
const ENDPOINT = 'http://127.0.0.1:7555/ingest/24819420-bd93-438a-9938-7ef5fd500a8c'
const SESSION_ID = '8cc855'
export const DEBUG_STORE_KEY = 'debug-8cc855'
export const DEBUG_EVENT = 'debug-8cc855-entry'

export interface DebugEntry {
  sessionId: string
  runId: string
  hypothesisId: string
  location: string
  message: string
  data: Record<string, unknown>
  timestamp: number
}

export function readDebugEntries(): DebugEntry[] {
  try {
    return JSON.parse(sessionStorage.getItem(DEBUG_STORE_KEY) ?? '[]') as DebugEntry[]
  } catch {
    return []
  }
}

// Heartbeat detects a blocked main thread or a crashed/reloaded page: gaps larger
// than the interval mean JS stopped running. Timers are throttled while the page is
// hidden, so `hidden` is recorded to tell throttling apart from a real freeze.
const HEARTBEAT_MS = 2000

export function installGlobalDebugHooks(): void {
  let tick = 0
  let last = Date.now()
  setInterval(() => {
    const now = Date.now()
    const drift = now - last - HEARTBEAT_MS
    last = now
    tick += 1
    if (drift > 1000 || tick % 5 === 0) {
      debugLog('global:heartbeat', 'heartbeat', { tick, driftMs: drift, hidden: document.hidden }, 'F')
    }
  }, HEARTBEAT_MS)

  window.addEventListener('error', (e) => {
    debugLog(
      'global:error',
      'uncaught error',
      { message: e.message, source: e.filename ? e.filename.split('/').pop() : null, line: e.lineno },
      'G',
    )
  })

  window.addEventListener('unhandledrejection', (e) => {
    debugLog(
      'global:unhandledrejection',
      'unhandled promise rejection',
      { reason: e.reason instanceof Error ? e.reason.message : String(e.reason).slice(0, 200) },
      'G',
    )
  })

  // Tracks whether taps reach the app at all and which element receives them.
  // Deliberately records only element identity, never input values.
  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = e.target as HTMLElement | null
      const tag = el?.tagName ?? 'unknown'
      debugLog(
        'global:pointerdown',
        'tap reached the page',
        {
          tag,
          label: tag === 'BUTTON' ? (el?.textContent ?? '').trim().slice(0, 24) : null,
          inputType: tag === 'INPUT' ? el?.getAttribute('type') : null,
          topElement: (document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null)?.tagName ?? null,
        },
        'H',
      )
    },
    true,
  )
}

export function debugLog(
  location: string,
  message: string,
  data: Record<string, unknown>,
  hypothesisId: string,
  runId = 'run1',
): void {
  const payload: DebugEntry = {
    sessionId: SESSION_ID,
    runId,
    hypothesisId,
    location,
    message,
    data,
    timestamp: Date.now(),
  }

  console.log('[debug-8cc855]', location, message, data)

  try {
    const prev = readDebugEntries()
    prev.push(payload)
    sessionStorage.setItem(DEBUG_STORE_KEY, JSON.stringify(prev.slice(-300)))
    window.dispatchEvent(new CustomEvent(DEBUG_EVENT))
  } catch {
    // storage full or unavailable - ignore
  }

  // Only reachable when running against the local dev server; an HTTPS page cannot
  // call plain-http localhost, so skip it there and rely on the on-screen panel.
  const host = window.location.hostname
  if (host === 'localhost' || host === '127.0.0.1' || host === '[::1]') {
    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Debug-Session-Id': SESSION_ID },
      body: JSON.stringify(payload),
    }).catch(() => {})
  }
}
// #endregion
