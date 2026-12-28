import assert from "node:assert/strict"
import { course } from "./load-course.mjs"

const { days, mainIds } = course("./model")
const { offset, reviewLimit, validLog } = course("./state")
const { schedule, dueDay, isDue } = course("./review")
const { buildDeck, interleave, planReview } = course("./deck")

// This is a workload stress test, not a model of an actual learner. The
// outcomes are prescribed; a different spacing policy cannot improve them.
// Each card sees the same sequence of scripted outcomes across policies.
function answer(id, attempt, seed) {
  if (!seed) return 3
  const [day, line] = id.split("-").map(Number)
  let x = (day * 10 + line) * 397 + 71 * attempt + seed * 100003
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  const n = ((x ^ (x >>> 16)) >>> 0) / 2 ** 32
  return n < 0.08 ? 1 : n < 0.2 ? 2 : n < 0.88 ? 3 : 4
}

function simulate({ retention = 90, seed = 0, balanced = true, vacation = false, capped = false }) {
  const log = { retention: { at: Date.now(), value: retention } }
  const loads = []
  let retries = 0,
    remaining = 0
  const firstDay = "2026-01-01"
  for (const [i, lesson] of days.entries()) {
    const day = offset(firstDay, i + (vacation && i >= 90 ? 7 : 0))
    const now = Date.parse(day + "T12:00:00")
    const deck = buildDeck(log, now)
    const group = capped ? deck.due.slice(0, reviewLimit(lesson.n)) : deck.due
    remaining = deck.due.length - group.length
    loads.push(group.length)
    for (const id of [...interleave(group), ...mainIds(lesson)]) {
      const previous = deck.cards[id]
      const grade = answer(id, previous?.reps ?? 0, seed)
      let next = balanced
        ? planReview(deck, id, grade, now)
        : schedule(previous, grade, now, retention)
      if (grade === 1) {
        // One successful ten-minute retry, tracked apart from the daily list.
        retries++
        deck.cards[id] = next
        next = balanced
          ? planReview(deck, id, 3, now + 600000)
          : schedule(next, 3, now + 600000, retention)
      }
      assert(!isDue(next.due, now))
      log["card." + id] = { at: Date.now(), value: JSON.stringify(next) }
      // The next grade sees previously committed dates, as it does in the UI.
      const due = dueDay(next.due)
      deck.dates[id] = due
      deck.load.set(due, (deck.load.get(due) ?? 0) + 1)
    }
    log["done." + lesson.n] = { at: Date.now(), value: day }
  }
  assert(validLog(log))
  const avg = (values) => Math.round((values.reduce((a, x) => a + x, 0) / values.length) * 10) / 10
  const over = loads.filter((n, i) => n > reviewLimit(i + 1)).length
  return {
    retention,
    balanced,
    seed,
    vacation,
    capped,
    mean: avg(loads),
    month6: avg(loads.slice(-30)),
    max: Math.max(...loads),
    p95: loads.toSorted((a, b) => a - b)[Math.ceil(0.95 * loads.length) - 1],
    over,
    retries,
    remaining,
  }
}

const rows = []
for (const balanced of [false, true]) {
  rows.push(simulate({ balanced }), simulate({ seed: 15, balanced }))
}
for (const retention of [87, 93]) rows.push(simulate({ seed: 15, retention }))
rows.push(simulate({ seed: 15, vacation: true }), simulate({ seed: 15, capped: true }))
console.table(rows)
console.log(
  "180 lessons per row. Seed 0 always uses Got it. Means, peaks and p95 exclude new phrases and short retries.",
)

// Out-of-sample comparison with different answer sequences. Report all
// seeds, even when a particular learner has a higher peak after balancing.
if (process.argv.includes("--compare")) {
  const seeds = Array.from({ length: 16 }, (_, i) => 1001 + i * 31)
  const runs = [false, true].map((balanced) => seeds.map((seed) => simulate({ balanced, seed })))
  console.table(
    seeds.map((seed, i) => ({
      seed,
      baselinePeak: runs[0][i].max,
      balancedPeak: runs[1][i].max,
      baselineP95: runs[0][i].p95,
      balancedP95: runs[1][i].p95,
    })),
  )
  console.table(
    runs.map((batch) => {
      const mean = (k) =>
        Number((batch.reduce((sum, row) => sum + row[k], 0) / batch.length).toFixed(2))
      return {
        balanced: batch[0].balanced,
        daily: mean("mean"),
        peak: mean("max"),
        p95: mean("p95"),
        aboveWarmup: mean("over"),
      }
    }),
  )
}
