export type Entry = { at: number; value: string | number | boolean | null }
export type Log = Record<string, Entry>
export type Patch = Record<string, Entry["value"]>
export type Takes = Record<number, { line: string; score: number | "self" }>
export type Resume = { day: number; step: string; ids: string[]; time: number; takes?: Takes }

const keyPattern =
  /^(?:(?:done|traced|journal|hang|mission|spoken)\.\d{1,3}|(?:saved|card|paused)\.(?:\d{1,3}-[0-8]|[1-7]-9|[17]-10)|guided\.(?:[1-9]|1[0-2])|greeting\.(?:[1-6]|name|country|city|role|favorite|visit|reply(?:[89]|1[0-2])|language)|voice\.(?:\d|[1-9]\d|1\d\d)|active\.\d{4}-\d\d-\d\d|name|speed|reading|say|avatar|resume|next|mic|reminder|retention|roundSize|wordLanguage)$/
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
export const reviewLimit = (day: number) => (day <= 30 ? 9 : 15)
export function streak(log: Log, today: string) {
  let n = 0,
    day = log["active." + today]?.value ? today : offset(today, -1)
  while (log["active." + day]?.value) {
    n++
    day = offset(day, -1)
  }
  return n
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
      raw.ids.every(
        (i: unknown) => typeof i === "string" && /^(?:\d{1,3}-[0-8]|[1-7]-9|[17]-10)$/.test(i),
      ) &&
      (raw.takes === undefined ||
        (raw.takes &&
          typeof raw.takes === "object" &&
          Object.entries(raw.takes).every(
            ([key, t]) =>
              /^[0-2]$/.test(key) &&
              t &&
              typeof t === "object" &&
              "line" in t &&
              typeof t.line === "string" &&
              t.line.length <= 64 &&
              "score" in t &&
              (t.score === "self" ||
                (typeof t.score === "number" &&
                  Number.isInteger(t.score) &&
                  t.score >= 0 &&
                  t.score <= 100)),
          ))) &&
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
