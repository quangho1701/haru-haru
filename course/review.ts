import {
  FSRS7Algorithm,
  FSRS7_DEFAULT_WEIGHTS,
  FSRS7_MODEL_BOUNDS,
  type FSRS7State,
} from "ts-fsrs/models/fsrs-7"
import { offset, ymd, type Log } from "./state"

// Keep FSRS math in the reference implementation. Haru owns calendar days,
// the short relearning step, interval limits and the order of a session.
const model = new FSRS7Algorithm(FSRS7_DEFAULT_WEIGHTS, FSRS7_MODEL_BOUNDS)
const legacyGaps = [1, 4, 16, 48, 120, 180, 240]
const DAY = 86_400_000
const RETRY = 10 * 60_000
export const grades = [1, 2, 3, 4] as const
export type Grade = (typeof grades)[number]
export const gradeNames = ["Again", "Hard", "Got it", "Easy"]
export const retentionOptions = [87, 90, 93] as const
export const roundSizes = [5, 10, 15] as const
export type Retention = (typeof retentionOptions)[number]
export function preferences(log: Log) {
  return {
    retention: retentionOptions.find((n) => log.retention?.value === n) ?? 90,
    roundSize: roundSizes.find((n) => log.roundSize?.value === n) ?? 10,
    vietnamese: log.wordLanguage?.value === "vi",
  }
}

// Date-only strings are local study days. Only a short retry is a precise
// instant, so a 23:59 miss can't become due a minute later at midnight.
export type Due = string | number
type Legacy = { due: string; level: number }
export type Card = FSRS7State & {
  v: 7
  due: Due
  last: number
  day: string
  first: string
  grade: Grade
  reps: number
  lapses: number
  // One digit per local day ending on 'day'. 0 = no eligible recall.
  history: string
}
export type Review = Legacy | Card

export function isDay(value: unknown): value is string {
  return (
    typeof value === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    ymd(new Date(value + "T12:00:00")) === value
  )
}

export function dueDay(due: Due) {
  return typeof due === "string" ? due : ymd(new Date(due))
}
export function isDue(due: Due, now: number, today = ymd(new Date(now))) {
  return typeof due === "string" ? due <= today : due <= now
}
// Subtract calendar labels in UTC to avoid 23/25-hour DST days.
export const daysBetween = (start: string, end: string) =>
  (Date.parse(end) - Date.parse(start)) / DAY

const timestamp = (n: number) => Number.isSafeInteger(n) && n > 0 && n < 253402300800000
const strength = (n: number) => Number.isFinite(n) && n >= 0.0001 && n <= 36500

// Upgrade on a real grade, never invent a series of past ratings or erase a
// learner's existing date. A damaged card must not hide the rest of the log.
export function decodeReview(raw: unknown): Review | undefined {
  if (typeof raw !== "string") return
  if (raw[0] !== "{") {
    const match = /^(\d{4}-\d\d-\d\d)\/([0-6])$/.exec(raw)
    if (match && isDay(match[1])) return { due: match[1], level: +match[2] }
    return
  }
  try {
    const c: Card = JSON.parse(raw)
    if (
      c.v === 7 &&
      strength(c.stability) &&
      strength(c.stabilityFast) &&
      Number.isFinite(c.difficulty) &&
      c.difficulty >= 1 &&
      c.difficulty <= 10 &&
      timestamp(c.last) &&
      isDay(c.day) &&
      isDay(c.first) &&
      (typeof c.due === "number" ? timestamp(c.due) : isDay(c.due)) &&
      grades.includes(c.grade) &&
      Number.isSafeInteger(c.reps) &&
      c.reps >= 1 &&
      Number.isSafeInteger(c.lapses) &&
      c.lapses >= 0 &&
      c.lapses <= c.reps &&
      typeof c.history === "string" &&
      /^[0-4]{1,28}$/.test(c.history)
    )
      return c
  } catch {
    /* Ignore just this card. */
  }
}

export function historyAt(card: Review | undefined, today: string) {
  if (!card || "level" in card) return ""
  const elapsed = Math.max(0, daysBetween(card.day, today))
  if (elapsed >= 28) return ""
  return (card.history + "0".repeat(elapsed)).slice(-28)
}

export function recallProbability(card: Review, now: number) {
  if ("level" in card) return undefined
  return model.curve(Math.max(0, now - card.last) / DAY, card).retrievability
}

// A familiar line can be rehearsed early without advancing its due date.
// Only a miss, or the one guided retry after a miss, overrides that rule.
export function schedule(
  previous: Review | undefined,
  grade: Grade,
  now: number,
  retention: Retention = 90,
  guidedRetry = false,
): Review {
  const today = ymd(new Date(now))
  const due = previous && isDue(previous.due, now, today)
  const old = previous && "level" in previous ? previous : undefined
  const memory = previous && "v" in previous ? previous : undefined
  const relearning = typeof previous?.due === "number"
  if (previous && !due && grade !== 1 && !(guidedRetry && relearning)) return previous

  const elapsed = memory ? Math.max(0, now - memory.last) / DAY : 0
  const state = model.next_state(memory ?? null, elapsed, grade)
  const delayed = memory && memory.day < today && due && !relearning
  let history = historyAt(memory, today) || "0"
  if (delayed) history = history.slice(0, -1) + grade

  let next: Due
  if (grade === 1) {
    next = now + RETRY
    if (previous && !due && relearning) next = Math.min(next, Number(previous.due))
  } else {
    const suggested = Math.round(model.next_interval(state, retention / 100))
    let interval = Math.max(1, Math.min(365, suggested))
    // A new Easy rating can otherwise defer a beginner's first check for
    // weeks. Give the model a second observation before allowing long gaps.
    if (!previous) interval = Math.min(interval, [0, 0, 1, 3, 7][grade])
    if (old) {
      // The old stage is evidence of a previous interval, not an FSRS state.
      const prior = legacyGaps[old.level]
      const carry = Math.round(prior * (grade === 2 ? 0.5 : grade === 3 ? 1 : 1.5))
      interval = Math.max(interval, Math.min(365, carry))
    }
    next = offset(today, interval)
  }
  return {
    v: 7,
    ...state,
    due: next,
    last: now,
    day: today,
    first: memory?.first ?? today,
    grade,
    reps: (memory?.reps ?? 0) + 1,
    lapses: (memory?.lapses ?? 0) + (delayed && grade === 1 ? 1 : 0),
    history,
  }
}

export function intervalLabel(due: Due, now: number, short = false) {
  if (typeof due === "number") {
    const minutes = Math.ceil((due - now) / 60000)
    return minutes <= 0 ? "Due now" : minutes + " min"
  }
  const days = daysBetween(ymd(new Date(now)), due)
  if (days <= 0) return "Due now"
  if (days === 1) return short ? "1 day" : "Tomorrow"
  return days + " days"
}

export function dueLabel(due: Due, now: number) {
  if (isDue(due, now)) return "Due now"
  if (typeof due === "number") return "In " + intervalLabel(due, now)
  const today = ymd(new Date(now))
  if (daysBetween(today, due) === 1) return "Tomorrow"
  return new Date(due + "T12:00:00").toLocaleDateString("en", {
    month: "short",
    day: "numeric",
    ...(today.slice(0, 4) !== due.slice(0, 4) && { year: "numeric" }),
  })
}
