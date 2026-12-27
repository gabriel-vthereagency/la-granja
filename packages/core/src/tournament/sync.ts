const TIMEOUT_MS = 10 * 1000

/** A fetch that gives up: on a dead connection a request can hang for minutes. */
export function fetchWithTimeout(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), TIMEOUT_MS)
  return fetch(input, { ...init, signal: controller.signal }).finally(() => clearTimeout(timeout))
}

/**
 * Runs a read one at a time, so an old answer never lands on top of a newer one.
 * Calls made while it runs share one more run, which starts after all of them.
 */
export function singleFlight<T>(task: () => Promise<T>): () => Promise<T> {
  let current: Promise<T> | null = null
  let next: Promise<T> | null = null

  const run = (): Promise<T> => {
    if (!current) {
      current = task().finally(() => {
        current = null
      })
      return current
    }
    const startNext = () => {
      next = null
      return run()
    }
    next ??= current.then(startNext, startNext)
    return next
  }
  return run
}

/**
 * Calls refresh when changes may have been missed: the connection came back, the
 * phone was unlocked and, just in case, every so often. Returns how to stop.
 */
export function keepFresh(refresh: () => void, everyMs: number): () => void {
  const handleVisible = () => {
    if (document.visibilityState === 'visible') refresh()
  }
  const interval = setInterval(refresh, everyMs)
  window.addEventListener('online', refresh)
  document.addEventListener('visibilitychange', handleVisible)
  return () => {
    clearInterval(interval)
    window.removeEventListener('online', refresh)
    document.removeEventListener('visibilitychange', handleVisible)
  }
}
