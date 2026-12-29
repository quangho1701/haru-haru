"use client"
import { useEffect, useRef, useState } from "react"
import { Check, Eye, EyeOff, Phone, PhoneOff } from "lucide-react"
import { lessonCall } from "@/course/greeting-lines"
import type { CoursePhrase } from "@/course/greetings"
import { useHaru } from "../store"
import { Friend } from "../bits"
import { Aligned, Meaning } from "../greeting-breakdown"
import { DeviceAccess } from "./device"
import { createCall, maxSeconds, type Stage } from "./call"

const labels: Record<Stage, [string, string]> = {
  connecting: ["Connecting…", "Đang kết nối…"],
  waiting: ["One moment…", "Chờ một chút…"],
  partner: ["Haru is speaking", "Haru đang nói"],
  listening: ["Your turn", "Đến lượt bạn"],
  speaking: ["Listening…", "Đang nghe…"],
  ended: ["Mic off", "Mic đã tắt"],
}

export function LessonLive({
  day,
  phrases,
  vi,
  next,
}: {
  day: number
  phrases: CoursePhrase[]
  vi: boolean
  next: () => void
}) {
  const { log, stop, activity } = useHaru()
  const [stage, set] = useState<Stage>()
  const [message, note] = useState("")
  const [left, tick] = useState(maxSeconds)
  const [count, advance] = useState(0)
  const [slow, pace] = useState(true)
  const [hint, show] = useState(false)
  const [spoken, add] = useState<string[]>([])
  const player = useRef<HTMLAudioElement>(null)
  const current = useRef<ReturnType<typeof createCall> | null>(null)
  const [plan] = useState(() => lessonCall(day, log))
  const active = !!stage && stage !== "ended"
  const complete = count === plan.learner.length && !active && !message
  const turn = phrases[plan.learner[count]]
  const mine = stage === "listening" || stage === "speaking"
  const t = (en: string, local: string) => (vi ? local : en)
  useEffect(() => {
    const hangup = () => current.current?.close("Đã dừng cuộc gọi khi bạn rời màn hình.")
    const hidden = () => {
      if (document.hidden) hangup()
    }
    window.addEventListener("haru-pause", hangup)
    window.addEventListener("pagehide", hangup)
    document.addEventListener("visibilitychange", hidden)
    return () => {
      const call = current.current
      current.current = null
      call?.close()
      window.removeEventListener("haru-pause", hangup)
      window.removeEventListener("pagehide", hangup)
      document.removeEventListener("visibilitychange", hidden)
    }
  }, [])

  function start() {
    if (!player.current || current.current) return
    stop()
    window.dispatchEvent(new Event("haru-clip"))
    advance(0)
    show(false)
    add([])
    note("")
    tick(maxSeconds)
    const ids = new Map<string, number>()
    const call = createCall(
      day,
      slow,
      player.current,
      {
        tick,
        stage: set,
        ended(reason) {
          if (current.current !== call) return
          current.current = null
          note(reason)
          set("ended")
        },
        turn(item) {
          if (current.current !== call || item.who !== "You") return
          if (!ids.has(item.id)) {
            ids.set(item.id, ids.size)
            if (ids.size === 1) activity()
            show(false)
            advance(ids.size)
          }
          const n = ids.get(item.id)!
          if (item.text)
            add((list) => {
              const copy = list.slice()
              copy[n] = item.text
              return copy
            })
        },
      },
      plan,
    )
    current.current = call
    void call.start()
  }

  return (
    <section className="g-lesson" lang={vi ? "vi" : "en"}>
      <header className="g-heading">
        <h1>{t("Live practice", "Luyện trực tiếp")}</h1>
        <Friend kind="speak" size={56} />
      </header>
      <audio ref={player} autoPlay playsInline />
      <div className="panel g-card g-live">
        <div className="spread">
          <span className="eyebrow">OpenAI Realtime</span>
          <b>
            {count} / 3 · {left}s
          </b>
        </div>
        {active && stage ? (
          <>
            <div className={"call-now " + stage}>
              <div className="live-wave" aria-hidden="true">
                {[12, 25, 40, 32, 19, 42, 26, 12].map((height, i) => (
                  <i key={i} style={{ height, animationDelay: i * 0.12 + "s" }} />
                ))}
              </div>
              <h2 role="status">{labels[stage][vi ? 1 : 0]}</h2>
              {mine && turn ? (
                <p>{turn.prompt[vi ? 1 : 0]}</p>
              ) : (
                <small>{t("Mic off", "Mic đã tắt")}</small>
              )}
            </div>
            {mine && turn && (
              <>
                <button className="text-link" aria-expanded={hint} onClick={() => show(!hint)}>
                  {hint ? <EyeOff size={17} /> : <Eye size={17} />}
                  {hint ? t("Hide hint", "Ẩn gợi ý") : t("Show hint", "Gợi ý")}
                </button>
                {hint && <Aligned phrase={turn} vi={vi} quiet />}
              </>
            )}
            <button onClick={() => current.current?.close()} className="btn mic-button">
              <PhoneOff />
              {t("End call", "Kết thúc cuộc gọi")}
            </button>
          </>
        ) : (
          <>
            <h2>
              {complete
                ? t("Three turns complete", "Đã luyện đủ ba lượt")
                : t("Just these three sentences", "Chỉ ba câu vừa học")}
            </h2>
            <ol className="g-live-list">
              {plan.learner.map((index, n) => (
                <li key={index}>
                  <span aria-hidden="true">{n < count ? <Check size={17} /> : n + 1}</span>
                  <div>
                    <Meaning phrase={phrases[index]} vi={vi} />
                    {spoken[n] && <small lang="ko">{spoken[n]}</small>}
                  </div>
                </li>
              ))}
            </ol>
            {spoken.some(Boolean) && (
              <small>
                {t("Automatic transcripts may be inaccurate.", "Bản chép tự động có thể sai.")}
              </small>
            )}
            {message && (
              <p role="alert" lang="vi">
                {message}
              </p>
            )}
            {complete && (
              <button className="btn primary" onClick={next}>
                {t("Finish lesson", "Hoàn thành bài")}
              </button>
            )}
            {!complete && (
              <div className="seg" role="group" aria-label={t("Voice speed", "Tốc độ giọng nói")}>
                <button aria-pressed={slow} onClick={() => pace(true)}>
                  {t("Slow", "Chậm")}
                </button>
                <button aria-pressed={!slow} onClick={() => pace(false)}>
                  {t("Natural", "Tự nhiên")}
                </button>
              </div>
            )}
            <DeviceAccess>
              <button className={complete ? "text-link" : "btn primary"} onClick={start}>
                <Phone size={18} />
                {stage ? t("Call again", "Gọi lại") : t("Start OpenAI call", "Gọi OpenAI")}
              </button>
              <small>
                {t(
                  "Live audio goes to OpenAI. Charges apply. Up to 90 seconds.",
                  "Âm thanh được gửi trực tiếp tới OpenAI. Có tính phí, tối đa 90 giây.",
                )}
              </small>
            </DeviceAccess>
          </>
        )}
      </div>
      {!active && !complete && (
        <button className="text-link g-rebuild" onClick={next}>
          {stage
            ? t("Finish lesson", "Hoàn thành bài")
            : t("Finish without a call", "Hoàn thành không gọi")}
        </button>
      )}
    </section>
  )
}
