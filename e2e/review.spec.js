import { test, expect } from "@playwright/test"
import { AxeBuilder } from "@axe-core/playwright"

const key = "haru.ko.v1."
const clock = "2026-12-25T12:00:00+07:00"
// Review must work with the course MP3s, no external speech or scoring service.
test.beforeEach(async ({ page, baseURL }) => {
  const site = new URL(baseURL).origin
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url())
    if (url.origin === site && !url.pathname.startsWith("/api/")) return route.continue()
    return route.abort()
  })
})
const button = (page, name) => page.getByRole("button", { name, exact: typeof name === "string" })
const tap = (page, name) => button(page, name).click()
const read = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), key)
const card = async (p, id) => JSON.parse((await read(p))["card." + id].value)
async function open(page, state, path = "#review") {
  await page.clock.setFixedTime(new Date(clock))
  if (state) {
    await page.addInitScript(
      ({ key, state }) => {
        if (localStorage.getItem(key)) return
        localStorage.setItem(
          key,
          JSON.stringify(
            Object.fromEntries(
              Object.entries(state).map(([name, value]) => [name, { at: Date.now(), value }]),
            ),
          ),
        )
      },
      { key, state },
    )
  }
  await page.goto("/" + path)
  await expect(page.locator(".application")).toHaveAttribute("aria-busy", "false")
}
const layout = async (p, width) => {
  await p.setViewportSize({ width, height: 844 })
  await p.evaluate(async () => {
    await document.fonts.ready
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  })
  expect(await p.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
}
async function audit(p) {
  const result = await new AxeBuilder({ page: p }).analyze()
  expect(
    result.violations.map((v) => [
      v.id,
      v.nodes.map((n) => [n.target, n.failureSummary]).slice(0, 3),
    ]),
  ).toEqual([])
}

test("first word set, audio, Hangul, corrective feedback, undo and next-day recall", async ({
  page: p,
}) => {
  const errors = []
  p.on("pageerror", (e) => errors.push(e.message))
  await p.addInitScript(() => {
    window.clips = []
    window.synthCalls = 0
    if (window.speechSynthesis) window.speechSynthesis.speak = () => window.synthCalls++
    const Base = window.Audio
    window.Audio = function (...args) {
      const clip = new Base(...args)
      clip.addEventListener("playing", () => window.clips.push(clip.src.split("/").pop()))
      return clip
    }
  })
  await open(p)
  await audit(p)
  await tap(p, "Learn 3 words")
  await tap(p, "Tiếng Việt")
  await expect(p.locator(".meet-words")).toContainText("lần đầu")
  await audit(p)
  await tap(p, "Start recall")
  await expect(p.locator(".flash-body h2")).toHaveText("tên")
  await expect(p.locator(".flashcard")).not.toContainText("이름")
  await expect(p.getByRole("button", { name: /이름/ })).toHaveCount(0)
  await tap(p, "Type an answer")
  await tap(p, "Hangul keys")
  for (const ch of "ㅇㅣㄹㅡㅁ") await tap(p, ch)
  await tap(p, "Use text")
  await expect(p.getByLabel("Your Korean answer")).toHaveValue("이름")
  await tap(p, "Reveal word")
  await expect.poll(() => p.evaluate(() => window.clips)).toContain("1-7.mp3")
  expect(await p.evaluate(() => window.synthCalls)).toBe(0)
  await expect(p.getByRole("button", { name: "Play audio for 이름" })).toBeVisible()
  await expect(p.locator(".typed-match")).toBeVisible()
  await expect(p.locator(".word-sample mark")).toHaveText("이름")
  await expect(p.locator(".word-sample")).toContainText("Bạn tên gì?")
  await audit(p)
  await tap(p, /Again/)
  expect((await card(p, "1-7")).due).toBe(Date.parse(clock) + 600000)
  await tap(p, "Undo rating")
  expect((await read(p))["card.1-7"].value).toBeNull()
  await tap(p, /Again/)
  await p.getByLabel("Your Korean answer").fill("처음이")
  await tap(p, "Reveal word")
  await expect(p.locator(".typed-difference")).toContainText("block 3")
  await tap(p, /Hard/)
  await tap(p, "Reveal word")
  await tap(p, /Easy/)
  await expect(p.locator(".flashcard")).toContainText("Try again")
  await tap(p, "Reveal word")
  await tap(p, /Got it/)
  await expect(p.locator(".review-done")).toContainText("2 of 3")
  expect((await card(p, "1-7")).reps).toBe(2)
  await tap(p, "Undo rating")
  expect((await card(p, "1-7")).reps).toBe(1)
  await tap(p, /Got it/)
  await tap(p, "Done")
  await expect(p.locator(".review-metrics")).toContainText("—")
  await p.clock.setFixedTime(new Date("2026-12-26T12:00:00+07:00"))
  await p.reload()
  await tap(p, "Review 2 cards")
  await tap(p, "Reveal word")
  await tap(p, /Got it/)
  await p.reload()
  await expect(p.locator(".card-position")).toHaveText("1 / 1")
  await tap(p, "Reveal word")
  await tap(p, /Again/)
  await tap(p, "Done")
  await expect(p.locator(".review-metrics")).toContainText("50%")
  await tap(p, "About the review statistics")
  await expect(p.getByRole("dialog")).toContainText("1 of 2")
  expect(errors).toEqual([])
})

test("sentence practice hides the word, gives Korean feedback and leaves memory unchanged", async ({
  page: p,
}) => {
  await open(p)
  await tap(p, "Learn 3 words")
  await tap(p, "Tiếng Việt")
  await tap(p, "Start recall")
  for (let i = 0; i < 3; i++) {
    await tap(p, "Reveal word")
    await tap(p, /Got it/)
  }
  const before = await read(p)
  await tap(p, "Try in sentences")
  await expect(p.locator(".missing-word")).toBeVisible()
  await expect(p.locator(".flash-body")).toContainText("이 뭐예요?")
  await expect(p.locator(".flash-body")).toContainText("Bạn tên gì?")
  await expect(p.locator(".flash-body")).not.toContainText("이름")
  await expect(p.getByRole("button", { name: /이름/ })).toHaveCount(0)
  await audit(p)
  await tap(p, "Type an answer")
  await p.getByLabel("Your Korean answer").fill("이름")
  await p.getByLabel("Your Korean answer").press("Enter")
  await expect(p.locator(".typed-match")).toBeVisible()
  await expect(p.locator(".gap-sentence mark")).toHaveText("이름")
  await expect(p.locator(".rate")).toHaveCount(0)
  await audit(p)
  await tap(p, "Next sentence")
  await p.getByLabel("Your Korean answer").fill("초음")
  await tap(p, "Show sentence")
  await expect(p.locator(".typed-difference")).toContainText("처")
  await tap(p, "Next sentence")
  await tap(p, "Show sentence")
  await tap(p, "Done")
  await expect(p.locator(".next-round")).toContainText("Open lesson")
  expect(await read(p)).toEqual(before)
  await tap(p, /Vocabulary/)
  await p.getByRole("searchbox").fill("이름")
  await tap(p, /Fill the gaps · 1 word/)
  await expect(p.locator(".missing-word")).toBeVisible()
  await tap(p, "Close practice")
  expect(await read(p)).toEqual(before)
})

test("10-minute step survives midnight, reload and a live timer", async ({ page: p }) => {
  await p.clock.install({ time: new Date("2026-12-25T23:57:00+07:00") })
  await p.clock.pauseAt(new Date("2026-12-25T23:58:00+07:00"))
  await p.goto("/#review")
  await tap(p, /Vocabulary/)
  await p.getByRole("searchbox").fill("name")
  await p.locator(".library-head button[aria-expanded]").first().click()
  await tap(p, "Learn card")
  await tap(p, "Start recall")
  await tap(p, "Reveal word")
  await tap(p, /Again/)
  await tap(p, "Done")
  await expect(p.locator(".next-round")).toContainText("10 min")
  await p.clock.fastForward("03:00")
  await p.reload()
  await expect(p.locator(".next-round")).toContainText("7 min")
  await p.clock.fastForward("06:59")
  await expect(p.locator(".next-round")).toContainText("1 min")
  await expect(p.locator(".next-round")).toContainText("All caught up")
  const retryAt = (await card(p, "1-7")).due
  expect(retryAt - (await p.evaluate(() => Date.now()))).toBe(1000)
  await p.clock.runFor(1000)
  expect(await p.evaluate(() => Date.now())).toBe(retryAt)
  await expect(button(p, "Review 1 card")).toBeVisible()
  await tap(p, "Review 1 card")
  await tap(p, "Reveal word")
  await tap(p, /Got it/)
  await tap(p, "Done")
  await expect(p.locator(".review-metrics")).toContainText("—")
})
test("legacy state, early practice, settings, pause and wake", async ({ page: p }) => {
  await open(p, {
    "card.1-1": "2027-03-01/3",
    "card.68-7": "2026-12-25/2",
    "saved.68-7": true,
    "done.8": "2026-12-24",
    "journal.8": "매일 들어요.",
  })
  await expect(p.locator(".next-round h2")).toHaveText("1 card due")
  await tap(p, "Review settings")
  await tap(p, "5")
  await tap(p, "93%")
  await tap(p, "Tiếng Việt")
  await audit(p)
  await tap(p, "Done")
  await tap(p, /Saved/)
  await expect(p.locator(".library-card")).toHaveCount(1)
  await tap(p, /매일 mỗi ngày/)
  await expect(p.locator(".word-sample")).toHaveCount(2)
  await expect(button(p, "Unsave 매일")).toBeVisible()
  await tap(p, "Pause card")
  await tap(p, "Close")
  await expect(p.locator(".nav-icon i")).toHaveCount(0)
  await p.reload()
  await tap(p, /Paused \(1\)/)
  await tap(p, /매일 mỗi ngày/)
  await tap(p, "Resume card")
  await tap(p, "Close")
  await tap(p, "Review 1 card")
  await p.keyboard.press("Space")
  await expect(p.locator(".review-answer")).toBeVisible()
  await p.keyboard.press("3")
  await p.keyboard.press("z")
  expect((await read(p))["card.68-7"].value).toBe("2026-12-25/2")
  await p.keyboard.press("3")
  await tap(p, "Done")
  await tap(p, /Phrases/)
  await tap(p, /^저는 민지예요/)
  await tap(p, "Practice early")
  await tap(p, "Reveal phrase")
  await expect(p.locator(".grade-area")).toContainText("Early practice")
  await tap(p, /Easy/)
  await tap(p, "Done")
  const log = await read(p)
  expect(log["card.1-1"].value).toBe("2027-03-01/3")
  expect(log["journal.8"].value).toBe("매일 들어요.")
  expect(log["card.8-7"]).toBeUndefined()
  expect(log.retention.value).toBe(93)
  expect(log.roundSize.value).toBe(5)
  expect((await card(p, "68-7")).v).toBe(7)
})

test("responsive schedule, high backlog, capped rounds and no double credit", async ({
  page: p,
}) => {
  const seed = { roundSize: 5 }
  for (let i = 1; i <= 120; i++) seed["card." + i + "-1"] = "2026-12-01/2"
  await open(p, seed)
  for (const w of [320, 360, 375, 414, 620, 768, 816, 930, 940, 1024, 1101, 1440]) {
    await layout(p, w)
    const height = await p
      .locator(".forecast-bars .now span:last-child")
      .evaluate((el) => el.getBoundingClientRect().height)
    expect(height).toBeLessThan(24)
  }
  await audit(p)
  await layout(p, 320)
  await audit(p)
  await tap(p, /Phrases/)
  await expect(p.locator(".library-card")).toHaveCount(16)
  await tap(p, "Show more cards")
  await expect(p.locator(".library-card")).toHaveCount(40)
  await audit(p)
  await tap(p, "Close")
  await tap(p, "Review 5 cards")
  for (let i = 0; i < 5; i++) {
    await tap(p, "Reveal phrase")
    if (!i) {
      await audit(p)
      await tap(p, "How to rate")
      await p.keyboard.press("1")
      await tap(p, "Close guide")
    }
    await tap(p, /Got it/)
  }
  await expect(p.locator(".review-done")).toContainText("115 cards still due")
  await tap(p, "Review 5 cards")
  await expect(p.locator(".card-position")).toContainText("1 / 5")
  await tap(p, "Close practice")
  await expect(p.locator(".next-round")).toContainText("115 cards due")
  await expect(p.locator(".review-metrics")).toContainText("5 Rated today")
})

test("lesson warm-up and skip preserve unfinished cards, scheduled words and lesson resume", async ({
  page: p,
}) => {
  await open(
    p,
    {
      "card.1-1": "2026-12-25/0",
      "done.1": "2026-12-24",
      "saved.1-3": true,
    },
    "#today",
  )
  await expect(p.locator(".nudge")).toContainText("2 cards")
  await tap(p, "Start lesson")
  await expect(p.locator(".card-meta")).toContainText("Phrase")
  await tap(p, "Reveal phrase")
  await tap(p, /Hard/)
  await expect(p.locator(".card-meta")).toContainText("Word")
  await tap(p, "Save and close lesson")
  await tap(p, "Resume lesson")
  await expect(p.locator(".card-meta")).toContainText("Word")
  await tap(p, "Go to today’s lesson")
  await tap(p, "Save and close lesson")
  await tap(p, "Review")
  await tap(p, "Review 1 card")
  await tap(p, "Reveal word")
  await tap(p, /Got it/)
  await tap(p, "Done")
  await tap(p, "Today")
  await tap(p, "Resume lesson")
  await expect(p.locator(".study-line")).toHaveCount(0)
  await expect(p.locator(".g-term")).toHaveCount(1)
  await expect(p.locator(".g-term")).toContainText("처음")
  await expect(p.getByRole("heading", { name: "Is this your first visit?" })).toBeVisible()
  expect((await card(p, "1-7")).history).toBe("0")
  expect((await read(p))["card.1-3"]).toBeUndefined()
})
