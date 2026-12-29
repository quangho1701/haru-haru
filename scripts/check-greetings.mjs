import { test } from "node:test"
import assert from "node:assert/strict"
import { statSync } from "node:fs"
import { join } from "node:path"
import { course, root } from "./load-course.mjs"

const { days, byId, normalize } = course("./model")
const { validLog, getResume } = course("./state")
const { buildDeck } = course("./deck")
const { reference } = course("./speech")
const { respond } = course("./dialogue")
const { greetingLesson, explainGreeting } = course("./greetings")
const {
  choices,
  finalSound,
  ending,
  selected,
  statement,
  personalReply,
  fragment,
  greetingAudio,
  lessonCall,
  lessonIds,
  cardLine,
  findChoice,
  customStatement,
  customWord,
  translation,
} = course("./greeting-lines")
const at = Date.now()
const logOf = (data) =>
  Object.fromEntries(Object.entries(data).map(([k, value]) => [k, { value, at }]))
test("the first meeting and favorite follow the workshop word order in both languages", () => {
  const [hello, intro, ask] = greetingLesson(1, {})
  assert.equal(hello.parts.length, 1)
  assert.equal(hello.parts[0].sound[1], "안녕하세요")
  assert.match(hello.meaning[0][0][1], /polite/)
  assert.deepEqual(
    intro.parts.map((p) => p.sound[1]),
    ["저는", "꽝", "입니다"],
  )
  assert.deepEqual(
    intro.teach.map((n) => intro.parts[n].sound[1]),
    ["저는", "입니다", "꽝"],
  )
  assert.deepEqual(intro.meaning[0], [
    [0, "I"],
    [2, "am"],
    [1, "Quang."],
  ])
  assert.deepEqual(intro.meaning[1], [
    [0, "Tôi"],
    [2, "là"],
    [1, "Quang."],
  ])
  assert.deepEqual(
    intro.parts.map((p) => p.ink),
    [0, 1, 2],
  )
  assert.equal(intro.line[1], "저는 꽝입니다.")
  assert.deepEqual(
    ask.parts.map((p) => p.sound[1]),
    ["이름이", "어떻게", "되세요"],
  )
  assert.deepEqual(ask.meaning[0], [
    [2, "May I ask"],
    [0, "your name?"],
  ])
  assert.equal(ask.parts[1].ink, ask.parts[2].ink)
  const [bts] = greetingLesson(7, {})
  assert.equal(bts.line[1], "저는 비티에스 좋아해요.")
  assert.deepEqual(bts.meaning[0], [
    [0, "I"],
    [2, "like"],
    [1, "BTS."],
  ])
  assert.deepEqual(
    bts.teach.map((n) => bts.parts[n].sound[1]),
    ["저는", "좋아해요", "비티에스"],
  )
  const [coffee] = greetingLesson(7, logOf({ "greeting.favorite": "커피" }))
  assert.equal(coffee.line[1], "저는 커피 좋아해요.")
  assert.equal(coffee.meaning[1].map((x) => x[1]).join(" "), "Tôi thích cà phê.")
  for (const d of days) assert.equal(greetingLesson(d.n, {}).length, d.n <= 12 ? 3 : 0)
})
test("Quang, alternate spellings and custom names work in the lesson, conversation and recall", () => {
  assert.equal(findChoice("name", "QUANG").ko, "꽝")
  assert.equal(findChoice("name", "gwang").ko, "광")
  assert.equal(findChoice("city", "Đà Nẵng").ko, "다낭")
  assert.equal(findChoice("country", "Viet Nam").ko, "베트남")
  assert.equal(findChoice("name", "a name?"), undefined)
  assert.equal(finalSound("꽝"), "ㅇ")
  assert.equal(finalSound("민지"), "")
  for (const [name, end] of [
    ["광", "이에요"],
    ["꽝", "이에요"],
    ["민지", "예요"],
    ["민수", "예요"],
    ["별", "이에요"],
    ["영이", "예요"],
    ["린", "이에요"],
  ]) {
    const log = logOf({ name: "Quang", "greeting.name": name })
    assert.equal(ending(name), end)
    assert.equal(selected("name", log).ko, name)
    const line = personalReply(1, log)
    assert.equal(line[1], "저는 " + name + "입니다.")
    assert.equal(personalReply(6, log)[1], "네, 저는 " + name + end + ".")
    assert.equal(cardLine("1-9", log)[1], "저는 " + name + end + ".")
    assert.equal(cardLine("1-10", log)[1], line[1])
    const response = respond(line[1], days[0], "answer", { own: line })
    assert.equal(response.phase, "ask")
    assert.equal(response.tip, undefined)
  }
  const own = personalReply(1, {})
  assert.match(respond("꽝", days[0], "answer", { own }).tip, /저는 꽝이에요/)
  assert.match(respond("저는 꽝예요", days[0], "answer", { own }).tip, /저는 꽝이에요/)
  assert.equal(respond("저는 꽝입니다.", days[0], "answer", { own }).tip, undefined)
  assert.equal(translation(own, {}), "Tôi là Quang.")
  assert.equal(translation(personalReply(3, {}), {}), "Tôi đến từ Việt Nam.")
})

test("every guided route assembles the spoken target, explains the model, and has audio for every choice", () => {
  const recorded = new Set()
  function file(l) {
    assert.ok(l)
    if (recorded.has(l[0])) return
    assert.ok(!l[0].startsWith("local-"), "no preset audio for " + l[1])
    assert.ok(statSync(join(root, "public", "voices", l[0] + ".mp3")).size > 800, l[0])
    recorded.add(l[0])
  }
  function canGrade(line) {
    file(line)
    assert.equal(reference(line[0])?.[1], line[1], line[0])
  }
  assert.equal(greetingAudio.length, new Set(greetingAudio.map((l) => l[0])).size)
  const check = (day, log) => {
    const phrases = greetingLesson(day, log)
    assert.deepEqual(
      phrases.map((p) => p.id),
      lessonIds(days[day - 1], log, true),
    )
    const plan = lessonCall(day, log)
    assert.deepEqual([...plan.learner].sort(), [0, 1, 2])
    assert.equal(plan.partner.length, 4)
    const allowed = phrases.map((p) => p.line[1])
    if (day === 1) allowed.push("저는 하루입니다.")
    if (day === 6) allowed.push("네, 저는 하루예요.")
    for (const partner of plan.partner.filter(Boolean)) {
      assert.ok(allowed.includes(partner[1]), partner[1])
      file(partner)
    }
    for (const p of phrases) {
      canGrade(p.line)
      assert.deepEqual(explainGreeting(p.line, log, p.id), p)
      assert.deepEqual(cardLine(p.id, log), p.line)
      assert.deepEqual(
        [...p.teach].sort(),
        p.parts.map((_, i) => i),
      )
      assert.equal(normalize(p.parts.map((q) => q.sound[1]).join("")), normalize(p.line[1]))
      for (const q of p.parts) {
        file(q.sound)
        assert.ok(q.sound[3] && q.gloss.every(Boolean))
      }
      for (const translation of p.meaning) {
        assert.deepEqual(
          new Set(p.parts.map((q) => q.ink)),
          new Set(translation.map(([ink]) => ink)),
          p.line[1],
        )
        assert.ok(translation.every(([, text]) => text && !text.includes("undefined")))
      }
    }
  }
  for (const [slot, values] of Object.entries(choices)) {
    const index = { name: 1, country: 3, city: 4, role: 5, favorite: 7 }[slot]
    for (const c of values) {
      const log = logOf({ ["greeting." + slot]: c.ko })
      file(fragment(c.ko))
      assert.equal(cardLine(index + "-9", log)[1], statement(slot, c)[1])
      check(index, log)
      if (index === 1) check(6, log)
    }
  }
  for (let day = 1; day <= 12; day++) {
    check(day, {})
    check(
      day,
      logOf({ "greeting.visit": "second", ["greeting.reply" + day]: 2, "greeting.language": "vi" }),
    )
  }
  assert.throws(() => lessonCall(13))
  for (const audio of greetingAudio) canGrade(audio)
})
test("Hangul-only custom targets round trip without arbitrary sentences, names in IDs or missing particles", () => {
  for (const pattern of ["formal", "name", "welcome", "city", "country", "role", "favorite"]) {
    for (const noun of ["주원", "리나", "하이퐁", "박서이", "가".repeat(16)]) {
      const id = "local-" + pattern
      const line = customStatement(id, noun)
      assert.equal(line[0], id)
      assert.equal(customWord(line), noun)
      assert.equal(reference(id), undefined)
    }
  }
  for (const name of [
    "",
    "Quang",
    "abc가",
    "가 나",
    "가?".normalize(),
    "가".repeat(17),
    "ㅎ",
    "\n",
  ]) {
    assert.equal(customStatement("local-name", name), undefined)
  }
  assert.equal(customStatement("local-word", "서울"), undefined)
  assert.equal(customStatement("1-1", "서울"), undefined)
  assert.equal(customWord(["local-name", "이름이 뭐예요?", "", ""]), undefined)
})
test("legacy completion, ratings and pins survive a new workshop, resume and a preference change", () => {
  const old = logOf({ "done.1": "2026-12-18", "card.1-1": "2026-12-18/1", "saved.1-1": true })
  assert.deepEqual(lessonIds(days[0], old), ["1-0", "1-1", "1-5"])
  const data = { day: 2, step: "g-visit", ids: ["1-9", "1-7"], time: 122 }
  const log = {
    ...old,
    ...logOf({
      "greeting.1": true,
      "greeting.language": "vi",
      "saved.1-9": true,
      "card.1-9": "2026-12-19/1",
      "greeting.name": "광",
      resume: JSON.stringify(data),
    }),
  }
  assert.equal(validLog(log), true)
  assert.equal(validLog(logOf({ "saved.8-9": true })), false)
  assert.deepEqual(getResume(log), data)
  const deck = buildDeck(log, at)
  assert.deepEqual(lessonIds(days[0], log), ["1-0", "1-9", "1-5"])
  for (const id of ["1-1", "1-9"]) {
    assert.ok(deck.saved.has(id))
    assert.ok(deck.cards[id])
  }
  assert.equal(cardLine("1-1", log), byId["1-1"])
  assert.equal(cardLine("1-9", log)[1], "저는 광이에요.")
  assert.equal(
    cardLine("1-9", { ...log, ...logOf({ "greeting.name": "리아" }) })[1],
    "저는 리아예요.",
  )
  assert.equal(cardLine("1-1", log)[1], "저는 민지예요.")
})
test("new practice and older example reviews coexist, without automatic ratings", () => {
  const now = Date.parse("2026-12-20T13:00:00")
  const data = {
    day: 1,
    step: "c-3",
    ids: ["7-10", "1-10"],
    time: 12,
    takes: { 0: { line: "1-8", score: "self" }, 1: { line: "g-formal-say-kkwang", score: 76 } },
  }
  const entries = {
    "done.1": "2026-10-01",
    "guided.1": "2026-12-20",
    "card.1-9": "2026-12-01/1",
    "saved.1-10": true,
    "greeting.favorite": "음악",
    "saved.7-9": true,
    "greeting.reply12": 2,
    "saved.7-10": true,
    resume: JSON.stringify(data),
  }
  const log = logOf(entries)
  assert.equal(validLog(log), true)
  assert.deepEqual(getResume(log), data)
  const deck = buildDeck(log, now)
  assert.deepEqual(lessonIds(days[0], log), ["1-8", "1-10", "1-5"])
  for (const key of ["1-8", "1-10", "1-5"]) {
    assert.equal(deck.dates[key], "2026-12-21")
    assert.equal(deck.cards[key], undefined)
    assert.ok(!deck.due.includes(key))
    assert.ok(buildDeck(log, now + 86400000).due.includes(key))
  }
  assert.ok(deck.cards["1-9"])
  assert.ok(
    !buildDeck(logOf({ ...entries, "paused.1-10": true }), now + 86400000).due.includes("1-10"),
  )
  assert.equal(
    getResume(
      logOf({ resume: JSON.stringify({ ...data, takes: { 0: { line: "1-8", score: 154 } } }) }),
    ),
    undefined,
  )
})
