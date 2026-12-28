import { test } from "node:test"
import assert from "node:assert/strict"
import { createHmac } from "node:crypto"
import { createRequire } from "node:module"
import { createServer, request } from "node:http"
import { build } from "esbuild"
import { join } from "node:path"
import { root } from "./load-course.mjs"

const host = "haru-everyday-korean.vercel.app"
const device = "b".repeat(64)
const tag = (text) =>
  createHmac("sha256", device)
    .update("haru-v1/" + text)
    .digest("hex")
const { outputFiles } = await build({
  entryPoints: [join(root, "deploy/vercel/speech.ts")],
  bundle: true,
  platform: "node",
  format: "cjs",
  write: false,
})
const mod = { exports: {} }
const env = {
  HARU_DEVICE_SECRET: device,
  OPENAI_API_KEY: "test-only",
  LINGOLIX_API_KEY: "test-only",
}
Function(
  "module",
  "exports",
  "require",
  "process",
  outputFiles[0].text,
)(mod, mod.exports, createRequire(import.meta.url), { ...process, env })
const server = createServer(mod.exports.default)

function post(action, body = "", headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request(
      {
        hostname: "127.0.0.1",
        port: server.address().port,
        method: "POST",
        path: "/api/speech?action=" + action,
        headers: {
          host,
          origin: "https://" + host,
          "x-haru-speech": "1",
          "content-type": "text/plain",
          ...headers,
        },
      },
      (res) => {
        let data = ""
        res.setEncoding("utf-8")
        res.on("data", (s) => {
          data += s
        })
        res.on("end", () =>
          resolve({
            status: res.statusCode,
            data: JSON.parse(data),
            cookie: res.headers["set-cookie"]?.[0],
            cache: res.headers["cache-control"],
          }),
        )
      },
    )
    req.on("error", reject)
    req.end(body)
  })
}

test("Vercel private speech pairing, expiry, anonymous and cross-origin denial, bounded payloads", async (t) => {
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok))
  t.after(() => server.close())
  t.mock.method(globalThis, "fetch", () => {
    throw Error("Unexpected provider request")
  })
  const code = tag("pair").slice(0, 24)
  assert.equal((await post("session")).data.paired, false)
  for (const action of ["live", "coach", "score"]) {
    assert.equal((await post(action, "{}", { "x-user-id": "paired-device" })).status, 403)
  }
  for (const headers of [
    { host: "localhost" },
    { origin: "https://example.org" },
    { "x-haru-speech": "" },
  ]) {
    assert.equal((await post("pair", code, headers)).status, 403)
  }
  assert.equal((await post("pair", "1234")).cookie, undefined)
  assert.equal((await post("pair", "a".repeat(129))).status, 413)
  const login = await post("pair", code.toUpperCase().match(/.{4}/g).join(" "))
  assert.deepEqual(login.data, { paired: true })
  assert.match(login.cache, /no-store/)
  assert.match(
    login.cookie,
    /^__Host-haru-voice=.*; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=2592000$/,
  )
  const cookie = login.cookie.split(";")[0]
  assert.equal(cookie.includes(code), false)
  assert.equal((await post("session", "", { cookie })).data.paired, true)
  const past = Math.floor(Date.now() / 1000) - 10
  const old = "__Host-haru-voice=" + past + "." + tag("device/" + past)
  assert.equal((await post("session", "", { cookie: old })).data.paired, false)
  assert.equal((await post("live", "", { cookie: cookie + "0" })).status, 403)
  assert.equal((await post("score", "", { cookie })).data.error, "recording")
  assert.equal(
    (await post("live", "{}", { cookie, "content-type": "application/json" })).data.error,
    "input",
  )
  assert.equal((await post("coach", "a".repeat(16001), { cookie })).status, 413)
  assert.match((await post("unpair", "", { cookie })).cookie, /Max-Age=0/)
  env.HARU_DEVICE_SECRET = ""
  assert.equal((await post("session", "", { cookie })).status, 503)
  assert.equal(globalThis.fetch.mock.callCount(), 0)
})
