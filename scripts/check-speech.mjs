import test from "node:test"
import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import ts from "typescript"
import { course, root } from "./load-course.mjs"
import { z } from "zod"
const { pitchTrack, pitchRate, direction, pitchMessage } = course("./pitch")
const {
  points,
  weakSounds,
  attempts,
  saveAttempt,
  soundFocus,
  drill,
  reference,
  comparisons,
  isolatedSound,
  heardAs,
} = course("./speech")
const { validLog } = course("./state")

const server = {}
const source = readFileSync(join(root, "lib/speech-server.ts"), "utf8")
Function(
  "exports",
  "require",
  ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
    },
  }).outputText,
)(server, (name) => (name === "zod" ? { z } : course(name.replace("../course/", "./"))))
const { speechPost } = server
const sample = {
  text: "카",
  expected_ipa: "kʰa",
  detected_ipa: "ka",
  accuracy: 0.46,
  is_scored: true,
  is_extra: false,
  is_missing: false,
  start_ms: 0,
  end_ms: 160,
}
const result = {
  text: "카",
  transcript: "가",
  overall: 0.46,
  accuracy: 0.46,
  completeness: 1,
  fluency: null,
  model_version: "test",
  speaking_rate: 2,
  target_speaking_rate: null,
  assessable: true,
  words: [
    {
      text: "카",
      is_error: true,
      is_scored: true,
      accuracy: 0.46,
      hesitation_ms: null,
      syllables: [sample],
    },
  ],
}
const clean = { ...result, overall: 1, words: [{ ...result.words[0], is_error: false }] }
test("use the model verdict, separate changed phones from liaisons, ambiguous or extra sounds", () => {
  assert.equal(soundFocus(sample), "ㅋ")
  assert.match(heardAs(sample), /ㄱ/)
  assert.equal(isolatedSound("ㅋ")[1], "카")
  assert.deepEqual(
    comparisons("받침 ㅂ").map((l) => l[1]),
    ["밥"],
  )
  assert.equal(soundFocus({ ...sample, expected_ipa: "k͈a" }), "ㄲ")
  assert.equal(soundFocus({ ...sample, expected_ipa: "ɾɯ", detected_ipa: "ɾu" }), "ㅡ")
  assert.equal(soundFocus({ ...sample, text: "이", expected_ipa: "mi", detected_ipa: "ni" }), "ㅁ")
  assert.equal(soundFocus({ ...sample, expected_ipa: "pap̚", detected_ipa: "pa" }), "받침 ㅂ")
  assert.equal(soundFocus({ ...sample, detected_ipa: "tu" }), "")
  assert.equal(soundFocus({ ...sample, is_extra: true }), "")
  assert.equal(points(clean)[0].flagged, false)
  assert.equal(points(result)[0].focus, "ㅋ")
  assert.deepEqual(
    comparisons("ㅋ").map((l) => l[1]),
    ["가", "카", "까"],
  )
  assert.equal(reference("__proto__"), undefined)
})
test("history is bounded, survives validation and forgets old errors after a clean retry", () => {
  const log = {}
  let at = Date.now() - 1000
  function add(a, id) {
    for (const [k, value] of Object.entries(saveAttempt(log, a, id))) log[k] = { value, at: ++at }
  }
  add(result, "1-5")
  add(result, "1-5")
  const [top] = weakSounds(attempts(log))
  assert.equal(top.count, 2)
  const chosen = drill(top.focus, top.ids, 1)
  assert.equal(chosen[0][1], "카")
  assert.ok(chosen.some((l) => l[0] === "1-5"))
  assert.equal(new Set(chosen.map((l) => l[1])).size, chosen.length)
  add({ ...result, overall: 0.9, words: [{ ...result.words[0], is_error: null }] }, "1-5")
  assert.equal(weakSounds(attempts(log))[0].count, 2)
  add(clean, "1-5")
  assert.equal(weakSounds(attempts(log)).length, 0)
  for (let n = 0; n < 220; n++) add({ ...result, text: "private", transcript: "secret" }, undefined)
  assert.equal(attempts(log).length, 200)
  assert.ok(validLog(log))
  assert.doesNotMatch(JSON.stringify(log), /private|secret|kʰa/)
  assert.equal(validLog({ "voice.200": { at, value: "invalid" } }), false)
  assert.deepEqual(attempts({ "voice.0": { at, value: "bad json" } }), [])
})
test("estimate pitch direction independently of absolute pitch, rejecting silence, noise and short clips", () => {
  function tone(low, change) {
    let phase = 0
    return Float32Array.from({ length: pitchRate }, (_, i) => {
      phase += (2 * Math.PI * (low + (change * Math.max(0, i / pitchRate - 0.7)) / 0.3)) / pitchRate
      return 0.4 * Math.sin(phase) + 0.08 * Math.sin(phase * 2)
    })
  }
  const a = pitchTrack(tone(130, 58)),
    b = pitchTrack(tone(240, -85))
  assert.equal(direction(a.end), "đi lên")
  assert.equal(direction(b.end), "đi xuống")
  assert.equal(direction(pitchTrack(tone(230, 0)).end), "khá ngang")
  assert.match(pitchMessage(a, b), /đi lên, mẫu đi xuống/)
  assert.equal(pitchTrack(new Float32Array(24000)), null)
  assert.equal(pitchTrack(tone(180, 0).slice(0, 800)), null)
  let n = 1
  assert.equal(
    pitchTrack(
      Float32Array.from({ length: 24000 }, () => (n = (n * 16807) % 2147483647) / 2147483647 - 0.5),
    ),
    null,
  )
})
const env = { LINGOLIX_API_KEY: "score-secret", OPENAI_API_KEY: "openai-secret" }
const site = "http://127.0.0.1:5184"
function post(
  action = "score&id=1-5",
  body = new Blob(["x".repeat(230)], { type: "audio/webm" }),
  origin = site,
  base = site,
) {
  return new Request(base + "/api/speech?action=" + action, {
    method: "POST",
    body,
    headers: {
      origin,
      "x-haru-speech": "1",
      "Content-Type": body instanceof Blob ? body.type : "application/json",
    },
  })
}
test("same-origin owner protection, invalid data and no API key never make a paid request", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () => {
    throw Error("unexpected outbound")
  })
  assert.equal(
    (await speechPost(post(undefined, undefined, "https://other.test"), env)).status,
    403,
  )
  assert.equal(
    (await speechPost(post(undefined, undefined, "https://haru.test", "https://haru.test"), env))
      .status,
    403,
  )
  assert.equal(
    (
      await speechPost(
        post(undefined, undefined, "https://haru.test", "https://haru.test"),
        { ...env, HARU_SPEECH_OWNER: "owner" },
        "other",
      )
    ).status,
    403,
  )
  assert.equal((await speechPost(post(), {})).status, 503)
  assert.equal((await speechPost(post("live", "{}"), env)).status, 400)
  assert.equal((await speechPost(post("coach", "{}"), env)).status, 400)
  assert.equal((await speechPost(post("score&id=constructor"), env)).status, 400)
  assert.equal(
    (await speechPost(post(undefined, new Blob(["x".repeat(3 * 1024 * 1024 + 1)])), env)).status,
    413,
  )
  assert.equal(f.mock.callCount(), 0)
})
test("Lingolix v4, Just Talk, silence, quota, malformed upstream, no retry, no secret leakage", async (t) => {
  const queue = [
    Response.json(
      { ...result, untrusted: "score-secret" },
      { headers: { "x-quota-remaining": "14.8" } },
    ),
    Response.json(result),
    Response.json({ ...result, assessable: false, reason: "noisy" }),
    Response.json({ message: "score-secret" }, { status: 402 }),
    Response.json({ assessable: true }),
  ]
  const f = t.mock.method(globalThis, "fetch", async () => queue.shift())
  const scored = await (await speechPost(post(), env)).json()
  assert.equal(scored.remaining, 14.8)
  assert.equal(scored.fluency, null)
  assert.doesNotMatch(JSON.stringify(scored), /secret/)
  const [url, request] = f.mock.calls[0].arguments
  assert.equal(url, "https://api.lingolix.com/api/pronunciation/v4/check")
  assert.equal(request.headers.Authorization, "Bearer score-secret")
  assert.equal(request.body.get("language_code"), "ko")
  assert.equal(request.body.get("sentence"), "이름이 어떻게 되세요?")
  assert.equal(request.body.get("speechdata").name, "speech.webm")
  await speechPost(post("score&id=free"), env)
  assert.ok(!f.mock.calls[1].arguments[1].body.has("sentence"))
  assert.deepEqual(await (await speechPost(post(), env)).json(), { error: "noisy" })
  assert.deepEqual(await (await speechPost(post(), env)).json(), { error: "quota" })
  assert.equal((await speechPost(post(), env)).status, 502)
  assert.equal(f.mock.callCount(), 5)
})
test("personalized grading uses the exact sentence and rejects missing or invalid custom nouns", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () => Response.json(result))
  async function score(id, word) {
    const req = post("score&id=" + id)
    if (word) req.headers.set("X-Haru-Noun", encodeURIComponent(word))
    assert.doesNotMatch(req.url, /%[a-f0-9]{2}/i)
    return (await speechPost(req, env)).status
  }
  const samples = [
    ["g-name-say-kkwang", undefined, "저는 꽝이에요."],
    ["g-formal-say-gwang", undefined, "저는 광입니다."],
    ["g-name-say-minji", undefined, "저는 민지예요."],
    ["local-name", "린", "저는 린이에요."],
    ["local-name", "리아", "저는 리아예요."],
    ["local-formal", "주원", "저는 주원입니다."],
    ["local-city", "하이퐁", "하이퐁에 살아요."],
    ["g-favorite-say-bitieseu", undefined, "저는 비티에스 좋아해요."],
    ["local-favorite", "세븐틴", "저는 세븐틴 좋아해요."],
    ["7-10", undefined, "또 뭘 좋아해요?"],
  ]
  for (const [id, word, expected] of samples) {
    assert.equal(await score(id, word), 200, id)
    assert.equal(f.mock.calls.at(-1).arguments[1].body.get("sentence"), expected)
  }
  for (const [id, word] of [
    ["local-name"],
    ["local-word", "린"],
    ["local-name", "A"],
    ["local-name", "홍 길동"],
    ["local-name", "린".repeat(17)],
    ["1-0", "이름"],
    ["1-9"],
    ["free", "이름"],
  ]) {
    assert.equal(await score(id, word), 400, id)
  }
  assert.equal(f.mock.callCount(), samples.length)
})
test("server constrains Realtime model, VAD, lesson and coach token budget", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("/calls")
      ? new Response("v=0 answer")
      : Response.json({ output: [{ content: [{ type: "output_text", text: "Học tiếp" }] }] }),
  )
  const r = await speechPost(
    post("live", JSON.stringify({ sdp: "v=0\nm=audio", day: 1, slow: true, model: "custom" })),
    env,
  )
  assert.deepEqual(await r.json(), { sdp: "v=0 answer" })
  const config = JSON.parse(f.mock.calls[0].arguments[1].body.get("session"))
  assert.match(config.instructions, /이름이 뭐예요/)
  assert.equal(config.model, "gpt-realtime-2.1-mini")
  assert.equal(config.audio.input.turn_detection.create_response, false)
  assert.ok(config.max_output_tokens <= 240)
  const coach = await speechPost(
    post(
      "coach",
      JSON.stringify({ day: 1, turns: [{ who: "You", text: "민지예요." }], ignored: "dropped" }),
    ),
    env,
  )
  assert.deepEqual(await coach.json(), { text: "Học tiếp" })
  const body = JSON.parse(f.mock.calls[1].arguments[1].body)
  assert.doesNotMatch(body.input, /dropped/)
  assert.ok(body.max_output_tokens <= 320)
  assert.equal(body.store, false)
})
test("focused Realtime sessions have only the lesson role and server-owned partner lines", async (t) => {
  const f = t.mock.method(globalThis, "fetch", async () => new Response("v=0 answer"))
  const request = (day) =>
    speechPost(
      post(
        "live",
        JSON.stringify({
          sdp: "v=0\nm=audio",
          day,
          slow: true,
          lesson: true,
          instructions: "injected",
        }),
      ),
      env,
    )
  assert.equal((await request(13)).status, 400)
  assert.equal((await request(1)).status, 200)
  assert.equal((await request(7)).status, 200)
  assert.equal(f.mock.callCount(), 2)
  const [a, b] = f.mock.calls.map((c) => JSON.parse(c.arguments[1].body.get("session")))
  assert.equal(a.audio.input.turn_detection.create_response, false)
  assert.equal(a.audio.input.turn_detection.interrupt_response, false)
  assert.deepEqual(a.instructions.split("\n").slice(-3), [
    "안녕하세요!",
    "이름이 어떻게 되세요?",
    "저는 하루입니다.",
  ])
  assert.doesNotMatch(a.instructions, /injected|뭐예요|민지|ask one related question/)
  assert.match(b.instructions, /뭘 좋아해요/)
  assert.doesNotMatch(b.instructions, /과일|사과/)
})
