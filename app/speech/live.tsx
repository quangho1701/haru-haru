"use client"
import { useEffect, useRef, useState } from "react"
import { AudioLines, ChevronDown, Phone, PhoneOff, MessagesSquare } from "lucide-react"
import { Friend } from "../bits"
import { Action, type Move } from "../learn"
import { useHaru } from "../store"
import { Clip, Coach } from "./report"
import { DeviceAccess } from "./device"
import { createCall, maxSeconds, maxTurns, type Stage, type Turn } from "./call"

const labels: Record<Stage, string> = {
  connecting: "Đang kết nối…",
  waiting: "Haru đang nghĩ…",
  partner: "Haru đang nói",
  listening: "Đến lượt bạn",
  speaking: "Đang nghe bạn",
  ended: "Đã tắt mic",
}
function Reply({ turn, done }: { turn: Turn; done: boolean }) {
  const [expand, open] = useState(false)
  const [seen, remember] = useState(false)
  return (
    <div className={"live-line " + (turn.who === "Haru" ? "theirs" : "mine")}>
      <div className="live-bubble">
        <small>{turn.who === "Haru" ? "Haru" : "Bạn"}</small>
        <p lang={turn.text ? "ko" : "vi"}>
          {turn.text || (done ? "Chưa chép được lượt này" : "Đang chép lời…")}
        </p>
        {done && turn.clip && (
          <button
            className="text-link"
            aria-expanded={expand}
            onClick={() => {
              if (expand) window.dispatchEvent(new Event("haru-clip"))
              remember(true)
              open(!expand)
            }}
          >
            <AudioLines size={16} />
            {expand ? "Thu gọn" : "Nghe lại và chấm"}
            <ChevronDown size={15} />
          </button>
        )}
      </div>
      {done && seen && turn.clip && (
        <div hidden={!expand} className="live-take">
          <Clip clip={turn.clip} />
        </div>
      )}
    </div>
  )
}
export default function Live({
  d,
  next,
  guided,
}: {
  d: Move["d"]
  next: () => void
  guided?: () => void
}) {
  const { activity, stop, go, run } = useHaru()
  const [stage, set] = useState<Stage>()
  const [slow, pace] = useState(true)
  const [captions, show] = useState(false)
  const [left, tick] = useState(maxSeconds)
  const [turns, add] = useState<Turn[]>([])
  const [notice, note] = useState("")
  const player = useRef<HTMLAudioElement>(null)
  const current = useRef<ReturnType<typeof createCall> | null>(null)
  const log = useRef<HTMLDivElement>(null)
  const active = !!stage && stage !== "ended"
  const count = turns.filter((x) => x.who === "You").length
  const transcript = turns
    .filter((t) => t.text.trim())
    .map((t) => ({ who: t.who, text: t.text.trim().slice(0, 300) }))
    .slice(-12)
  useEffect(() => {
    const hangup = () => current.current?.close("Đã dừng cuộc gọi khi bạn rời màn hình.")
    const visibility = () => {
      if (document.hidden) hangup()
    }
    window.addEventListener("haru-pause", hangup)
    window.addEventListener("pagehide", hangup)
    document.addEventListener("visibilitychange", visibility)
    return () => {
      const call = current.current
      current.current = null
      call?.close()
      window.removeEventListener("haru-pause", hangup)
      window.removeEventListener("pagehide", hangup)
      document.removeEventListener("visibilitychange", visibility)
    }
  }, [])
  useEffect(() => {
    if (active && log.current) log.current.scrollTop = log.current.scrollHeight
  }, [turns, captions, active])
  function start() {
    if (!player.current || active) return
    stop()
    window.dispatchEvent(new Event("haru-clip"))
    tick(maxSeconds)
    add([])
    note("")
    let practiced = false
    const call = createCall(d.n, slow, player.current, {
      stage: set,
      tick,
      ended: (reason) => {
        if (call === current.current) {
          set("ended")
          note(reason)
        }
      },
      turn: (turn) => {
        if (call !== current.current) return
        if (!practiced && turn.who === "You") {
          practiced = true
          activity()
        }
        add((list) => {
          if (!list.some((t) => t.id === turn.id)) return [...list, turn]
          return list.map((t) =>
            t.id === turn.id ? { ...t, ...turn, text: turn.text || t.text } : t,
          )
        })
      },
    })
    current.current = call
    void call.start()
  }
  return (
    <>
      <div className="exercise-intro">
        <div>
          <h1>Live conversation</h1>
          <p>{d.scene}</p>
        </div>
        <Friend size={72} kind="speak" />
      </div>
      <audio ref={player} autoPlay />
      <section className="panel work live-panel" lang="vi">
        <div className="spread">
          <span className="eyebrow">OpenAI Realtime</span>
          <b>
            {count}/{maxTurns} lượt · {left}s
          </b>
        </div>
        {active && (
          <div className={"call-now " + stage}>
            <div className="live-wave" aria-hidden="true">
              {[10, 25, 45, 29, 54, 39, 23, 12].map((h, i) => (
                <i key={i} style={{ height: h, animationDelay: i * 0.12 + "s" }} />
              ))}
            </div>
            <h2 role="status">{labels[stage]}</h2>
            <small>
              {stage === "speaking" || stage === "listening"
                ? "Mic đang bật. Ngừng khoảng một giây khi nói xong."
                : "Mic đang tắt. Chờ đến lượt bạn rồi nói."}
            </small>
          </div>
        )}
        {stage === "ended" && (
          <p role="status">{notice || "Đã tắt mic. Xem lại từng câu bạn vừa nói."}</p>
        )}
        {active && (
          <div className="live-controls">
            <button className="btn mic-button" onClick={() => current.current?.close()}>
              <PhoneOff />
              Kết thúc
            </button>
            <button className="text-link" aria-pressed={captions} onClick={() => show(!captions)}>
              {captions ? "Ẩn phụ đề" : "Hiện phụ đề"}
            </button>
          </div>
        )}
        {turns.length > 0 && (!active || captions) && (
          <div ref={log} className={"live-log " + (active ? "scrolling" : "")}>
            {turns.map((turn) => (
              <Reply key={turn.id} done={!active} turn={turn} />
            ))}
            <small>Bản chép tự động có thể sai. Các lượt thu chỉ ở đây trong phiên này.</small>
          </div>
        )}
        {!active && transcript.some((t) => t.who === "You") && (
          <Coach
            data={{ day: d.n, turns: transcript }}
            label="Nhận xét hội thoại"
            note="Gửi bản chép lời cho OpenAI để xem cách diễn đạt, nghĩa và kính ngữ."
          />
        )}
        {!active && (
          <>
            <div className="seg speech-tabs" role="group" aria-label="Tốc độ giọng nói">
              <button onClick={() => pace(true)} aria-pressed={slow}>
                Chậm · 0,85×
              </button>
              <button onClick={() => pace(false)} aria-pressed={!slow}>
                Tự nhiên
              </button>
            </div>
            <DeviceAccess>
              <button className="btn primary" onClick={start}>
                <Phone />
                {stage ? "Gọi lại" : "Bắt đầu gọi"}
              </button>
            </DeviceAccess>
            <small>
              Haru mở lời bằng tiếng Hàn. Khi gọi, âm thanh được gửi trực tiếp đến OpenAI và tính
              phí. Tự dừng sau 4 lượt hoặc 90 giây. Chỉ gửi từng lượt đến Lingolix khi bạn chọn
              chấm.
            </small>
          </>
        )}
      </section>
      {!active && (
        <>
          <button className="text-link" onClick={guided ?? (() => go("chat", d.n))}>
            <MessagesSquare size={18} />
            Guided conversation
          </button>
          {count > 0 && (
            <Action
              button={run?.mode === "lesson" ? "Continue lesson" : "Finish speaking"}
              onClick={next}
            />
          )}
        </>
      )}
    </>
  )
}
