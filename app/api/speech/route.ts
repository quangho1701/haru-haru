import { env } from "cloudflare:workers"
import { getChatGPTUser } from "@/app/chatgpt-auth"
import { speechPost, type SpeechEnv } from "@/lib/speech-server"

export const dynamic = "force-dynamic"
export async function POST(request: Request) {
  const config = env as Cloudflare.Env & SpeechEnv
  const user = config.HARU_SPEECH_OWNER ? await getChatGPTUser() : null
  return speechPost(request, config, user?.userId)
}
