"use client"
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react"
import { CheckCircle2, KeyRound } from "lucide-react"

type Action = "session" | "pair" | "unpair"
type Device = {
  status: "checking" | "locked" | "ready" | "offline"
  error: string
  request: (action: Action, code?: string) => Promise<void>
}
// Only the Vercel entry point provides this context. The Worker already
// authenticates local and signed-in users using its own server policy.
const Context = createContext<Device | null>(null)

async function send(action: Action, code = "") {
  const response = await fetch("/api/speech?action=" + action, {
    method: "POST",
    headers: { "X-Haru-Speech": "1", "Content-Type": "text/plain" },
    credentials: "same-origin",
    redirect: "error",
    cache: "no-store",
    body: code,
    signal: AbortSignal.timeout(10000),
  })
  const data = (await response.json()) as { paired?: boolean; error?: string }
  if (data.error === "code") return "wrong"
  if (!response.ok || typeof data.paired !== "boolean") throw Error("unavailable")
  return data.paired ? "ready" : "locked"
}

export function DeviceProvider({
  initialCode,
  children,
}: {
  initialCode: string
  children: ReactNode
}) {
  const [status, set] = useState<Device["status"]>("checking")
  const [error, warn] = useState("")
  const pending = useRef(false)
  const request = useCallback(async (action: Action, code = "") => {
    if (pending.current) return
    pending.current = true
    set("checking")
    warn("")
    try {
      const result = await send(action, code)
      if (result === "wrong") {
        set("locked")
        warn("Mã chưa đúng. Kiểm tra mã riêng đi kèm QR của bạn.")
      } else if (action === "pair" && (await send("session")) !== "ready") {
        set("locked")
        warn("Trình duyệt chưa lưu được quyền truy cập. Hãy cho phép cookie và quét lại.")
      } else {
        set(result)
      }
    } catch {
      set("offline")
      warn("Chưa kết nối được với máy chủ. Bạn vẫn có thể luyện theo mẫu.")
    } finally {
      pending.current = false
    }
  }, [])
  useEffect(() => {
    const expired = () => set("locked")
    const restore = () => {
      if (location.hash.startsWith("#pair/")) {
        const code = location.hash.slice(6)
        history.replaceState(null, "", "/#practice")
        window.dispatchEvent(new PopStateEvent("popstate"))
        void request("pair", code)
      }
    }
    window.addEventListener("haru-device-locked", expired)
    window.addEventListener("hashchange", restore)
    let mounted = true
    queueMicrotask(() => {
      if (mounted) void request(initialCode ? "pair" : "session", initialCode)
    })
    return () => {
      mounted = false
      window.removeEventListener("haru-device-locked", expired)
      window.removeEventListener("hashchange", restore)
    }
  }, [initialCode, request])
  return <Context.Provider value={{ status, error, request }}>{children}</Context.Provider>
}

export function DeviceAccess({
  children,
  settings = false,
}: {
  children?: ReactNode
  settings?: boolean
}) {
  const device = useContext(Context)
  const [expanded, toggle] = useState(false)
  if (!device) return children ?? null
  const { status, error, request } = device
  if (status === "ready") {
    if (children) return children
    return (
      <div className="device-ready" lang="vi">
        <span role="status">
          <CheckCircle2 size={18} /> Đã mở luyện nói AI
        </span>
        {settings && (
          <button className="text-link" onClick={() => request("unpair")}>
            Khóa trên máy này
          </button>
        )}
      </div>
    )
  }
  return (
    <div className="device-pair" lang="vi">
      {status === "checking" ? (
        <small role="status">Đang kiểm tra quyền luyện nói…</small>
      ) : status === "offline" ? (
        <button className="text-link" onClick={() => request("session")}>
          Kiểm tra lại kết nối
        </button>
      ) : (
        <>
          <button className="text-link" aria-expanded={expanded} onClick={() => toggle(!expanded)}>
            <KeyRound size={18} /> Mở luyện nói AI trên máy này
          </button>
          {expanded && (
            <form
              onSubmit={(event) => {
                event.preventDefault()
                const field = event.currentTarget.elements.namedItem("code") as HTMLInputElement
                void request("pair", field.value)
                field.value = ""
              }}
            >
              <label>
                Quét QR riêng bằng camera điện thoại hoặc nhập mã đi kèm.
                <input
                  type="password"
                  className="entry"
                  name="code"
                  autoComplete="off"
                  placeholder="Mã riêng của Haru"
                  minLength={24}
                  maxLength={40}
                  required
                />
              </label>
              <small>Trình duyệt ghi nhớ quyền trong 30 ngày. Chỉ mở trên máy cá nhân.</small>
              <button type="submit" className="btn primary small">
                Mở trên thiết bị này
              </button>
            </form>
          )}
        </>
      )}
      {error && <small role="alert">{error}</small>}
    </div>
  )
}
