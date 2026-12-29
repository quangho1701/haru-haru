import { days, byId, lineDay, type Line } from "./model"
import { isCard, lessonIds } from "./greeting-lines"
import { offset, ymd, type Entry, type Log } from "./state"
import {
  decodeReview,
  daysBetween,
  dueDay,
  historyAt,
  isDay,
  isDue,
  preferences,
  recallProbability,
  schedule,
  type Grade,
  type Due,
  type Review,
} from "./review"
import translations from "./vocabulary.vi.json"

export type Example = { line: Line; vi: string }
export type Word = { vi: string; examples: Example[]; ids: string[] }
export const words: Record<string, Word> = {}
const aliases: Record<string, string> = {}
const known = new Map<string, string>()
for (const [clip, [, vi, meaning]] of Object.entries(translations)) {
  const line = days[lineDay(clip) - 1].lines[7]
  const key = line[1] + "\n" + line[2]
  const id = known.get(key) ?? line[0]
  known.set(key, id)
  aliases[line[0]] = id
  const word = (words[id] ??= { vi, examples: [], ids: [] })
  word.ids.push(line[0])
  word.examples.push({ line: byId[clip], vi: meaning })
}

export const wordIds = Object.keys(words)
export const cardId = (id: string) => aliases[id] ?? id
export function uniqueCards(ids: string[]) {
  return [...new Set(ids.filter(isCard).map(cardId))]
}

// Progress updates replace only the changed entries. Reuse the other parsed
// cards when a single answer or notebook edit triggers a new render.
const decoded = new WeakMap<Entry, { value: Entry["value"]; card?: Review }>()
function read(entry?: Entry) {
  if (!entry) return
  const cached = decoded.get(entry)
  if (cached && cached.value === entry.value) return cached.card
  const card = decodeReview(entry.value)
  decoded.set(entry, { value: entry.value, card })
  return card
}

// Before the upgrade a bookmarked word could have been rated under either
// lesson's audio ID. Keep the most recently graded entry, without moving notes.
export function reviewKey(log: Log, id: string) {
  const aliases = words[cardId(id)]?.ids ?? [id]
  let key = "card." + aliases[0]
  for (const alias of aliases.slice(1)) {
    const other = "card." + alias
    if (read(log[other]) && (!read(log[key]) || log[other].at > log[key].at)) key = other
  }
  return key
}

function distinctScene(a: string, b: string) {
  const daysA = words[a]?.ids ?? [a]
  const daysB = words[b]?.ids ?? [b]
  return !daysA.some((x) => daysB.some((y) => lineDay(x) === lineDay(y)))
}

// Don't put a word next to the sentence that gives it away if another
// scene is available. Preserve urgency by searching only within this round.
export function interleave(ids: string[]) {
  const queue = uniqueCards(ids)
  for (let n = 1; n < queue.length; n++) {
    if (distinctScene(queue[n - 1], queue[n])) continue
    const different = queue.findIndex((id, i) => i > n && distinctScene(queue[n - 1], id))
    if (different > n) queue.splice(n, 0, ...queue.splice(different, 1))
  }
  return queue
}

export const newWordLimit = 3
export type Deck = ReturnType<typeof buildDeck>

// Keep a long interval close to the model's target. Within a narrow window,
// prefer quieter days, and separate related lines when possible. Ties keep
// the original date. No random jitter between previewing and tapping a grade.
export function planReview(deck: Deck, id: string, grade: Grade, now: number, retry = false) {
  const previous = deck.cards[id]
  const next = schedule(previous, grade, now, deck.retention, retry)
  if (next === previous || !previous || "level" in next || typeof next.due === "number") return next
  const gap = daysBetween(next.day, next.due)
  const radius = Math.min(7, Math.floor(gap / 10))
  if (!radius) return next
  const peers = new Set<string>()
  for (const source of words[id]?.ids ?? [id]) {
    for (const line of days[lineDay(source) - 1].lines) {
      const key = cardId(line[0])
      const due = deck.dates[key]
      if (key !== id && typeof due === "string") peers.add(due)
    }
  }
  const load = (day: string) => (deck.load.get(day) ?? 0) + (peers.has(day) ? 1 : 0)
  let best = next.due,
    cost = load(best)
  for (let n = 1; n <= radius; n++) {
    for (const shift of [n, -n]) {
      if (gap + shift > 365) continue
      const candidate = offset(next.due, shift)
      const score = load(candidate) + n * 0.75
      if (score < cost) {
        best = candidate
        cost = score
      }
    }
  }
  return { ...next, due: best }
}

export function buildDeck(log: Log, now: number) {
  const today = ymd(new Date(now))
  const prefs = preferences(log)
  const saved = new Set<string>()
  const paused = new Set<string>()
  const cards: Record<string, Review> = {}
  const available = new Map<string, string>()
  const learned: string[] = []
  const spoken = new Map<string, string>()
  for (const [key, entry] of Object.entries(log)) {
    if (!entry.value) continue
    if (key.startsWith("done.")) {
      const day = days[Number(key.slice(5)) - 1]
      if (!day || !isDay(entry.value)) continue
      const phrases = lessonIds(day, log)
      learned.push(...phrases)
      // A pronunciation score doesn't tell us whether the learner can recall
      // the line. Schedule a first retrieval without inventing an FSRS grade.
      const guided = log["guided." + day.n]?.value
      if (isDay(guided)) for (const key of phrases) spoken.set(key, offset(guided, 1))
      // The writing target was taught, not self-rated. Its first retrieval
      // belongs to a later day. No phantom successful review is recorded.
      const id = cardId(day.lines[7][0])
      const start = offset(entry.value, 1)
      if (!available.has(id) || start < available.get(id)!) available.set(id, start)
      continue
    }
    const raw = key.split(".")[1]
    if (!isCard(raw)) continue
    const id = cardId(raw)
    if (key.startsWith("saved.")) saved.add(id)
    if (key.startsWith("paused.")) paused.add(id)
    if (key.startsWith("card.")) {
      const card = read(log[reviewKey(log, id)])
      if (card) cards[id] = card
    }
  }

  const dates: Record<string, Due> = {}
  const tough = new Set<string>()
  let practiced = 0,
    right = 0,
    attempts = 0,
    introduced = 0
  for (const [id, c] of Object.entries(cards)) {
    if ("v" in c) {
      if (c.day === today) practiced++
      if (c.first === today && words[id]) introduced++
      const history = historyAt(c, today)
      // An immediate correction shouldn't remove a missed card from Tricky.
      if (c.grade <= 2 || /10*$/.test(history)) tough.add(id)
      for (const g of history) {
        if (g === "0") continue
        attempts++
        if (g !== "1") right++
      }
    }
    if (!paused.has(id)) dates[id] = c.due
  }

  for (const [id, date] of spoken) {
    if (!cards[id] && !paused.has(id)) dates[id] = date
  }

  // Spread a returning learner's ungraded vocabulary over multiple days.
  // Keep each day's first word with its lesson even during a long backfill.
  const waiting = [...available.entries()]
    .filter(([id]) => !cards[id] && !paused.has(id))
    .sort(([a, x], [b, y]) => y.localeCompare(x) || lineDay(a) - lineDay(b))
  const used = new Map([[today, introduced]])
  let nextFree = today
  for (const [id, first] of waiting) {
    let slot = first > today ? first : nextFree
    while ((used.get(slot) ?? 0) >= newWordLimit) slot = offset(slot, 1)
    if (first <= today) nextFree = slot
    dates[id] = slot
    used.set(slot, (used.get(slot) ?? 0) + 1)
  }

  const forecast = Array.from({ length: 7 }, (_, i) => ({ day: offset(today, i), count: 0 }))
  const load = new Map<string, number>()
  const ready: { id: string; rank: number; day: string; recall: number }[] = []
  let next: Due | undefined
  let nextTime = Infinity
  for (const [id, due] of Object.entries(dates)) {
    const day = dueDay(due)
    load.set(day, (load.get(day) ?? 0) + 1)
    const count = forecast[Math.max(0, daysBetween(today, day))]
    if (count) count.count++
    if (!isDue(due, now, today)) {
      const time = typeof due === "number" ? due : Date.parse(day + "T00:00:00")
      if (time < nextTime) {
        next = due
        nextTime = time
      }
      continue
    }
    const card = cards[id]
    ready.push({
      id,
      day,
      rank: !card ? 2 : typeof due === "number" ? 0 : 1,
      recall: card ? (recallProbability(card, now) ?? 0.9) : 1,
    })
  }
  ready.sort(
    (a, b) =>
      a.rank - b.rank ||
      a.day.localeCompare(b.day) ||
      a.recall - b.recall ||
      lineDay(a.id) - lineDay(b.id),
  )
  const due = ready.map((x) => x.id)
  const phrases = uniqueCards([...learned, ...saved, ...Object.keys(cards), ...paused])
    .filter((id) => !words[id])
    .sort((a, b) => lineDay(a) - lineDay(b))
  const fresh = wordIds.filter((id) => !cards[id] && !available.has(id) && !paused.has(id))
  return {
    ...prefs,
    now,
    today,
    cards,
    saved,
    paused,
    tough,
    practiced,
    attempts,
    right,
    dates,
    next,
    nextTime,
    due,
    fresh,
    phrases,
    forecast,
    load,
    introduced,
  }
}
