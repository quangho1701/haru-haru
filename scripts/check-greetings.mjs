import { test } from "node:test"
import assert from "node:assert/strict"
import { statSync } from "node:fs"
import { join } from "node:path"
import { course, root } from "./load-course.mjs"

const { days, byId, normalize, unitOf } = course("./model")
const { validLog, getResume } = course("./state")
const { buildDeck } = course("./deck")
const { reference } = course("./speech")
const { respond } = course("./dialogue")
const { greetingLesson, swapCheck, explainGreeting } = course("./greetings")
const {
  choices,
  finalSound,
  ending,
  selected,
  statement,
  personalReply,
  fragment,
  greetingAudio,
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
const key = (id) => id + "-9"

test("teach the words and their jobs, formal order, polite endings and asking before role-play", () => {
  const steps = greetingLesson(1, {})
  const find = (k) => steps.find((s) => s.key === k)
  const order = [
    "topic",
    "order",
    "formal",
    "endings",
    "informal",
    "hello",
    "name-question",
    "respect",
    "ask-back",
    "say-name",
    "their-name",
  ]
  assert.deepEqual(
    steps.map((s) => s.key),
    order,
  )
  assert.deepEqual(
    find("topic").terms.map(([l]) => l[1]),
    ["저", "는", "저는"],
  )
  assert.deepEqual(find("order").bridge, { words: ["I", "am", "Quang"], order: [0, 2, 1] })
  assert.deepEqual(find("formal").tiles, ["저는", "꽝", "입니다"])
  assert.equal(find("formal").goal[1], "저는 꽝입니다.")
  assert.deepEqual(
    find("endings").compare.map((c) => c.ko),
    ["민지", "꽝"],
  )
  assert.deepEqual(find("informal").tiles, ["저는", "꽝", "이에요"])
  assert.match(find("informal").wrong[1], /ㅇ \(ng\)/)
  assert.deepEqual(
    find("name-question").terms.map(([l]) => l[1]),
    ["이름", "이", "뭐"],
  )
  assert.deepEqual(
    find("respect").terms.map(([l]) => l[1]),
    ["이름이", "어떻게", "되다", "되세요"],
  )
  assert.deepEqual(find("ask-back").tiles, ["이름", "이", "어떻게", "되세요"])
  assert.equal(find("say-name").goal[1], "저는 꽝이에요.")
  assert.equal(find("their-name").goal[1], "이름이 어떻게 되세요?")
  assert.equal(greetingLesson(6, {}).filter((s) => s.meaningCheck).length, 3)
  for (const d of days) assert.equal(!!greetingLesson(d.n, {}).length, unitOf(d.n) === "Greetings")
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
    assert.equal(line[1], "저는 " + name + end + ".")
    assert.equal(personalReply(6, log)[1], "네, " + line[1])
    assert.equal(cardLine("1-9", log)[1], line[1])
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
  for (const [slot, values] of Object.entries(choices)) {
    const index = { name: 1, country: 3, city: 4, role: 5 }[slot]
    for (const [i, c] of values.entries()) {
      const log = logOf({
        ["greeting." + slot]: c.ko,
        "greeting.visit": i % 2 ? "second" : "first",
      })
      assert.equal(cardLine(key(index), log)[1], statement(slot, c)[1])
      file(fragment(c.ko))
      for (const vi of [true, false]) {
        const profile = { ...log, ...logOf({ "greeting.language": vi ? "vi" : "en" }) }
        for (const day of [index, ...(index === 1 ? [2, 6] : [])]) {
          const steps = greetingLesson(day, profile)
          assert.equal(steps[0].kind, "learn")
          assert.equal(steps.at(-1).kind, "speak")
          assert.equal(new Set(steps.map((s) => s.key)).size, steps.length)
          for (const s of steps) {
            assert.ok(s.title && s.lead && !s.lead.includes("undefined"))
            if (s.kind === "learn") {
              for (const [term, gloss] of s.terms) {
                file(term)
                assert.ok(gloss)
              }
              for (const clip of s.sounds ?? []) file(clip)
              if (s.check) {
                assert.notEqual(s.check.answer, s.check.other)
                file(fragment(s.check.answer))
                file(fragment(s.check.other))
              }
              if (s.result) file(s.result)
            } else {
              canGrade(s.goal)
              assert.ok(explainGreeting(s.goal, profile), s.key)
              if (s.saveAs) assert.equal(cardLine(s.saveAs, profile)[1], s.goal[1])
              if (s.kind === "build") {
                assert.equal(normalize(s.tiles.join("")), normalize(s.goal[1]), s.key)
                assert.equal(s.tiles.length, s.cues.length)
                for (const word of s.tiles) file(fragment(word))
                if (s.wrong) file(fragment(s.wrong[0]))
                if (s.swap) {
                  file(s.swap.word)
                  file(s.swap.answer)
                  const check = swapCheck(s.swap, vi)
                  file(fragment(check.answer))
                  file(fragment(check.other))
                  assert.ok(
                    s.swap.answer[1].includes(s.swap.word[1] + check.answer),
                    s.swap.answer[1],
                  )
                }
              }
              if (s.listen) file(s.listen)
              if (s.reply) file(s.reply)
              for (const [term] of s.listenFor ?? []) file(term)
            }
          }
          for (const id of lessonIds(days[day - 1], profile, true)) {
            const l = cardLine(id, profile)
            const exp = explainGreeting(l, profile)
            assert.ok(exp?.terms.length && exp.rule, l[1])
            const text = exp.terms
              .map(([term]) => {
                file(term)
                return term[1]
              })
              .join("")
            assert.equal(normalize(text), normalize(l[1]), l[1])
          }
        }
      }
    }
  }
  for (const audio of greetingAudio) canGrade(audio)
})
test("Hangul-only custom targets round trip without arbitrary sentences, names in IDs or missing particles", () => {
  for (const pattern of ["formal", "name", "welcome", "city", "country", "role"]) {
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
  assert.equal(validLog(logOf({ "saved.7-9": true })), false)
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
