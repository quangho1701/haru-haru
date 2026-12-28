"use client"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react"
import {
  type Log,
  type Patch,
  merge,
  validLog,
  ymd,
  daysCompleted,
  recommend,
} from "@/course/state"
import { buildDeck, type Deck } from "@/course/deck"
import { lineDay, type Line } from "@/course/model"

export type Tab = "today" | "course" | "review" | "practice" | "notebook"
export type Mode =
  | "lesson"
  | "listen"
  | "speak"
  | "live"
  | "sounds"
  | "hangul"
  | "chat"
  | "review"
  | "due"
  | "words"
  | "context"
  | "write"
  | "mission"
  | "shadow"
export type Run = { mode: Mode; day: number; ids?: string[]; seed: number }
export type Modal = "settings" | "progress" | "about" | "voice" | "chatgpt" | "reset" | null
export type Go = (mode: Mode, day?: number, ids?: string[], replace?: boolean) => void
type App = {
  log: Log
  update: (patch: Patch) => void
  today: string
  day: number
  finished: number[]
  due: string[]
  deck: Deck
  ready: boolean
  status: string
  stored: boolean
  tab: Tab
  select: (tab: Tab) => void
  run: Run | null
  go: Go
  back: () => void
  modal: Modal
  open: (m: Modal) => void
  notice: (s: string) => void
  active: string
  slowActive: boolean
  sequence: boolean
  heard: Set<string>
  play: (lines: Line | Line[], slow?: boolean, after?: () => void) => void
  stop: () => void
  reading: (line: Line) => boolean
  readSetting: string
  speed: number
  autoplay: boolean
  activity: (patch?: Patch) => void
}
const Context = createContext<App>(null!)
export const useHaru = () => useContext(Context)
const defaultTab: Tab = "today"
const tabs: Tab[] = ["today", "course", "review", "practice", "notebook"]
const modes: Mode[] = [
  "lesson",
  "listen",
  "speak",
  "live",
  "sounds",
  "hangul",
  "chat",
  "review",
  "due",
  "words",
  "context",
  "write",
  "mission",
  "shadow",
]
const validDay = (n: number) => Number.isInteger(n) && n > 0 && n <= 180
export default function HaruProvider({
  children,
  account,
}: {
  children: ReactNode
  account: string
}) {
  const storeKey = "haru.ko.v1." + account
  const [log, setLog] = useState<Log>({})
  const ref = useRef<Log>({})
  const [ready, setReady] = useState(false)
  const [now, setNow] = useState(() => new Date("2026-01-01T12:00:00").getTime())
  const [status, setStatus] = useState(account ? "Syncing…" : "On this device")
  const [stored, setStored] = useState(true)
  const [tab, setTab] = useState<Tab>(defaultTab)
  const [run, setRun] = useState<Run | null>(null)
  const [modal, open] = useState<Modal>(null)
  const [toast, show] = useState("")
  const [active, setActive] = useState("")
  const [slowActive, setSlowActive] = useState(false)
  const [sequence, playGroup] = useState(false)
  const [heard, setHeard] = useState<Set<string>>(() => new Set())
  const escapeTimer = useRef<number>(0)
  const timer = useRef<number>(0)
  const syncing = useRef(false)
  const needsSync = useRef(false)
  const audio = useRef<HTMLAudioElement | null>(null)
  const playToken = useRef(0)
  const notice = useCallback((msg: string) => {
    show(msg)
    window.clearTimeout(escapeTimer.current)
    escapeTimer.current = window.setTimeout(() => show(""), 3400)
  }, [])
  const persist = useCallback(
    (state: Log) => {
      setNow(Date.now())
      ref.current = state
      setLog(state)
      try {
        localStorage.setItem(storeKey, JSON.stringify(state))
        setStored(true)
      } catch {
        setStored(false)
      }
    },
    [storeKey],
  )
  const sync = useCallback(
    async function doSync() {
      if (!account) return
      if (syncing.current) {
        needsSync.current = true
        return
      }
      syncing.current = true
      setStatus("Syncing…")
      try {
        const save = Object.keys(ref.current).length > 0
        const body = save ? JSON.stringify(ref.current) : undefined
        const request = () =>
          fetch("/api/progress", {
            method: save ? "POST" : "GET",
            body,
            cache: "no-store",
            headers: save ? { "Content-Type": "application/json" } : {},
            keepalive: !!body && new TextEncoder().encode(body).length < 52000,
            signal: AbortSignal.timeout(15000),
          })
        let res = await request()
        if (!document.hidden && [409, 502, 503, 504].includes(res.status)) {
          await new Promise((resolve) => window.setTimeout(resolve, 650))
          res = await request()
        }
        if (!res.ok) throw Error("sync")
        const data = (await res.json()) as { state: unknown }
        if (!validLog(data.state)) throw Error("sync")
        persist(merge(ref.current, data.state))
        setStatus("Synced")
      } catch {
        setStatus("Sync pending")
      } finally {
        syncing.current = false
        if (needsSync.current) {
          needsSync.current = false
          void doSync()
        }
      }
    },
    [account, persist],
  )
  const update = useCallback(
    (patch: Patch) => {
      const next = { ...ref.current }
      let changed = false
      for (const [k, value] of Object.entries(patch)) {
        if (value === next[k]?.value) continue
        changed = true
        next[k] = { value, at: Math.max(Date.now(), (next[k]?.at || 0) + 1) }
      }
      if (!changed) return
      persist(next)
      window.clearTimeout(timer.current)
      if (account) timer.current = window.setTimeout(sync, 450)
    },
    [persist, sync, account],
  )
  const activity = useCallback(
    (extra: Patch = {}) => {
      const now = ymd()
      update({ ["active." + now]: true, ...extra })
    },
    [update],
  )
  const stop = useCallback(() => {
    playToken.current++
    if (audio.current) {
      const a = audio.current
      a.onended = a.onerror = null
      a.pause()
    }
    if (
      typeof speechSynthesis !== "undefined" &&
      (speechSynthesis.speaking || speechSynthesis.pending)
    )
      speechSynthesis.cancel()
    setActive("")
  }, [])
  const speed = Number(log.speed?.value) === 0.8 ? 0.8 : 1
  const play = useCallback(
    (entry: Line | Line[], slow = false, after?: () => void) => {
      stop()
      const lines = (typeof entry[0] === "string" ? [entry] : entry) as Line[]
      if (!lines.length) return
      setSlowActive(slow)
      playGroup(lines.length > 1)
      const token = playToken.current
      if (!audio.current) audio.current = new Audio()
      const sound = audio.current
      let i = 0
      const next = () => {
        if (token !== playToken.current) return
        if (i >= lines.length) {
          setActive("")
          after?.()
          return
        }
        const [id, ko] = lines[i++]
        setActive(id)
        const heardLine = () => {
          if (token !== playToken.current) return
          setHeard((prev) => (prev.has(id) ? prev : new Set(prev).add(id)))
          next()
        }
        let failed = false
        const fail = () => {
          if (playToken.current !== token) return
          setActive("")
          notice(
            id.startsWith("local-")
              ? "No Korean voice is available for this word. Choose a sample to hear it."
              : "Tap play to listen, or read the Korean line below.",
          )
        }
        const fallback = () => {
          if (token !== playToken.current || failed) return
          failed = true
          if (!("speechSynthesis" in window)) return fail()
          const v = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith("ko"))
          if (!v) return fail()
          const u = new SpeechSynthesisUtterance(ko)
          u.voice = v
          u.lang = "ko-KR"
          u.rate = slow ? 0.64 : speed * 0.91
          u.onend = heardLine
          u.onerror = fail
          speechSynthesis.speak(u)
        }
        if (id.startsWith("local-")) {
          fallback()
          return
        }
        sound.onerror = fallback
        sound.onended = heardLine
        sound.src = "/voices/" + encodeURIComponent(id) + ".mp3"
        sound.defaultPlaybackRate = slow ? 0.7 : speed
        sound.playbackRate = slow ? 0.7 : speed
        sound.preservesPitch = true
        sound.play().catch((e) => {
          if (e.name === "AbortError") return
          if (e.name === "NotAllowedError") return fail()
          fallback()
        })
      }
      next()
    },
    [stop, notice, speed],
  )
  const nav = useCallback(
    (to: Tab, session: Run | null, replace = false) => {
      stop()
      open(null)
      setTab(to)
      setRun(session)
      const hash = "#" + to + (session ? "/" + session.mode + "/" + session.day : "")
      const state = { haru: true, to, session }
      if (replace) window.history.replaceState(state, "", hash)
      else window.history.pushState(state, "", hash)
      window.scrollTo(0, 0)
    },
    [stop],
  )
  const select = useCallback((t: Tab) => nav(t, null), [nav])
  const back = useCallback(() => {
    if (modal) open(null)
    else if (run) nav(tab, null, true)
    else if (tab !== defaultTab) nav(defaultTab, null, true)
  }, [nav, tab, run, modal])
  const go = useCallback<Go>(
    (mode, day, ids, replace = false) => {
      const n =
        mode === "hangul"
          ? (((day ?? recommend(ref.current)) - 1) % 30) + 1
          : (day ?? recommend(ref.current))
      const seed = Math.max(Date.now(), (run?.seed ?? 0) + 1)
      nav(tab, { mode, day: validDay(n) ? n : 1, ids, seed }, replace || !!run)
    },
    [nav, run, tab],
  )
  useEffect(() => {
    const restore = () => {
      const [dest, mode, d] = location.hash.slice(1).split("/")
      const saved = history.state?.session as Run | undefined
      stop()
      open(null)
      setTab(tabs.includes(dest as Tab) ? (dest as Tab) : defaultTab)
      setRun(
        modes.includes(mode as Mode) && validDay(+d) && (mode !== "hangul" || Number(d) <= 30)
          ? {
              day: +d,
              mode: mode as Mode,
              seed: Date.now(),
              ids:
                saved?.day === +d && saved?.mode === mode && Array.isArray(saved.ids)
                  ? saved.ids
                  : undefined,
            }
          : null,
      )
    }
    const onKey = (e: StorageEvent) => {
      if (e.key !== storeKey || !e.newValue) return
      try {
        const other = JSON.parse(e.newValue)
        if (validLog(other)) {
          ref.current = merge(ref.current, other)
          setNow(Date.now())
          setLog(ref.current)
        }
      } catch {}
    }
    const wake = () => {
      setNow(Date.now())
      void sync()
    }
    const visibility = () => {
      if (document.hidden) {
        stop()
        window.clearTimeout(timer.current)
        void sync()
      } else wake()
    }
    window.addEventListener("storage", onKey)
    window.addEventListener("popstate", restore)
    window.addEventListener("online", wake)
    document.addEventListener("visibilitychange", visibility)
    // On a new device, give the private progress request a chance to restore
    // its bookmark before the learner can open a different lesson.
    let current = true
    let shown = false
    const showHome = () => {
      if (current && !shown) {
        shown = true
        setReady(true)
        restore()
      }
    }
    let deadline = 0
    queueMicrotask(() => {
      if (!current) return
      try {
        const initial = JSON.parse(localStorage.getItem(storeKey) ?? "{}")
        if (validLog(initial)) {
          ref.current = initial
          setLog(initial)
        }
      } catch {
        setStored(false)
      }
      setNow(Date.now())
      const fresh = account && !Object.keys(ref.current).length
      if (fresh) deadline = window.setTimeout(showHome, 3000)
      else showHome()
      void sync().finally(() => {
        if (fresh && current) {
          window.clearTimeout(deadline)
          showHome()
        }
      })
    })
    return () => {
      current = false
      window.clearTimeout(deadline)
      window.removeEventListener("storage", onKey)
      window.removeEventListener("popstate", restore)
      window.removeEventListener("online", wake)
      document.removeEventListener("visibilitychange", visibility)
      stop()
    }
  }, [storeKey, sync, stop, account])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector("dialog[open]"))
        back()
    }
    window.addEventListener("keydown", esc)
    return () => window.removeEventListener("keydown", esc)
  }, [back])
  const day = useMemo(() => recommend(log), [log])
  const finished = useMemo(() => daysCompleted(log), [log])
  const deck = useMemo(() => buildDeck(log, now), [log, now])
  const { today, due, nextTime } = deck
  useLayoutEffect(() => {
    if (!ready) return
    // Register the next tick before exposing the countdown. Count from the
    // displayed time so a slow render doesn't push a retry into the future.
    const midnight = new Date(now).setHours(24, 0, 0, 0)
    const deadline = Math.min(now + 60_000, midnight, nextTime)
    const delay = Math.min(60_000, Math.max(0, deadline - Date.now()))
    const wake = window.setTimeout(() => setNow(Date.now()), delay)
    return () => clearTimeout(wake)
  }, [now, nextTime, ready])
  const readSetting = String(log.reading?.value ?? "auto")
  const reading = (line: Line) =>
    readSetting === "on" || (readSetting === "auto" && lineDay(line[0]) <= 14)
  const autoplay = log.say?.value !== false
  return (
    <Context.Provider
      value={{
        log,
        update,
        today,
        day,
        finished,
        due,
        deck,
        ready,
        status,
        stored,
        tab,
        select,
        run,
        go,
        back,
        modal,
        open,
        notice,
        active,
        slowActive,
        sequence,
        heard,
        play,
        stop,
        reading,
        readSetting,
        speed,
        autoplay,
        activity,
      }}
    >
      {children}
      <div aria-live="polite" className={"toast" + (toast ? " show" : "")}>
        {toast}
      </div>
    </Context.Provider>
  )
}
