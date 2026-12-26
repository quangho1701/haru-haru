import { getChatGPTUser } from "@/app/chatgpt-auth"
import { getDb } from "@/db"
import { progress } from "@/db/schema"
import { and, eq } from "drizzle-orm"
import { merge, validLog } from "@/course/state"

export const dynamic = "force-dynamic"
const reply = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } })
const load = async (uid: string) =>
  getDb().select().from(progress).where(eq(progress.owner, uid)).get()

export async function GET() {
  const user = await getChatGPTUser()
  if (!user) return reply({ error: "Sign in to sync." }, 401)
  const row = await load(user.userId)
  return reply({ state: row ? JSON.parse(row.state) : {} })
}
export async function POST(req: Request) {
  try {
    return await save(req)
  } catch (err) {
    if (process.env.NODE_ENV === "development") console.error("Progress write failed", err)
    return reply({ error: "Progress will sync on retry." }, 503)
  }
}
async function save(req: Request) {
  const origin = req.headers.get("origin")
  const local =
    origin === new URL(req.url).origin &&
    req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() === "application/json"
  const user = await getChatGPTUser()
  const limit = local && user ? 1450000 : 4096
  // Finish reading small invalid requests too, so the next POST can reuse the connection.
  const reader = req.body?.getReader()
  const decoder = new TextDecoder()
  let length = 0,
    data = ""
  if (reader)
    while (true) {
      const { done, value } = await reader.read()
      if (done) {
        data += decoder.decode()
        break
      }
      length += value.byteLength
      if (length > limit) {
        await reader.cancel()
        break
      }
      if (local && user) data += decoder.decode(value, { stream: true })
    }
  if (!local) return reply({ error: "Invalid origin or body" }, 403)
  if (!user) return reply({ error: "Sign in to sync." }, 401)
  if (length > limit) return reply({ error: "Backup too large." }, 413)
  let patch
  try {
    patch = JSON.parse(data)
  } catch {
    return reply({ error: "Invalid JSON" }, 400)
  }
  if (!validLog(patch)) return reply({ error: "Invalid progress." }, 422)
  const owner = user.userId
  for (let retry = 0; retry < 4; retry++) {
    const row = await load(owner)
    const state = merge(row ? JSON.parse(row.state) : {}, patch)
    const payload = JSON.stringify(state)
    if (!validLog(state) || new TextEncoder().encode(payload).length > 1450000)
      return reply({ error: "Backup too large." }, 413)
    if (row?.state === payload) return reply({ state })
    const written = row
      ? await getDb()
          .update(progress)
          .set({ state: payload, revision: row.revision + 1 })
          .where(and(eq(progress.owner, owner), eq(progress.revision, row.revision)))
          .run()
      : await getDb().insert(progress).values({ owner, state: payload }).onConflictDoNothing().run()
    if (written.meta.changes === 1) return reply({ state })
  }
  return reply({ error: "Please retry." }, 409)
}
