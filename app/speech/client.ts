const hints: Record<string, string> = {
  private: "Chỉ dùng được trên máy cá nhân hoặc tài khoản được cấp quyền.",
  disabled: "Máy chủ chưa bật tính năng này. Bạn vẫn có thể luyện theo mẫu.",
  access: "Khóa API không hợp lệ hoặc tài khoản chưa được cấp quyền.",
  quota: "Đã hết số phút trong gói. Bạn vẫn có thể luyện ngữ điệu trên máy.",
  limit: "Đã chạm giới hạn lượt gọi hoặc hạn mức tài khoản. Không tự động thử lại.",
  noisy: "Nhiều tạp âm. Hãy đến chỗ yên tĩnh và thu lại.",
  silence: "Chưa nghe rõ giọng. Thử nói gần mic hơn rồi thu lại.",
  unclear: "Không đủ dữ liệu để chấm. Hãy thu lại một câu ngắn bằng tiếng Hàn.",
  size: "Bản thu quá lớn. Thử một câu ngắn hơn.",
  recording: "Định dạng không được hỗ trợ hoặc bản thu quá ngắn.",
  rejected: "Dịch vụ chưa nhận được dữ liệu phù hợp. Thử lại với một lượt mới.",
  network: "Không kết nối được. Kiểm tra mạng và thử lại khi sẵn sàng.",
  provider: "Dịch vụ tạm thời không khả dụng.",
  format: "Chưa đọc được kết quả nên Haru không hiển thị điểm.",
}
export async function speechRequest<T>(
  action: "coach" | "score" | "live",
  data: unknown,
  signal: AbortSignal,
  id = "free",
  noun?: string,
): Promise<T> {
  const file = data instanceof Blob
  const path = "/api/speech?action=" + action + (file ? "&id=" + encodeURIComponent(id) : "")
  const provider = action === "score" ? "Lingolix" : "OpenAI"
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), 26000)
  const cancel = () => controller.abort()
  signal.addEventListener("abort", cancel)
  try {
    const res = await fetch(path, {
      method: "POST",
      headers: {
        "X-Haru-Speech": "1",
        "Content-Type": file ? data.type : "application/json",
        ...(file && noun ? { "X-Haru-Noun": encodeURIComponent(noun) } : {}),
      },
      body: file ? data : JSON.stringify(data),
      signal: controller.signal,
      cache: "no-store",
      redirect: "error",
    })
    if (
      res.status === 404 ||
      res.status === 405 ||
      !res.headers.get("content-type")?.includes("application/json")
    )
      throw Error(hints.disabled)
    const payload = (await res.json()) as { error?: string }
    if (res.status === 403 && payload.error === "private")
      window.dispatchEvent(new Event("haru-device-locked"))
    if (!res.ok) throw Error(hints[payload?.error ?? ""] ?? hints.provider)
    return payload as T
  } catch (e) {
    throw Error(
      provider +
        " · " +
        (e instanceof Error && Object.values(hints).includes(e.message)
          ? e.message
          : hints.network),
    )
  } finally {
    clearTimeout(timer)
    signal.removeEventListener("abort", cancel)
  }
}
export function newRecorder(stream: MediaStream) {
  const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/ogg;codecs=opus"].find((t) =>
    MediaRecorder.isTypeSupported?.(t),
  )
  return new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
}
