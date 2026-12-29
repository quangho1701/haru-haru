import { test, expect } from "@playwright/test"
import { AxeBuilder } from "@axe-core/playwright"
import { course } from "../scripts/load-course.mjs"
import { app } from "./voice-fixture"

const { greetingLesson } = course("./greetings")
const key = "haru.ko.v1."
const read = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), key)
const btn = (p, name) => p.getByRole("button", { name, exact: typeof name === "string" })
const tap = (p, name) => btn(p, name).click()
async function start(p, baseURL, day, data = {}, opts = {}) {
  await p.addInitScript(
    ({ key, data }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(
          key,
          JSON.stringify(
            Object.fromEntries(
              Object.entries(data).map(([k, value]) => [k, { at: Date.now(), value }]),
            ),
          ),
        )
    },
    { key, data },
  )
  return app(p, baseURL, { ...opts, url: "#course/lesson/" + day })
}
async function record(p, vi = false) {
  await tap(p, vi ? "Thu âm" : "Record myself")
  await tap(p, vi ? /^Dừng ·/ : /^Stop ·/)
  await expect(btn(p, "Chấm phát âm")).toBeVisible()
}
async function words(p, phrase, vi = false) {
  for (const [j, n] of phrase.teach.entries()) {
    if (j > 0) await tap(p, vi ? "Từ tiếp theo" : "Next word")
    await expect(p.locator(".g-term")).toHaveCount(j + 1)
    await expect(p.locator(".g-term").last().locator("b")).toHaveText(phrase.parts[n].sound[1])
    await expect(p.locator(".g-term").last().locator("strong")).toHaveText(
      phrase.parts[n].gloss[vi ? 1 : 0],
    )
  }
}
async function build(p, phrase, vi = false) {
  await tap(p, vi ? "Ghép câu" : "Build the sentence")
  await expect(p.locator(".g-korean")).toHaveCount(0)
  for (const part of phrase.parts) await tap(p, part.sound[1])
}
async function matchColors(p, phrase, vi = false) {
  await expect(p.locator(".g-model .g-korean")).toHaveText(phrase.line[1])
  await expect(p.locator(".g-model .g-meaning")).toHaveText(
    phrase.meaning[vi ? 1 : 0].map((q) => q[1]).join(" "),
  )
  const colors = await p.locator(".g-model .g-aligned").evaluate((el) => {
    const values = (selector) =>
      [...el.querySelectorAll(selector + " [data-ink]")].map((node) => getComputedStyle(node).color)
    return [values(".g-korean"), values(".g-reading"), values(".g-meaning")]
  })
  const palette = new Map(phrase.parts.map(({ ink }, i) => [ink, colors[0][i]]))
  expect([...new Set(colors[0])].length).toBe(palette.size)
  expect(colors[1]).toEqual(colors[0])
  expect(colors[2]).toEqual(phrase.meaning[vi ? 1 : 0].map(([ink]) => palette.get(ink)))
}
async function fit(p) {
  await p.evaluate(() => document.fonts.ready)
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(p.viewportSize().width)
}
async function audit(p) {
  const data = await new AxeBuilder({ page: p }).analyze()
  expect(
    data.violations.map((v) => [
      v.id,
      v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
    ]),
  ).toEqual([])
}

test("Day 1 teaches meaning and word order, then waits for one take per sentence. Scores stay optional", async ({
  page: p,
  baseURL,
}) => {
  await p.setViewportSize({ width: 320, height: 680 })
  const calls = await start(p, baseURL, 1, {
    "done.1": "2026-11-01",
    "saved.1-1": true,
    "card.1-1": "2026-11-01/1",
    resume: JSON.stringify({ day: 1, step: "g-endings", ids: [], time: 16 }),
  })
  const [hello, intro, ask] = greetingLesson(1, {})
  await matchColors(p, hello)
  await expect(p.locator(".g-lesson")).not.toContainText(/민지|안녕하다|이름이|저는/)
  await expect(btn(p, "Next sentence")).toHaveCount(0)
  await fit(p)
  await audit(p)
  await record(p)
  await tap(p, "Nghe giọng mình")
  if (await p.evaluate(() => window.hasNativeRecorder))
    await expect(btn(p, "Tạm dừng")).toBeVisible()
  // Windows Playwright WebKit has no MediaRecorder or Web Audio. Its media
  // backend plays HTTP examples, but may reject the test double’s blob URL.
  else
    await expect(
      btn(p, "Tạm dừng").or(p.getByText("Không phát được bản thu trên thiết bị này.")),
    ).toBeVisible()
  await tap(p, "Next sentence")
  await expect(p.locator(".g-model")).toHaveCount(0)
  await words(p, intro)
  await expect(p.locator(".g-part b")).toHaveText(["저는", "입니다", "꽝"])
  await tap(p, "Build the sentence")
  await expect(p.locator(".g-order li span")).toHaveText(["I", "Quang", "am"])
  await tap(p, "Tiếng Việt")
  await expect(p.locator(".g-order li span")).toHaveText(["Tôi", "Quang", "là"])
  await fit(p)
  await tap(p, "English")
  await tap(p, "입니다")
  await expect(p.locator(".g-correct")).toContainText("“I”")
  await expect(p.locator(".recorder")).toHaveCount(0)
  await tap(p, "저는")
  await tap(p, "꽝")
  await tap(p, "Undo")
  await expect(p.locator(".g-order .is-set")).toHaveCount(1)
  await tap(p, "꽝")
  await tap(p, "입니다")
  await matchColors(p, intro)
  await tap(p, "Tiếng Việt")
  await matchColors(p, intro, true)
  await expect(p.locator(".g-model .g-meaning")).toHaveText("Tôi là Quang.")
  await tap(p, "English")
  await fit(p)
  await audit(p)
  await tap(p, "Save 저는 꽝입니다.")
  await record(p)
  expect(calls).toEqual([])
  await tap(p, "Save and close lesson")
  await tap(p, "Today")
  await tap(p, "Resume lesson")
  await matchColors(p, intro)
  await p.reload()
  await matchColors(p, intro)
  await expect(btn(p, "Chấm phát âm")).toHaveCount(0)
  await tap(p, "Next sentence")
  await words(p, ask)
  await build(p, ask)
  await matchColors(p, ask)
  await tap(p, "Review words")
  await expect(p.locator(".g-term")).toHaveCount(3)
  await tap(p, "Review words")
  await record(p)
  await tap(p, "Live practice with OpenAI")
  await expect(p.locator(".g-live-list .g-meaning")).toHaveText([
    "Hello! (polite)",
    "I am Quang.",
    "May I ask your name?",
  ])
  await expect(p.locator(".g-live")).not.toContainText(/Now ask me|nice to meet/i)
  expect(calls).toEqual([])
  await fit(p)
  await audit(p)
  await tap(p, "Finish without a call")
  await expect(p.locator(".finish-title")).toBeVisible()
  const log = await read(p)
  expect(log["saved.1-10"].value).toBe(true)
  expect(log["saved.1-1"].value).toBe(true)
  expect(log["card.1-1"].value).toBe("2026-11-01/1")
  expect(log["card.1-10"]).toBeUndefined()
  expect(log["guided.1"].value).toBeTruthy()
  expect(log.resume.value).toBeNull()
  expect(calls).toEqual([])
})

for (let day = 2; day <= 12; day++) {
  test(
    "Day " + day + " · learn, assemble, record, then opt into live practice",
    async ({ page: p, baseURL }) => {
      const errors = []
      p.on("pageerror", (e) => errors.push(e.message))
      p.on("response", (res) => {
        if (res.url().includes("/voices/") && res.status() >= 400) errors.push(res.url())
      })
      const vi = day % 2 === 0
      await p.setViewportSize({ width: day % 3 === 0 ? 320 : 390, height: 810 })
      const calls = await start(p, baseURL, day, {
        "greeting.language": vi ? "vi" : "en",
        "greeting.name": "꽝",
        "greeting.city": "하노이",
        "greeting.country": "베트남",
        "greeting.visit": "second",
        "greeting.role": "개발자",
        ...(day > 7 ? { ["greeting.reply" + day]: 2 } : {}),
      })
      const log = await read(p)
      for (const [n, phrase] of greetingLesson(day, log).entries()) {
        await expect(p.locator(".g-heading h1")).toHaveText(phrase.prompt[vi ? 1 : 0])
        await expect(p.locator(".recorder")).toHaveCount(0)
        await words(p, phrase, vi)
        await fit(p)
        await build(p, phrase, vi)
        await matchColors(p, phrase, vi)
        await fit(p)
        await record(p, vi)
        expect(calls).toEqual([])
        await tap(
          p,
          n === 2
            ? vi
              ? "Luyện trực tiếp với OpenAI"
              : "Live practice with OpenAI"
            : vi
              ? "Câu tiếp theo"
              : "Next sentence",
        )
      }
      await expect(p.locator(".g-live-list li")).toHaveCount(3)
      await fit(p)
      await tap(p, vi ? "Hoàn thành không gọi" : "Finish without a call")
      await expect(p.locator(".finish-title")).toBeVisible()
      const updated = await read(p)
      expect(updated["done." + day].value).toBeTruthy()
      expect(updated["guided." + day].value).toBeTruthy()
      expect(updated.resume.value).toBeNull()
      expect(calls).toEqual([])
      expect(errors).toEqual([])
    },
  )
}
test("A new favorite updates only the noun, audio, and the explicit grading target", async ({
  page: p,
  baseURL,
}) => {
  const calls = await start(p, baseURL, 7)
  const [bts] = greetingLesson(7, {})
  await words(p, bts)
  await expect(p.locator(".g-intent")).toHaveText("I like BTS.")
  await tap(p, "coffee")
  await expect(p.locator(".g-intent")).toHaveText("I like coffee.")
  await expect(p.locator(".g-term b")).toHaveText(["저는", "좋아해요", "커피"])
  const [coffee] = greetingLesson(7, await read(p))
  await build(p, coffee)
  await matchColors(p, coffee)
  await record(p)
  expect(calls).toEqual([])
  await tap(p, "Chấm phát âm")
  await expect(p.locator(".grade-ring")).toContainText("83")
  expect(calls).toEqual([["score", "g-favorite-say-keopi"]])
  await p.locator(".g-picker").click()
  await p.locator("#g-noun").fill("A!")
  await expect(p.locator(".g-entry button[type=submit]")).toBeDisabled()
  await p.locator("#g-noun").fill("세븐틴")
  await tap(p, "Use 세븐틴")
  await expect(p.locator(".grade-ring")).toHaveCount(0)
  await expect(btn(p, "Next sentence")).toHaveCount(0)
  await build(p, greetingLesson(7, await read(p))[0])
  await expect(p.locator(".g-korean")).toHaveText("저는 세븐틴 좋아해요.")
  await record(p)
  await tap(p, "Chấm phát âm")
  await expect(p.locator(".grade-ring")).toContainText("83")
  expect(calls.at(-1)).toEqual(["score", "local-favorite"])
})
test("No mic permission leaves an explicit ungraded practice path", async ({
  page: p,
  baseURL,
}) => {
  const calls = await start(p, baseURL, 1, {}, { deny: true })
  await tap(p, "Record myself")
  await tap(p, "I practiced aloud without a score")
  await expect(p.locator(".grade-ring")).toHaveCount(0)
  await tap(p, "Next sentence")
  await expect(p.locator(".g-lesson h1")).toHaveText("Introduce yourself")
  expect(calls).toEqual([])
})
function resumedLive() {
  return {
    resume: JSON.stringify({
      day: 1,
      step: "c-live",
      time: 90,
      ids: [],
      takes: {
        0: { line: "1-8", score: "self" },
        1: { line: "g-formal-say-kkwang", score: 88 },
        2: { line: "1-5", score: "self" },
      },
    }),
  }
}
test("Day 1 OpenAI call waits for consent, restricts every response, and ends after three learner turns", async ({
  page: p,
  baseURL,
}) => {
  const bodies = []
  p.on("request", (r) => {
    if (r.url().includes("action=live")) bodies.push(r.postDataJSON())
  })
  const calls = await start(p, baseURL, 1, resumedLive())
  await expect(btn(p, "Start OpenAI call")).toBeVisible()
  expect(calls).toEqual([])
  await tap(p, "Start OpenAI call")
  await p.waitForFunction(() => window.mockReplies === 1)
  expect(bodies).toEqual([{ day: 1, slow: true, sdp: "v=0 mock", lesson: true }])
  const speak = async (i, text) => {
    expect(await p.evaluate(() => window.track.enabled)).toBe(false)
    await p.evaluate(
      ([i, text]) => {
        window.emit("output_audio_buffer.started")
        window.emit("response.output_audio_transcript.done", { item_id: "a" + i, transcript: text })
        window.emit("output_audio_buffer.stopped")
      },
      [i, text],
    )
  }
  const learner = async (n, text) => {
    await p.waitForFunction(() => window.track.enabled)
    await p.evaluate(
      ([n, text]) => {
        const item_id = "u" + n
        window.emit("input_audio_buffer.speech_started")
        window.emit("input_audio_buffer.committed", { item_id })
        window.emit("input_audio_buffer.committed", { item_id })
        window.emit("conversation.item.input_audio_transcription.completed", {
          item_id,
          transcript: text,
        })
      },
      [n, text],
    )
  }
  await speak(1, "안녕하세요!")
  await learner(1, "안녕하세요.")
  await speak(2, "이름이 어떻게 되세요?")
  await expect(p.locator(".call-now")).toContainText("Introduce yourself")
  await tap(p, "Show hint")
  await expect(p.locator(".g-korean")).toHaveText("저는 꽝입니다.")
  await learner(2, "저는 꽝입니다.")
  await p.waitForFunction(() => window.track.enabled)
  await expect(p.locator(".call-now")).toContainText("Ask their name")
  await expect(p.locator(".g-korean")).toHaveCount(0)
  await learner(3, "이름이 어떻게 되세요?")
  await speak(3, "저는 하루입니다.")
  await expect(p.getByText("Three turns complete")).toBeVisible()
  const responses = await p.evaluate(() => window.responseRequests)
  expect(responses.map((r) => r.instructions.split("\n").at(-1))).toEqual([
    "안녕하세요!",
    "이름이 어떻게 되세요?",
    "저는 하루입니다.",
  ])
  for (const r of responses) expect(r.conversation).toBe("none")
  expect(await p.evaluate(() => [window.track.enabled, window.closedPeers, window.stops])).toEqual([
    false,
    1,
    1,
  ])
  expect(calls).toEqual([["live", null]])
  await tap(p, "Finish lesson")
  await expect(p.locator(".finish-title")).toBeVisible()
})
test("A partner response outside the lesson ends the call without showing a fourth phrase", async ({
  page: p,
  baseURL,
}) => {
  const calls = await start(p, baseURL, 1, resumedLive())
  await tap(p, "Start OpenAI call")
  await p.waitForFunction(() => window.mockReplies === 1)
  await p.evaluate(() =>
    window.emit("response.output_audio_transcript.done", {
      item_id: "a1",
      transcript: "커피 드릴까요?",
    }),
  )
  await expect(p.getByRole("alert")).toContainText("ba mẫu câu")
  await expect(p.locator(".g-live")).not.toContainText("커피")
  expect(await p.evaluate(() => window.closedPeers)).toBe(1)
  expect(calls).toEqual([["live", null]])
})
test("Notebook and later recall keep the new English and Korean alignment without revealing early", async ({
  page: p,
  baseURL,
}) => {
  const calls = await start(p, baseURL, 1, { "saved.1-10": true })
  await tap(p, "Save and close lesson")
  await tap(p, "Notebook")
  const note = p.locator(".saved-list .g-aligned")
  await expect(note.locator(".g-korean")).toHaveText("저는 꽝입니다.")
  await expect(note.locator(".g-meaning")).toHaveText("I am Quang.")
  await fit(p)
  await tap(p, /Review 1$/)
  await expect(p.locator(".flash-body .g-meaning")).toHaveText("I am Quang.")
  await expect(p.locator(".g-korean")).toHaveCount(0)
  await tap(p, "Reveal phrase")
  await expect(p.locator(".review-answer .g-korean")).toHaveText("저는 꽝입니다.")
  await tap(p, "Review words")
  await expect(p.locator(".g-breakdown .g-term b")).toHaveText(["저는", "꽝", "입니다"])
  await fit(p)
  expect(calls).toEqual([])
})

test("native recording stays local through replay and next, without a grade", async ({
  page: p,
  baseURL,
}) => {
  const calls = await start(p, baseURL, 1, {}, { real: true })
  await tap(p, "Record myself")
  if (await p.evaluate(() => !!window.MediaRecorder && !!window.AudioContext)) {
    await expect(btn(p, /Stop · 1s/)).toBeVisible()
    await tap(p, /^Stop ·/)
    await tap(p, "Nghe giọng mình")
    await expect(btn(p, "Tạm dừng")).toBeVisible()
    await p.locator(".g-pitch > summary").click()
    await expect(p.locator(".intonation svg[role=img]")).toBeVisible()
    await expect(btn(p, "Chấm phát âm")).toBeEnabled()
  } else {
    await expect(p.locator(".try-again")).toContainText("No recorder")
    await tap(p, "I practiced aloud without a score")
  }
  await tap(p, "Next sentence")
  await expect(p.locator(".g-heading h1")).toHaveText("Introduce yourself")
  expect(calls).toEqual([])
})
