import { test, expect } from "@playwright/test"
import { AxeBuilder } from "@axe-core/playwright"
import { course } from "../scripts/load-course.mjs"

const { greetingLesson, swapCheck } = course("./greetings")
const { personalReply } = course("./greeting-lines")
const key = "haru.ko.v1."
const read = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k) || "{}"), key)
const btn = (p, name) => p.getByRole("button", { name, exact: typeof name === "string" })
const word = (p, selector, text) =>
  p
    .locator(selector + " button:enabled")
    .filter({ has: p.getByText(text, { exact: true }) })
    .first()
const build = async (p, tiles) => {
  for (const text of tiles) await word(p, ".g-bank", text).click()
}
const advance = (p) => p.locator(".g-lesson .actions .btn").click()
const resume = (day, step) => JSON.stringify({ day, step, ids: [], time: 16 })
const init = async (p, day, state = {}) => {
  await p.addInitScript(
    ({ key, state }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(
          key,
          JSON.stringify(
            Object.fromEntries(
              Object.entries(state).map(([k, value]) => [k, { value, at: Date.now() }]),
            ),
          ),
        )
    },
    { key, state },
  )
  await p.goto("/#course/lesson/" + day)
  await expect(p.locator(".application")).toHaveAttribute("aria-busy", "false")
}
test.beforeEach(async ({ page: p, baseURL }) => {
  const origin = new URL(baseURL).origin
  await p.route("**/*", (route) => {
    const url = new URL(route.request().url())
    return url.origin === origin && !url.pathname.startsWith("/api/")
      ? route.continue()
      : route.abort()
  })
})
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

test("Quang learns pieces before speaking, gets a reason for each correction and can resume", async ({
  page: p,
}) => {
  await p.setViewportSize({ width: 320, height: 680 })
  await init(p, 1, {
    "done.1": "2026-11-01",
    "card.1-1": "2026-11-01/1",
    "saved.1-1": true,
    resume: resume(1, "shadow"),
  })
  const model = p.locator(".g-model-text b")
  await expect(p.locator(".g-part b")).toHaveText(["저", "는", "저는"])
  await expect(p.locator(".g-lesson")).not.toContainText("민지")
  await expect(p.locator(".g-lesson")).not.toContainText("저는 꽝이에요")
  await expect(p.locator(".recorder")).toHaveCount(0)
  await fit(p)
  await audit(p)
  await word(p, ".g-options", "는").click()
  await expect(p.locator(".g-feedback")).toContainText("topic")
  await expect(p.locator(".actions")).toHaveCount(0)
  await word(p, ".g-options", "저").click()
  await advance(p)
  await expect(p.locator(".g-order-row").nth(1).locator("b")).toHaveText(["I", "Quang", "am"])
  await btn(p, "Tiếng Việt").click()
  await expect(p.locator(".g-order-row").nth(1).locator("b")).toHaveText(["Tôi", "Quang", "là"])
  await fit(p)
  await btn(p, "English").click()
  await advance(p)
  await word(p, ".g-bank", "입니다").click()
  await expect(p.locator(".g-feedback")).toContainText("comes last")
  await expect(model).toHaveCount(0)
  await build(p, ["저는", "꽝"])
  await p.locator(".g-slots button").nth(1).click()
  await expect(p.locator(".g-slots .filled")).toHaveCount(1)
  await build(p, ["꽝", "입니다"])
  await expect(model).toHaveText("저는 꽝입니다.")
  await expect(p.locator(".recorder")).toBeVisible()
  await fit(p)
  await audit(p)
  await advance(p)
  await expect(p.locator(".g-letters mark")).toHaveText(["ㅣ", "ㅇ"])
  await word(p, ".g-options", "예요").click()
  await advance(p)
  await btn(p, "Save and close lesson").click()
  await btn(p, "Today").click()
  await btn(p, "Resume lesson").click()
  await p.reload()
  await build(p, ["저는", "꽝", "예요"])
  await expect(p.locator(".g-feedback")).toContainText("ㅇ (ng)")
  await expect(p.locator(".recorder")).toHaveCount(0)
  await build(p, ["이에요"])
  await expect(model).toHaveText("저는 꽝이에요.")
  await btn(p, "Hear what each part means").click()
  await expect(p.locator(".g-breakdown .g-part b")).toHaveText(["저", "는", "꽝", "이에요"])
  await btn(p, "Try a different word").click()
  await word(p, ".g-swap", "예요").click()
  await expect(p.locator(".g-swap .g-model-text b")).toHaveText("저는 민지예요.")
  await fit(p)
  await p.locator(".g-picker").click()
  await p.locator("#g-noun").fill("Ria!")
  await expect(p.locator(".g-entry button[type=submit]")).toBeDisabled()
  await p.locator("#g-noun").fill("리아")
  await btn(p, "Use 리아").click()
  await expect(model).toHaveCount(0)
  await build(p, ["저는", "리아", "예요"])
  await expect(model).toHaveText("저는 리아예요.")
  await btn(p, "Save 저는 리아예요.").click()
  const log = await read(p)
  expect(log["saved.1-9"].value).toBe(true)
  expect(log["saved.1-1"].value).toBe(true)
  expect(log["card.1-1"].value).toBe("2026-11-01/1")
  expect(log["greeting.name"].value).toBe("리아")
  expect(log["done.1"].value).toBe("2026-11-01")
})

for (const day of [1, 2, 3, 4, 5, 6]) {
  test(
    "complete Greetings day " + day + " through meaning, assembly, unscripted speech and review",
    async ({ page: p }) => {
      test.setTimeout(100000)
      const errors = []
      p.on("pageerror", (e) => errors.push(e.message))
      p.on("response", (r) => {
        if (r.status() >= 400 && r.url().includes("/voices/")) errors.push(r.url())
      })
      const state = {
        "greeting.name": "꽝",
        "greeting.visit": "second",
        "greeting.country": "베트남",
        "greeting.role": "개발자",
        "greeting.city": "하노이",
      }
      await init(p, day, state)
      const log = await read(p)
      for (const s of greetingLesson(day, log)) {
        await expect(p.locator(".g-lesson h1")).toHaveText(s.title)
        await fit(p)
        if (s.kind === "learn") {
          await expect(p.locator(".g-term")).toHaveCount(s.terms.length)
          if (s.check) {
            await expect(p.locator(".g-model")).toHaveCount(0)
            await word(p, ".g-options", s.check.answer).click()
            await expect(p.locator(".g-feedback")).toHaveText(s.check.why)
          }
          if (s.result) await expect(p.locator(".g-model-text b")).toHaveText(s.result[1])
        } else if (s.kind === "build") {
          await expect(p.locator(".g-model")).toHaveCount(0)
          await build(p, s.tiles)
          await expect(p.locator(".g-model-text b")).toHaveText(s.goal[1])
          await expect(p.locator(".recorder")).toHaveCount(1)
          if (s.swap) {
            await btn(p, "Try a different word").click()
            await word(p, ".g-swap", swapCheck(s.swap, false).answer).click()
            await expect(p.locator(".g-swap .g-model-text b")).toHaveText(s.swap.answer[1])
          }
        } else {
          if (s.listen) {
            await expect(p.locator(".g-listen")).not.toContainText(s.listen[1])
            await expect(p.locator(".g-take")).toHaveCount(0)
            await btn(p, "Listen to Haru").click()
            if (s.meaningCheck) {
              const { answer, options } = s.meaningCheck
              await expect(p.locator(".g-picker")).toHaveCount(0)
              await btn(p, options[(answer + 1) % 3]).click()
              await expect(p.locator(".g-feedback.retry")).toBeVisible()
              await expect(p.locator(".g-take")).toHaveCount(0)
              await btn(p, options[answer]).click()
            }
            await btn(p, "Show text").click()
            await expect(p.locator(".g-transcript")).toContainText(s.listen[1])
            await btn(p, "Hide text").click()
          }
          await expect(p.locator(".g-take")).toBeVisible()
          await expect(p.locator(".g-lesson")).not.toContainText(s.goal[1])
          await btn(p, "Get a hint").click()
          await expect(p.locator(".g-finished")).not.toContainText(s.goal[1])
          await btn(p, "Show my line").click()
          await expect(p.locator(".g-model-text b")).toHaveText(s.goal[1])
          if (s.reply) {
            await advance(p)
            await expect(p.locator(".g-model-text b")).toHaveText(s.reply[1])
            if (day === 1) {
              await btn(p, /How do I say “Nice/).click()
              await btn(p, "Check how it sounds").click()
              await expect(p.locator(".g-study .g-model-text b")).toHaveText("반가워요!")
            }
          }
        }
        await fit(p)
        await advance(p)
      }
      const results = []
      for (let i = 0; i < 3; i++) {
        await expect(p.locator(".review-answer")).toHaveCount(0)
        await btn(p, "Reveal phrase").click()
        results.push(await p.locator(".review-answer [lang=ko]").first().innerText())
        await btn(p, "Hear what each part means").click()
        await expect(p.locator(".g-breakdown .g-rule")).toBeVisible()
        await fit(p)
        await p.locator(".rating .mint").click()
      }
      expect(results).toContain(personalReply(day, log)[1])
      await expect(p.locator(".finish-title")).toBeVisible()
      const updated = await read(p)
      expect(updated["done." + day].value).toBeTruthy()
      expect(updated["greeting." + day].value).toBe(true)
      expect(updated["card." + day + "-9"].value).toBeTruthy()
      expect(updated.resume.value).toBeNull()
      expect(errors).toEqual([])
    },
  )
}
