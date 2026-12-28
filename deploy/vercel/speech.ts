import { createHmac, timingSafeEqual } from "node:crypto"
import type { IncomingMessage, ServerResponse } from "node:http"
import rawBody from "raw-body"
import { speechPost } from "../../lib/speech-server"

const origin = "https://haru-everyday-korean.vercel.app"
const cookieName = "__Host-haru-voice"
const lifetime = 30 * 86400
const tag = (secret: string, purpose: string) =>
  createHmac("sha256", secret)
    .update("haru-v1/" + purpose)
    .digest("hex")

function same(a: string, b: string) {
  const input = Buffer.from(a)
  const expected = Buffer.from(b)
  return input.length === expected.length && timingSafeEqual(input, expected)
}
function paired(cookies: string, secret: string) {
  const cookie = cookies.split(/;\s*/).find((p) => p.startsWith(cookieName + "="))
  if (!cookie) return false
  const token = cookie.slice(cookieName.length + 1)
  const match = /^(\d{10})\.([a-f0-9]{64})$/.exec(token)
  if (!match || Number(match[1]) <= Date.now() / 1000) return false
  return same(match[2], tag(secret, "device/" + match[1]))
}

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("Content-Type", "application/json; charset=utf-8")
  res.setHeader("Cache-Control", "private, no-store")
  res.setHeader("X-Content-Type-Options", "nosniff")
  function reply(status: number, message: object) {
    res.statusCode = status
    res.end(JSON.stringify(message))
  }
  function setCookie(token: string) {
    res.setHeader(
      "Set-Cookie",
      cookieName +
        "=" +
        token +
        "; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=" +
        (token ? lifetime : 0),
    )
  }
  if (req.method !== "POST") return reply(405, { error: "method" })
  // Never trust an identity header, a user-supplied redirect or a forwarded host.
  if (
    req.headers.host !== new URL(origin).host ||
    req.headers.origin !== origin ||
    req.headers["x-haru-speech"] !== "1"
  )
    return reply(403, { error: "private" })
  const secret = process.env.HARU_DEVICE_SECRET?.trim()
  if (!secret || !/^[a-f0-9]{64}$/.test(secret)) return reply(503, { error: "disabled" })
  try {
    const params = new URL(req.url || "/", origin).searchParams
    const action = params.get("action")
    const authenticated = paired(req.headers.cookie || "", secret)
    if (action === "session") return reply(200, { paired: authenticated })
    if (action === "unpair") {
      setCookie("")
      return reply(200, { paired: false })
    }
    const type = req.headers["content-type"] || ""
    if (action === "pair") {
      if (type !== "text/plain") return reply(400, { error: "input" })
      const code = (await rawBody(req, { limit: 128, encoding: "utf-8" }))
        .replace(/[\s-]/g, "")
        .toLowerCase()
      // The private QR contains a 96-bit pairing code, never a provider key
      // or the secret used for the independent, expiring device cookie.
      if (!same(code, tag(secret, "pair").slice(0, 24))) return reply(403, { error: "code" })
      const expires = Math.floor(Date.now() / 1000) + lifetime
      setCookie(expires + "." + tag(secret, "device/" + expires))
      return reply(200, { paired: true })
    }
    if (!authenticated) return reply(403, { error: "private" })
    if (action !== "live" && action !== "score" && action !== "coach")
      return reply(400, { error: "input" })
    const body = await rawBody(req, {
      limit: action === "score" ? 3 * 1024 * 1024 : action === "live" ? 36000 : 16000,
    })
    const request = new Request(origin + "/api/speech?" + params, {
      method: "POST",
      headers: {
        Origin: origin,
        "X-Haru-Speech": "1",
        "Content-Type": type,
        "X-Haru-Noun": String(req.headers["x-haru-noun"] || ""),
      },
      body: new Uint8Array(body),
    })
    const result = await speechPost(
      request,
      {
        LINGOLIX_API_KEY: process.env.LINGOLIX_API_KEY,
        OPENAI_API_KEY: process.env.OPENAI_API_KEY,
        HARU_SPEECH_OWNER: "paired-device",
      },
      "paired-device",
    )
    res.statusCode = result.status
    res.end(await result.text())
  } catch (e) {
    if (e && typeof e === "object" && "status" in e && e.status === 413)
      return reply(413, { error: "size" })
    return reply(400, { error: "input" })
  }
}
