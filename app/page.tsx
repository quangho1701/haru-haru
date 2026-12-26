import { getChatGPTUser } from "./chatgpt-auth"
import App from "./app"
export const dynamic = "force-dynamic"
export default async function Page() {
  const user = await getChatGPTUser()
  return <App account={user?.userId || ""} />
}
