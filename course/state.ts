export type Entry = { at: number; value: string | number | boolean | null }
export type Log = Record<string, Entry>
export type Patch = Record<string, Entry["value"]>
export type Review = { due: string; level: number }
export type Resume = { day: number; step: string; ids: string[]; time: number }

const keyPattern =
  /^(?:(?:done|traced|journal|hang|mission|spoken)\.\d{1,3}|(?:saved|card)\.\d{1,3}-[0-8]|active\.\d{4}-\d\d-\d\d|name|speed|reading|say|avatar|resume|next|mic|reminder)$/
export function validLog(data: unknown): data is Log {
  if (!data || typeof data !== "object" || Array.isArray(data)) return false
  const entries = Object.entries(data)
  return (
    entries.length <= 6000 &&
    entries.every(
      ([k, v]) =>
        keyPattern.test(k) &&
        v &&
        typeof v === "object" &&
        Object.keys(v).length === 2 &&
        Number.isSafeInteger(v.at) &&
        v.at > 0 &&
        v.at < Date.now() + 86400 * 30 * 1000 &&
        (v.value === null ||
          typeof v.value === "boolean" ||
          (typeof v.value === "number" && Number.isFinite(v.value)) ||
          (typeof v.value === "string" &&
            v.value.length <= (k.startsWith("journal.") ? 1000 : 400))),
    )
  )
}
// Each field has its own clock so finishing different days offline does not lose either lesson.
export function merge(a: Log, b: Log): Log {
  const result = { ...a }
  for (const [k, v] of Object.entries(b)) if (!result[k] || result[k].at < v.at) result[k] = v
  return result
}
export function ymd(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-")
}
export function offset(key: string, days: number) {
  const d = new Date(key + "T12:00:00")
  d.setDate(d.getDate() + days)
  return ymd(d)
}
// The 10-minute lesson has room for around two minutes of familiar material.
// At 3 new phrases a day this schedule produces 12 daily reviews by month six
// when the learner consistently rates all three phrases “Got it”.
export const gap = [1, 4, 16, 48, 120, 180, 240]
export const reviewLimit = (day: number) => (day <= 30 ? 9 : 15)
export function schedule(
  prev: Review | undefined,
  result: "again" | "good" | "easy",
  today: string,
): Review {
  // Optional practice on a card that isn't due should not keep pushing it away.
  if (prev && prev.due > today && result !== "again") return prev
  const level =
    result === "again"
      ? 0
      : Math.min(gap.length - 1, (prev?.level ?? -1) + (result === "easy" ? 2 : 1))
  return { level, due: offset(today, gap[level]) }
}
export function streak(log: Log, today: string) {
  let n = 0,
    day = log["active." + today]?.value ? today : offset(today, -1)
  while (log["active." + day]?.value) {
    n++
    day = offset(day, -1)
  }
  return n
}
export function readReview(log: Log, id: string): Review | undefined {
  const raw = log["card." + id]?.value
  if (typeof raw !== "string") return
  const [due, level] = raw.split("/")
  if (
    /^\d{4}-\d\d-\d\d$/.test(due) &&
    Number.isInteger(+level) &&
    +level >= 0 &&
    +level < gap.length
  )
    return { due, level: +level }
}
export function dueCards(log: Log, today: string) {
  return Object.keys(log)
    .filter((k) => k.startsWith("card."))
    .map((k) => k.slice(5))
    .filter((k) => (readReview(log, k)?.due ?? "z") <= today)
    .sort(
      (a, b) =>
        readReview(log, a)!.due.localeCompare(readReview(log, b)!.due) ||
        readReview(log, a)!.level - readReview(log, b)!.level ||
        a.localeCompare(b),
    )
}
export function getResume(log: Log): Resume | undefined {
  try {
    const raw = JSON.parse(String(log.resume?.value))
    if (
      raw &&
      Number.isInteger(raw.day) &&
      raw.day >= 1 &&
      raw.day <= 180 &&
      typeof raw.step === "string" &&
      Array.isArray(raw.ids) &&
      raw.ids.length <= 20 &&
      raw.ids.every((i: unknown) => typeof i === "string" && /^\d{1,3}-[0-8]$/.test(i)) &&
      Number.isSafeInteger(raw.time) &&
      raw.time >= 0
    )
      return raw
  } catch {}
}
export function daysCompleted(log: Log) {
  return Object.keys(log)
    .filter((k) => k.startsWith("done.") && log[k].value)
    .map((k) => Number(k.slice(5)))
    .filter((x) => x >= 1 && x <= 180)
    .sort((a, b) => a - b)
}
export function recommend(log: Log) {
  const resume = getResume(log)
  if (resume) return resume.day
  const next = Number(log.next?.value)
  if (Number.isInteger(next) && next >= 1 && next <= 180 && !log["done." + next]?.value) return next
  for (let i = 1; i <= 180; i++) if (!log["done." + i]?.value) return i
  return 180
}
