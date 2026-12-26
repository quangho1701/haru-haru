import { readFileSync, statSync } from "node:fs"
import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { fileURLToPath } from "node:url"
import { dirname, join } from "node:path"
import ts from "typescript"

// Compile just the local course modules in memory for Node without writing generated files.
const root = join(dirname(fileURLToPath(import.meta.url)), "..")
const data = join(root, "course")
const json = createRequire(join(data, "model.ts"))
const modules = new Map()
function course(name) {
  if (name.endsWith(".json")) return json(name)
  if (modules.has(name)) return modules.get(name)
  assert.match(name, /^\.\/(?:model|dialogue|state|hangul)$/)
  const source = readFileSync(join(data, name + ".ts"), "utf8")
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  })
  const exports = {}
  Function("exports", "require", outputText)(exports, course)
  modules.set(name, exports)
  return exports
}
const { days, studios, extra, byId, mainIds, normalize } = course("./model")
const { compose, keysFor } = course("./hangul")
const { respond, expectedTurns, useWeights } = course("./dialogue")
const { schedule, readReview, reviewLimit, dueCards, recommend, offset, streak, validLog } =
  course("./state")
assert.equal(days.length, 180)
assert.equal(studios.length, 30)
assert.equal(new Set(days.map((d) => d.title)).size, days.length)
assert.equal(new Set(days.map((d) => d.lines[0][1])).size, days.length)
const voices = new Set()
function checkClip(id) {
  assert.match(id, /^[a-zA-Z0-9-]+$/)
  const path = join(root, "public", "voices", id + ".mp3")
  assert(statSync(path).size > 700, id + " audio is missing")
  voices.add(id)
}
for (const [id, text] of [...Object.values(byId), ...Object.values(extra)]) {
  checkClip(id)
  assert.equal(compose(keysFor(text)), text, id + " keyboard round trip")
}
for (const [, , cards] of studios) {
  for (const [, id] of cards) checkClip(id)
}
for (let i = 44032; i <= 55203; i++) {
  const c = String.fromCharCode(i)
  assert.equal(compose(keysFor(c)), c, c)
}
const file = readFileSync(join(root, "public/brain/ko-128.bin"))
useWeights(
  JSON.parse(readFileSync(join(root, "public/brain/tokens.json"), "utf8")),
  file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
)
let transitions = 0
const log = {}
const start = "2026-01-01"
for (const [i, d] of days.entries()) {
  assert.equal(d.n, i + 1)
  assert.equal(d.lines.length, 8)
  d.lines.forEach(([id, ko, en, hint], j) => {
    assert.equal(id, d.n + "-" + j)
    assert(ko && en && hint, id)
  })
  for (const [input, phase, index, next] of [
    [0, "switch", 1, "react"],
    [1, "answer", 3, "ask"],
    [2, "answer", 4, "ask"],
    [5, "ask", 6, "done"],
  ]) {
    const line = d.lines[input]
    for (const text of [line[1], line[3], normalize(line[1])]) {
      const result = respond(text, d, phase)
      assert.equal(result.reply[0], d.lines[index][0], line[0])
      assert.equal(result.phase, next, line[0])
      transitions++
    }
  }
  for (const alternate of [false, true]) {
    for (const [phase, next] of [
      ["switch", "react"],
      ["react", "respond"],
      ["respond", "done"],
    ]) {
      const [input] = expectedTurns(d, phase, alternate)
      const result = respond(input[1], d, phase, { alternate })
      assert.equal(result.phase, next, d.title)
      if (phase === "switch") assert.equal(result.reply[0], d.lines[alternate ? 2 : 1][0])
      transitions++
    }
  }
  const options = [d, days[(d.n + 7) % 180], days[(d.n + 12) % 180]].map((x) => x.lines[6])
  for (const k of [1, 2])
    assert.equal(
      new Set(options.map((l) => normalize(l[k]))).size,
      3,
      d.title + " ambiguous listening options",
    )
  assert.equal(recommend(log), d.n)
  const day = offset(start, i),
    at = Date.now()
  const review = dueCards(log, day)
  assert(review.length <= reviewLimit(d.n), d.title + " review backlog")
  for (const id of [...review, ...mainIds(d)]) {
    const { due, level } = schedule(readReview(log, id), "good", day)
    log["card." + id] = { at, value: due + "/" + level }
  }
  log["done." + d.n] = { at, value: day }
  log["active." + day] = { at, value: true }
  assert.equal(streak(log, day), d.n)
  assert(validLog(log))
}
assert.equal(respond("오늘 점심 뭐 먹었어요?", days[0], "free").reply[0], "lunch")
assert.equal(respond("저는 수빈이에요.", days[0], "answer").phase, "ask")
assert.equal(respond("밥 먹어요.", days[0], "answer").phase, "answer")
assert.equal(respond("이름이 뭐예요?", days[0], "free").reply[1], "저는 하루예요.")
console.log(
  days.length +
    " days, " +
    studios.length +
    " Hangul sets, " +
    voices.size +
    " clips, " +
    transitions +
    " dialogue paths, 11,172 syllables and full-course review simulation passed.",
)
