import { beforeEach, vi } from 'vitest'

/** The stores read localStorage as they load, so it has to exist before them. */
const data = new Map<string, string>()
vi.stubGlobal('localStorage', {
  getItem: (k: string) => data.get(k) ?? null,
  setItem: (k: string, v: string) => { data.set(k, String(v)) },
  removeItem: (k: string) => { data.delete(k) },
  clear: () => data.clear(),
})

// Every test starts in the same shop, on the same day, with nothing saved.
const fixDate = () => {
  vi.useRealTimers() // otherwise a clock moved by the last test stays moved
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-10-15T12:00:00Z') })
}
fixDate() // for what a test file works out before its first test
beforeEach(() => {
  data.clear()
  vi.resetModules()
  fixDate()
})
