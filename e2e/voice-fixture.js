import { expect } from "@playwright/test"

function report() {
  const words = ["안녕하세요!", "이름이", "뭐예요?"].map((text, i) => ({
    text,
    accuracy: i === 0 ? 0.62 : 1,
    is_error: i === 0,
    is_scored: true,
    hesitation_ms: i === 1 ? 400 : null,
    syllables: [...text.replace(/[!?]/g, "")].map((c, k) => ({
      text: c,
      expected_ipa: c === "하" ? "ha" : "i",
      detected_ipa: c === "하" ? "a" : "i",
      accuracy: c === "하" ? 0.62 : 1,
      is_scored: true,
      is_extra: false,
      is_missing: false,
      start_ms: k * 95,
      end_ms: (k + 1) * 95,
    })),
  }))
  return {
    overall: 0.83,
    accuracy: 0.87,
    fluency: 0.72,
    completeness: 1,
    remaining: 14.8,
    transcript: "안녕하세요! 이름이 뭐예요?",
    text: "안녕하세요! 이름이 뭐예요?",
    model_version: "test",
    speaking_rate: 3.2,
    target_speaking_rate: 3.42,
    words,
  }
}
export async function app(p, baseURL, opts = {}) {
  const calls = []
  const origin = new URL(baseURL).origin
  await p.route("**/*", async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (url.origin !== origin) return route.abort()
    if (!url.pathname.startsWith("/api/")) return route.continue()
    if (url.pathname !== "/api/speech" || req.headers()["x-haru-speech"] !== "1")
      return route.abort()
    const action = url.searchParams.get("action")
    if (action === "session") return route.fulfill({ json: { paired: true } })
    calls.push([action, url.searchParams.get("id")])
    if (action === "live") return route.fulfill({ json: { sdp: "v=0 mock" } })
    if (action === "coach") return route.fulfill({ json: { text: "Hãy nói chậm cả cụm." } })
    if (opts.error) return route.fulfill({ status: 422, json: { error: opts.error } })
    return route.fulfill({ json: report() })
  })
  // No physical microphone, external APIs or real RTC connection in browser tests.
  await p.addInitScript(({ deny, real }) => {
    let mic
    window.hasNativeRecorder = typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices
    window.closedPeers = 0
    window.mockReplies = 0
    window.responseRequests = []
    window.stops = 0
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        async getUserMedia() {
          if (deny) throw new Error("Permission denied")
          if (real) {
            const ctx = new AudioContext()
            await ctx.resume()
            const target = ctx.createMediaStreamDestination()
            const tone = ctx.createOscillator()
            tone.frequency.value = 180
            tone.connect(target)
            tone.start()
            return target.stream
          }
          const sample = await (await fetch("/voices/1-0.mp3")).blob()
          const track = { enabled: true, stop: () => window.stops++ }
          mic = { sample, getTracks: () => [track], getAudioTracks: () => [track] }
          return mic
        },
      },
    })
    if (!real)
      window.MediaRecorder = class {
        constructor(src) {
          this.src = src
          this.mimeType = "audio/mpeg"
        }
        start() {
          this.state = "recording"
        }
        stop() {
          this.state = "inactive"
          queueMicrotask(() => {
            this.ondataavailable?.({ data: this.src.sample })
            this.onstop?.()
          })
        }
      }
    window.RTCPeerConnection = class {
      addTrack(track) {
        window.track = track
      }
      createDataChannel() {
        const dc = (this.dc = {
          readyState: "open",
          close: () => {
            dc.readyState = "closed"
          },
          send: (data) => {
            if (JSON.parse(data).type === "response.create") {
              window.mockReplies++
              window.responseRequests.push(JSON.parse(data).response)
            }
          },
        })
        window.emit = (type, fields = {}) =>
          dc.onmessage({ data: JSON.stringify({ type, ...fields }) })
        return dc
      }
      async createOffer() {
        return { sdp: "v=0 mock" }
      }
      async setLocalDescription() {}
      async setRemoteDescription() {
        window.emit("session.created")
      }
      close() {
        window.closedPeers++
      }
    }
  }, opts)
  await p.goto("/" + (opts.url || "#practice/shadow/1"))
  await expect(p.locator(".application")).toHaveAttribute("aria-busy", "false")
  return calls
}
