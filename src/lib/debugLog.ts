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
