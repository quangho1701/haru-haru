import { app } from "./voice-fixture"
import { test, expect } from "@playwright/test"
import { AxeBuilder } from "@axe-core/playwright"
const button = (p, name) => p.getByRole("button", { name, exact: typeof name === "string" })
const tap = (p, name) => button(p, name).click()
const local = "haru.ko.v1."
const stats = async (p) =>
  p.evaluate(
    (k) =>
      Object.keys(JSON.parse(localStorage.getItem(k) || "{}")).filter((n) => n.startsWith("voice."))
        .length,
    local,
  )

async function layout(p) {
  for (const width of [320, 390, 820]) {
    await p.setViewportSize({ width, height: 844 })
    await p.evaluate(() => document.fonts.ready)
    expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  }
  await p.setViewportSize({ width: 390, height: 844 })
}
async function audit(p) {
  const result = await new AxeBuilder({ page: p }).analyze()
  expect(
    result.violations.map((v) => [
      v.id,
      v.nodes.slice(0, 2).map((n) => [n.target, n.failureSummary]),
    ]),
  ).toEqual([])
}
async function record(p) {
  await tap(p, "Record myself")
  await tap(p, /^Stop ·/)
  await expect(button(p, "Chấm phát âm")).toBeVisible()
}
test("grade a learner-built introduction with a preset and an editable Hangul name", async ({
  page: p,
  baseURL,
}) => {
  const headers = []
  p.on("request", (req) => {
    if (req.url().includes("action=score")) headers.push(req.headers()["x-haru-noun"])
  })
  await p.addInitScript((k) => {
    localStorage.setItem(
      k,
      JSON.stringify({
        resume: {
          value: JSON.stringify({
            day: 1,
            step: "c-2",
            ids: [],
            time: 13,
            takes: { 0: { line: "1-8", score: "self" } },
          }),
          at: Date.now(),
        },
      }),
    )
  }, local)
  const calls = await app(p, baseURL, { url: "#course/lesson/1" })
  async function build(name) {
    if (name === "꽝") {
      await tap(p, "Next word")
      await tap(p, "Next word")
    }
    await tap(p, "Build the sentence")
    for (const text of ["저는", name, "입니다"]) {
      await p
        .locator(".g-bank button")
        .filter({ has: p.getByText(text, { exact: true }) })
        .click()
    }
    await expect(p.locator(".g-model .g-korean")).toHaveText("저는 " + name + "입니다.")
    await record(p)
    expect(calls.length).toBe(name === "꽝" ? 0 : 1)
    await tap(p, "Chấm phát âm")
    await expect(p.locator(".grade-ring")).toContainText("83")
  }
  await build("꽝")
  await expect(p.locator(".sound-detail")).toBeVisible()
  await tap(p, "Luyện riêng 하")
  await expect(p.locator("dialog .g-model b")).toHaveText("하")
  await tap(p, "Back to my sentence")
  await p.locator(".g-picker").click()
  await p.locator("#g-noun").fill("린")
  await tap(p, "Use 린")
  await build("린")
  expect(calls).toEqual([
    ["score", "g-formal-say-kkwang"],
    ["score", "local-formal"],
  ])
  expect(headers).toEqual([undefined, encodeURIComponent("린")])
  expect(await stats(p)).toBe(2)
  const history = await p.evaluate(
    (k) =>
      Object.entries(JSON.parse(localStorage.getItem(k))).filter(([id]) => id.startsWith("voice.")),
    local,
  )
  expect(JSON.stringify(history)).not.toContain("린")
})
test("score a lesson take once, hear a syllable, get coaching, recall a targeted drill and clear history", async ({
  page: p,
  baseURL,
}, info) => {
  const calls = await app(p, baseURL)
  await record(p)
  if (await p.evaluate(() => !!window.OfflineAudioContext))
    await expect(p.locator(".intonation svg[role=img]")).toBeVisible()
  else await expect(p.getByText(/không hỗ trợ đo cao độ/)).toBeVisible()
  expect(calls).toEqual([])
  await tap(p, "Chấm phát âm")
  await expect(p.locator(".grade-ring")).toContainText("83")
  await expect(p.locator(".sound-detail")).toContainText("làn hơi")
  await tap(p, "Nghe lại đoạn này")
  await expect(p.locator(".sound-detail")).toContainText("62/100")
  await tap(p, /^안 ·/)
  await expect(p.locator(".sound-detail")).toContainText("100/100")
  await tap(p, /^하 ·/)
  expect(calls).toEqual([["score", "1-8"]])
  await tap(p, "Hỏi thêm cách sửa")
  await expect(p.locator(".coach-reply")).toContainText("Hãy nói chậm")
  expect(calls.length).toBe(2)
  await p.screenshot({ path: info.outputPath("score.png"), fullPage: true })
  await layout(p)
  await audit(p)
  await tap(p, "Luyện riêng 하")
  await expect(p.locator(".shadow-line")).toContainText("하")
  await tap(p, "Quay lại luyện cả câu")
  await expect(p.locator(".shadow-line")).toContainText("안녕하세요")
  await tap(p, "Âm yếu")
  await expect(p.locator(".focus-list").first()).toContainText("ㅎ")
  await layout(p)
  await audit(p)
  await p.reload()
  await tap(p, "Âm yếu")
  await expect(p.locator(".grade-days")).toContainText("83")
  await tap(p, /Luyện 3 mục/)
  await expect(p.locator(".shadow-line")).toContainText("하")
  await tap(p, /Về âm cần luyện/)
  await tap(p, "Xóa lịch sử nói")
  await tap(p, "Xác nhận xóa lịch sử nói")
  await expect(p.locator(".grade-days")).toHaveCount(0)
  expect(calls.length).toBe(2)
})
test("noisy Just Talk clip, no grade or automatic retry", async ({ page: p, baseURL }) => {
  const calls = await app(p, baseURL, { error: "noisy" })
  await tap(p, "Tự nói")
  await record(p)
  await tap(p, "Chấm phát âm")
  await expect(p.getByRole("alert")).toContainText("Nhiều tạp âm")
  expect(calls).toEqual([["score", "free"]])
  expect(await stats(p)).toBe(0)
  await expect(p.locator(".grade-ring")).toHaveCount(0)
  await expect(button(p, "Record again")).toBeEnabled()
})
test("mic access declined prevents any upload or RTC negotiation", async ({ page: p, baseURL }) => {
  const calls = await app(p, baseURL, { deny: true })
  await tap(p, "Record myself")
  await expect(p.locator(".try-again")).toContainText("No microphone")
  await tap(p, /Live conversation/)
  await tap(p, "Bắt đầu gọi")
  await expect(p.getByRole("status")).toContainText("Không truy cập")
  expect(calls).toEqual([])
})
test("browser audio capture and local pitch measurement work offline", async ({
  page: p,
  baseURL,
}) => {
  const calls = await app(p, baseURL, { real: true })
  await tap(p, "Record myself")
  if (!(await p.evaluate(() => !!window.MediaRecorder && !!window.AudioContext))) {
    await expect(p.getByText(/Recording is unavailable|No microphone/)).toBeVisible()
    expect(calls).toEqual([])
    return
  }
  await expect(button(p, /Stop · 1s/)).toBeVisible()
  await tap(p, /^Stop ·/)
  await expect(p.locator(".intonation svg[role=img]")).toBeVisible()
  await expect(p.locator(".pitch-key span")).toHaveCount(2)
  expect(calls).toEqual([])
})
test("Live voice has a four-turn cap, waits for speech, holds delayed transcripts, explicit post-call scoring only", async ({
  page: p,
  baseURL,
}) => {
  const calls = await app(p, baseURL, { url: "#practice/live/1" })
  await layout(p)
  await audit(p)
  await tap(p, "Bắt đầu gọi")
  await expect(p.getByRole("status")).toHaveText("Haru đang nghĩ…")
  expect(await p.evaluate(() => window.track.enabled)).toBe(false)
  for (let i = 1; i <= 4; i++) {
    await p.evaluate((i) => {
      window.emit("output_audio_buffer.started")
      window.emit("response.output_audio_transcript.done", {
        item_id: "r" + i,
        transcript: "이름이 뭐예요?",
      })
      window.emit("output_audio_buffer.stopped")
    }, i)
    expect(await p.evaluate(() => window.track.enabled)).toBe(true)
    await p.evaluate((i) => {
      window.emit("input_audio_buffer.speech_started")
      window.emit("input_audio_buffer.committed", { item_id: "u" + i })
      window.emit("input_audio_buffer.committed", { item_id: "u" + i })
      window.emit("conversation.item.input_audio_transcription.completed", {
        item_id: "u" + i,
        transcript: "저는 민지예요.",
      })
    }, i)
    expect(await p.evaluate(() => window.track.enabled)).toBe(false)
  }
  await p.evaluate(() => window.emit("output_audio_buffer.stopped"))
  await expect(button(p, "Gọi lại")).toBeVisible()
  expect(await p.evaluate(() => [window.stops, window.closedPeers, window.mockReplies])).toEqual([
    1, 1, 5,
  ])
  expect(calls).toEqual([["live", null]])
  await expect(p.locator(".live-line.mine")).toHaveCount(4)
  await expect(p.locator(".live-line.mine").first()).toContainText("민지")
  await button(p, "Nghe lại và chấm").first().click()
  await tap(p, "Chấm phát âm")
  await expect(p.locator(".grade-ring")).toContainText("83")
  await tap(p, "Nhận xét hội thoại")
  await expect(p.locator(".live-panel > .coach-reply")).toContainText("Hãy nói chậm")
  await layout(p)
  await audit(p)
  expect(calls).toEqual([
    ["live", null],
    ["score", "free"],
    ["coach", null],
  ])
  expect(await p.evaluate((k) => localStorage.getItem(k), local)).not.toContain("민지")
})
test("pausing the lesson and leaving stops an active call", async ({ page: p, baseURL }) => {
  const calls = await app(p, baseURL, { url: "#practice" })
  await tap(p, /Live conversation/)
  await tap(p, "Bắt đầu gọi")
  await expect(p.getByRole("status")).toHaveText("Haru đang nghĩ…")
  await tap(p, /Pause practice/)
  await expect.poll(() => p.evaluate(() => [window.closedPeers, window.stops])).toEqual([1, 1])
  await tap(p, "Resume practice")
  await expect(button(p, "Gọi lại")).toBeVisible()
  expect(calls.length).toBe(1)
})

test("repeat from Today, compare takes, and practice the missed sound from Home", async ({
  page: p,
  baseURL,
}) => {
  const calls = await app(p, baseURL, { url: "#today" })
  await expect(p.locator(".daily-phrase")).toContainText("Word of the day")
  await expect(p.locator(".phrase-body")).toContainText("이름")
  await tap(p, "Practice pronunciation")
  await record(p)
  await tap(p, "Chấm phát âm")
  await tap(p, "Thu lại để so điểm")
  await tap(p, /^Stop ·/)
  await tap(p, "Chấm phát âm")
  await expect(p.locator(".grade-head")).toContainText("Lần trước 83")
  expect(await stats(p)).toBe(2)
  await tap(p, "Close practice")
  await tap(p, /Review ㅎ/)
  await expect(p.locator(".focus-list").first()).toContainText("2 lần")
  expect(calls).toEqual([
    ["score", "1-7"],
    ["score", "1-7"],
  ])
})
test("an idle voice turn hangs up and does not buy another reply", async ({ page: p, baseURL }) => {
  await p.clock.install()
  const calls = await app(p, baseURL, { url: "#practice/chat/1" })
  await tap(p, /Live conversation/)
  await tap(p, "Bắt đầu gọi")
  await expect(p.getByRole("status")).toHaveText("Haru đang nghĩ…")
  await p.evaluate(() => window.emit("output_audio_buffer.stopped"))
  await expect(p.getByRole("status")).toHaveText("Đến lượt bạn")
  await p.clock.fastForward(21000)
  await expect(p.getByRole("status")).toContainText("Hết lượt chờ")
  expect(await p.evaluate(() => [window.stops, window.closedPeers, window.mockReplies])).toEqual([
    1, 1, 1,
  ])
  await tap(p, "Guided conversation")
  await expect(button(p, "Role-play")).toBeVisible()
  expect(calls).toEqual([["live", null]])
})
