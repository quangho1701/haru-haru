import assert from "node:assert/strict"
import test from "node:test"
import { course } from "./load-course.mjs"
import { FSRS7Algorithm, FSRS7_MODEL_BOUNDS, FSRS7_DEFAULT_WEIGHTS } from "ts-fsrs/models/fsrs-7"

const { days, byId, lineDay } = course("./model")
const { validLog, merge, offset, ymd } = course("./state")
const {
  schedule,
  historyAt,
  grades,
  isDue,
  dueDay,
  daysBetween,
  intervalLabel,
  decodeReview,
  recallProbability,
  preferences,
} = course("./review")
const { words, wordIds, buildDeck, interleave, uniqueCards, cardId, reviewKey, planReview } =
  course("./deck")

const stamp = Date.now()
const entry = (value) => ({ at: stamp, value })
const encode = (card) => entry(JSON.stringify(card))
const time = (day) => Date.parse(day + "T12:00:00")
const today = "2026-02-20"
const start = time(today)
const minute = 60_000

test("180 exact Korean examples with 176 distinct vocabulary schedules", () => {
  assert.equal(wordIds.length, 176)
  assert.equal(new Set(wordIds.map((id) => byId[id].slice(1, 3).join("|"))).size, wordIds.length)
  const translations = course("./vocabulary.vi.json")
  assert.equal(Object.keys(translations).length, days.length)
  for (const day of days) {
    const [id, ko] = day.lines[7]
    const word = words[cardId(id)]
    const { line, vi } = word.examples.find((example) => lineDay(example.line[0]) === day.n)
    assert.notEqual(line[0], id)
    const pieces = line[1].split(ko)
    assert.equal(pieces.length, 2)
    assert.equal(pieces.join(ko), line[1])
    assert.deepEqual(translations[line[0]], [ko, word.vi, vi])
    assert.ok(vi && word.vi)
  }
  assert.equal(cardId("33-7"), "21-7")
  assert.deepEqual(uniqueCards(["8-7", "68-7", "200-0", "constructor", "1-1", "1-1"]), [
    "8-7",
    "1-1",
  ])
  assert.deepEqual(interleave(["1-7", "1-0", "2-5", "3-1"]), ["1-7", "2-5", "1-0", "3-1"])
  assert.deepEqual(interleave(["68-7", "68-0", "41-7"]), ["8-7", "41-7", "68-0"])
})

test("uses reference FSRS-7 memory states and actual elapsed time for late answers", () => {
  const ref = new FSRS7Algorithm(FSRS7_DEFAULT_WEIGHTS, FSRS7_MODEL_BOUNDS)
  const first = grades.map((g) => schedule(undefined, g, start))
  assert.deepEqual(
    first.map((c) => intervalLabel(c.due, start)),
    ["10 min", "Tomorrow", "3 days", "7 days"],
  )
  for (const card of first) {
    const { difficulty, stability, stabilityFast } = card
    assert.deepEqual({ difficulty, stability, stabilityFast }, ref.next_state(null, 0, card.grade))
    assert.deepEqual(decodeReview(encode(card).value), card)
    assert.equal(card.history, "0")
  }
  const familiar = first[2]
  const late = start + 12.5 * 86_400_000
  const next = schedule(familiar, 3, late)
  const expected = ref.next_state(familiar, 12.5, 3)
  assert.equal(next.stability, expected.stability)
  assert.equal(next.stabilityFast, expected.stabilityFast)
  assert.equal(next.difficulty, expected.difficulty)
  assert.equal(recallProbability(familiar, late), ref.curve(12.5, familiar).retrievability)
  const onTime = schedule(familiar, 3, time(familiar.due))
  assert.ok(next.stability > onTime.stability)
  assert.ok(schedule(familiar, 3, late, 87).due > schedule(familiar, 3, late, 93).due)
  assert.ok(schedule(familiar, 2, late).due < next.due)
  assert.ok(schedule(familiar, 4, late).due > next.due)
  assert.equal(schedule(familiar, 3, start + 100), familiar)
  assert.equal(schedule(familiar, 4, start - 10000), familiar)
  const earlyMiss = schedule(familiar, 1, start + 500)
  assert.equal(earlyMiss.due, start + 500 + 10 * minute)
  assert.equal(schedule(earlyMiss, 1, start + 1200).due, earlyMiss.due)
  assert.equal(schedule(earlyMiss, 3, start + 1200), earlyMiss)
  assert.equal(schedule(earlyMiss, 3, start + 1200, 90, true).reps, 3)
})

test("calendar days, leap day, minute retries and DST", () => {
  // Deleting TZ doesn't revert the runtime timezone in Node on Windows.
  const oldTZ = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone
  try {
    for (const tz of [
      "Asia/Ho_Chi_Minh",
      "America/New_York",
      "Europe/Berlin",
      "Pacific/Auckland",
    ]) {
      process.env.TZ = tz
      for (const day of ["2026-03-08", "2026-11-01", "2028-02-28", "2026-12-31"]) {
        const beforeMidnight = Date.parse(day + "T23:59:00")
        const retry = schedule(undefined, 1, beforeMidnight)
        assert.equal(dueDay(retry.due), offset(day, 1))
        assert.equal(isDue(retry.due, beforeMidnight + 10 * minute - 1), false)
        assert.equal(isDue(retry.due, beforeMidnight + 10 * minute), true)
        const a = schedule(undefined, 2, beforeMidnight)
        assert.equal(isDue(a.due, beforeMidnight), false)
        assert.equal(isDue(a.due, beforeMidnight + minute), true)
        assert.equal(daysBetween(day, offset(day, 3)), 3)
        assert.equal(ymd(new Date(time(day))), day)
      }
    }
    assert.equal(offset("2028-02-28", 1), "2028-02-29")
  } finally {
    process.env.TZ = oldTZ
  }
})
test("first delayed attempts only, no inflated accuracy after a retry or preview", () => {
  const first = schedule(undefined, 3, start)
  const again = schedule(first, 1, time(first.due))
  assert.equal(again.lapses, 1)
  assert.equal(again.history, "0001")
  const retry = schedule(again, 3, again.due)
  assert(buildDeck({ "card.1-7": encode(retry) }, retry.last).tough.has("1-7"))
  assert.equal(retry.lapses, 1)
  assert.equal(retry.history, again.history)
  const next = schedule(retry, 2, time(retry.due))
  const log = { "card.1-7": encode(next) }
  const deck = buildDeck(log, next.last)
  assert.equal(deck.attempts, 2)
  assert.equal(deck.right, 1)
  assert.equal(deck.practiced, 1)
  assert.ok(deck.tough.has("1-7"))
  assert.equal(historyAt(next, offset(next.day, 28)), "")
  assert.equal(buildDeck(log, time(offset(next.day, 28))).attempts, 0)
})

test("legacy intervals migrate on a grade, malformed records stay isolated", () => {
  for (const level of [0, 1, 2, 3, 4, 5, 6]) {
    const old = decodeReview(today + "/" + level)
    assert.deepEqual(old, { level, due: today })
    assert.equal(schedule(old, 3, time(offset(today, -1))), old)
    assert.equal(schedule(old, 1, start).due, start + 10 * minute)
    const next = schedule(old, 3, start)
    assert.equal(next.v, 7)
    assert.ok(daysBetween(today, next.due) >= [1, 4, 16, 48, 120, 180, 240][level])
    assert.equal(next.reps, 1)
    assert.equal(next.history, "0")
  }
  const valid = schedule(undefined, 3, start)
  for (const bad of [
    null,
    0,
    true,
    "",
    "2026-02-30/3",
    "2026-02-20/7",
    "2026-02-20/",
    "2026-02-20/1/junk",
    "{}",
    "{",
    ...[
      { difficulty: 999 },
      { stability: 0 },
      { stabilityFast: 5e6 },
      { day: "bad" },
      { last: -5 },
      { due: 1.2 },
      { grade: 0 },
      { history: "5" },
    ].map((item) => JSON.stringify({ ...valid, ...item })),
  ]) {
    assert.equal(decodeReview(bad), undefined)
  }
  const old = {
    "card.1-0": entry(today + "/0"),
    "card.2-5": entry("bad"),
    "card.190-0": entry(today + "/2"),
  }
  assert.deepEqual(buildDeck(old, start).due, ["1-0"])
  assert.deepEqual(
    preferences({ retention: entry(99), roundSize: entry(0), wordLanguage: entry(true) }),
    { retention: 90, roundSize: 10, vietnamese: false },
  )
})

test("per-field sync, duplicates, pausing, restoration and a bounded backup", () => {
  const a = {
    "card.8-7": entry(today + "/1"),
    "paused.8-7": entry(true),
    "saved.68-7": entry(true),
    "done.68": entry(offset(today, -2)),
    wordLanguage: entry("vi"),
  }
  const b = {
    "card.68-7": { at: stamp + 1, value: today + "/0" },
    "card.1-7": entry(today + "/0"),
    "journal.1": entry("가방"),
    retention: entry(90),
    roundSize: entry(5),
  }
  const log = merge(a, b)
  assert.ok(validLog(log))
  assert.deepEqual(merge(b, a), log)
  assert.equal(reviewKey(log, "8-7"), "card.68-7")
  assert.equal(
    reviewKey({ ...log, "card.8-7": { at: stamp + 2, value: "bad" } }, "8-7"),
    "card.68-7",
  )
  assert.deepEqual(buildDeck(log, start).due, ["1-7"])
  log["paused.8-7"] = entry(false)
  const deck = buildDeck(log, start)
  assert.deepEqual(deck.due.sort(), ["1-7", "8-7"])
  assert.ok(deck.saved.has("8-7"))
  assert.equal(deck.forecast[0].count, 2)
  assert.equal(deck.cards["8-7"].level, 0)
  const all = {}
  const heavy = encode({
    ...schedule(undefined, 3, start),
    history: "1234".repeat(7),
    reps: 1000,
    lapses: 800,
  })
  for (const id of Object.keys(byId)) {
    all["card." + id] = heavy
    all["saved." + id] = entry(true)
    all["paused." + id] = entry(true)
  }
  for (const d of days) {
    all["done." + d.n] = entry(today)
    all["journal." + d.n] = entry("한".repeat(1000))
  }
  assert.ok(validLog(all))
  assert.ok(Buffer.byteLength(JSON.stringify(all)) < 1450000)
})

test("lesson words join the next day, old lessons are staggered, retries and reviews come first", () => {
  const lesson = { "done.1": entry(today) }
  assert.deepEqual(buildDeck(lesson, start).due, [])
  assert.equal(buildDeck(lesson, start).next, offset(today, 1))
  assert.deepEqual(buildDeck(lesson, time(offset(today, 1))).due, ["1-7"])
  const log = Object.fromEntries(days.map((d) => ["done." + d.n, entry(offset(today, -d.n))]))
  const deck = buildDeck(log, start)
  assert.equal(deck.due.length, 3)
  assert.equal(Object.keys(deck.dates).length, 176)
  assert.ok(deck.forecast.every((x) => x.count === 3))
  for (const id of deck.due) log["card." + id] = encode(schedule(undefined, 3, start))
  assert.equal(buildDeck(log, start).due.length, 0)
  assert.equal(buildDeck(log, time(offset(today, 1))).due.length, 3)
  log["card.2-1"] = entry(today + "/3")
  log["card.1-1"] = entry(offset(today, -1) + "/1")
  log["card.4-5"] = encode(schedule(undefined, 1, start - 11 * minute))
  assert.deepEqual(buildDeck(log, start).due, ["4-5", "1-1", "2-1"])
})

test("load balancing keeps short gaps, avoids busy days and separates related cards in a tight window", () => {
  const log = { "card.1-7": entry(today + "/3") }
  const input = buildDeck(log, start)
  const target = schedule(input.cards["1-7"], 3, start)
  assert.deepEqual(planReview(input, "1-7", 3, start), target)
  input.dates["1-0"] = target.due
  assert.equal(planReview(input, "1-7", 3, start).due, offset(target.due, 1))
  input.load.set(offset(target.due, 1), 2)
  assert.equal(planReview(input, "1-7", 3, start).due, offset(target.due, -1))
  for (let n = -8; n <= 8; n++) input.load.set(offset(target.due, n), 9 - Math.abs(n))
  const shifted = planReview(input, "1-7", 3, start)
  assert.equal(Math.abs(daysBetween(shifted.due, target.due)), 4)
  assert.deepEqual(planReview(input, "1-7", 3, start), shifted)
  for (const grade of grades) {
    const first = schedule(undefined, grade, start)
    input.load.set(dueDay(first.due), 100)
    assert.deepEqual(planReview(input, "2-1", grade, start), first)
  }
  const max = buildDeck({ "card.1-7": entry(today + "/6") }, start)
  for (let n = 1; n <= 365; n++) max.load.set(offset(today, n), n)
  assert(daysBetween(today, planReview(max, "1-7", 4, start).due) <= 365)
})

test("the daily word budget considers voluntary study and never displaces a rated card", () => {
  const log = {
    "done.1": entry(offset(today, -2)),
    "done.2": entry(offset(today, -1)),
    "card.3-7": encode(schedule(undefined, 2, start)),
    "card.4-7": encode(schedule(undefined, 3, start)),
    "card.5-7": entry(today + "/0"),
  }
  const before = buildDeck(log, start)
  assert.deepEqual(before.due, ["5-7", "2-7"])
  assert.equal(before.introduced, 2)
  log["card.2-7"] = encode(schedule(undefined, 1, start))
  const later = buildDeck(log, start + 11 * minute)
  assert.deepEqual(later.due, ["2-7", "5-7"])
  assert.equal(later.dates["1-7"], offset(today, 1))
  assert.equal(later.introduced, 3)
})
