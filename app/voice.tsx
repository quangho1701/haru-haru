"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { Mic, Square, Eye, EyeOff, AudioLines, ArrowLeft } from "lucide-react"
import { useHaru } from "./store"
import { Words, SoundPair, Mark, Tip } from "./bits"
import { Action, Intro, type Move } from "./learn"
import { learnedLines, type Line } from "@/course/model"
import { isGuided, personalReply, lessonIds, cardLine } from "@/course/greeting-lines"
import { reference } from "@/course/speech"
import { explainGreeting, vietnamese } from "@/course/greetings"
import { Aligned, Breakdown, Meaning } from "./greeting-breakdown"
import { Clip, type LessonScore } from "./speech/report"
import { Progress } from "./speech/progress"
import { newRecorder } from "./speech/client"

export function Recorder({
  line,
  isolate,
  language = "vi",
  lesson,
  onCapture,
}: {
  line?: Line
  isolate?: (l: Line) => void
  language?: "en" | "vi"
  lesson?: LessonScore
  onCapture?: (recording: boolean) => void
}) {
  const en = lesson && !lesson.vi
  const [noMic, unavailable] = useState(false)
  const { stop, active } = useHaru()
  const [state, phase] = useState<"ready" | "request" | "record">("ready")
  useEffect(() => {
    onCapture?.(state !== "ready")
  }, [state, onCapture])
  const [time, setTime] = useState(0)
  const [message, error] = useState("")
  const [take, show] = useState<{ clip: Blob; id: number }>()
  const stream = useRef<MediaStream | null>(null)
  const recording = useRef<MediaRecorder | null>(null)
  const timer = useRef<number>(0)
  const alive = useRef(true)
  const attempt = useRef(0)
  const controls = useRef<HTMLElement>(null)
  const release = useCallback(() => {
    stream.current?.getTracks().forEach((t) => t.stop())
    stream.current = null
    clearInterval(timer.current)
  }, [])
  const halt = useCallback(() => {
    const rec = recording.current
    if (rec && rec.state === "recording") rec.stop()
    recording.current = null
    release()
    if (alive.current) phase("ready")
  }, [release])
  const cancel = useCallback(() => {
    attempt.current++
    halt()
  }, [halt])
  useEffect(() => {
    alive.current = true
    const standby = () => {
      cancel()
    }
    const pause = () => {
      if (document.hidden) standby()
    }
    window.addEventListener("haru-pause", standby)
    document.addEventListener("visibilitychange", pause)
    return () => {
      alive.current = false
      cancel()
      window.removeEventListener("haru-pause", standby)
      document.removeEventListener("visibilitychange", pause)
    }
  }, [cancel])
  useEffect(() => {
    if (active) {
      if (recording.current) halt()
      else if (state === "request") cancel()
    }
  }, [active, cancel, halt, state])
  async function start() {
    unavailable(false)
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      unavailable(true)
      error(
        lesson
          ? en
            ? "No recorder on this device."
            : "Thiết bị chưa hỗ trợ thu âm."
          : "Recording is unavailable here. Say the line out loud and use the audio to check yourself.",
      )
      return
    }
    stop()
    controls.current?.scrollIntoView({ block: "center" })
    show(undefined)
    error("")
    const id = ++attempt.current
    phase("request")
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: false,
      })
      if (!alive.current || attempt.current !== id) {
        s.getTracks().forEach((t) => t.stop())
        return
      }
      stream.current = s
      const rec = newRecorder(s)
      recording.current = rec
      const parts: Blob[] = []
      rec.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data)
      }
      rec.onerror = () => {
        if (alive.current && attempt.current === id) {
          unavailable(true)
          error(
            lesson
              ? en
                ? "Mic disconnected."
                : "Mic đã ngắt kết nối."
              : "The microphone stopped. You can continue aloud.",
          )
          cancel()
        }
      }
      rec.onstop = () => {
        if (!alive.current || attempt.current !== id) return
        const clip = new Blob(parts, { type: rec.mimeType || parts[0]?.type || "audio/webm" })
        if (clip.size < 200) {
          error(
            lesson && !en
              ? "Bản thu quá ngắn. Hãy đọc trọn câu."
              : "That recording was very short. Try a full sentence.",
          )
          return
        }
        show({ clip, id })
        // A take is enough to continue. Only the separate scoring button in
        // Clip may upload a recording, and only its result counts as a grade.
        if (lesson && lesson.saved === undefined) lesson.onResult("self")
      }
      rec.start()
      phase("record")
      setTime(0)
      const begin = Date.now()
      timer.current = window.setInterval(() => {
        const sec = Math.floor((Date.now() - begin) / 1000)
        setTime(sec)
        if (sec >= 25) halt()
      }, 250)
    } catch {
      if (!alive.current || attempt.current !== id) return
      release()
      phase("ready")
      unavailable(true)
      error(
        lesson
          ? en
            ? "Allow microphone access and try again."
            : "Hãy cho phép dùng mic rồi thử lại."
          : "No microphone access. You can still repeat the line aloud, then play the example to compare.",
      )
    }
  }
  return (
    <>
      <section className="recorder" ref={controls}>
        <div className="button-row">
          {state === "record" ? (
            <button className="btn recording" onClick={halt}>
              <Square fill="currentColor" /> {lesson && !en ? "Dừng" : "Stop"} · {time}s
            </button>
          ) : state === "request" ? (
            <button className="btn ghost" onClick={cancel}>
              {lesson && !en ? "Hủy yêu cầu mic" : "Cancel mic request"}
            </button>
          ) : (
            <button className="btn mic-button" onClick={start}>
              <Mic />
              {lesson
                ? lesson.saved !== undefined
                  ? en
                    ? "Record again"
                    : "Thu lại"
                  : en
                    ? "Record myself"
                    : "Thu âm"
                : take
                  ? "Record again"
                  : "Record myself"}
            </button>
          )}
        </div>
        <div aria-live="polite">
          {message ? (
            <p className="try-again">{message}</p>
          ) : lesson ? (
            !take && (
              <p className="micro-hint">
                {state === "record"
                  ? en
                    ? "Stops after 25 seconds."
                    : "Tự dừng sau 25 giây."
                  : en
                    ? "Listen back and choose whether to get a score."
                    : "Nghe lại rồi chọn có chấm điểm hay không."}
              </p>
            )
          ) : (
            !take && (
              <p className="micro-hint" lang={language}>
                {language === "en"
                  ? state === "record"
                    ? "Speak in Korean. Recording stops after 25 seconds."
                    : "Listen back on this device. Choose Chấm phát âm to send this clip and the target sentence for scoring."
                  : state === "record"
                    ? "Nói bằng tiếng Hàn. Tự dừng sau 25 giây."
                    : "Thu trên máy để so ngữ điệu. Bạn có thể chọn chấm bằng Lingolix sau khi thu."}
              </p>
            )
          )}
        </div>
        {lesson && noMic && lesson.saved === undefined && (
          <button className="text-link" onClick={() => lesson.onResult("self")}>
            {en ? "I practiced aloud without a score" : "Tôi đã đọc thành tiếng, chưa có điểm"}
          </button>
        )}
      </section>
      {take && (
        <Clip
          clip={take.clip}
          key={take.id}
          line={line}
          isolate={isolate}
          retry={start}
          lesson={lesson}
        />
      )}
    </>
  )
}
type Tab = "repeat" | "free" | "progress"
export default function Shadow({ d, next, solo }: Move) {
  const { stop, update, run, go, log } = useHaru()
  const [tab, select] = useState<Tab>(run?.mode === "sounds" ? "progress" : "repeat")
  const [round, set] = useState(0)
  const [custom, choose] = useState<Line[]>()
  const [part, focus] = useState<Line>()
  const [blind, hide] = useState(false)
  const [initial] = useState(() => run?.ids?.map(reference).filter((l): l is Line => !!l))
  const primary = isGuided(d.n) ? personalReply(d.n, log) : d.lines[1]
  const practice = isGuided(d.n)
    ? lessonIds(d, log, true).map((id) => cardLine(id, log))
    : learnedLines(d)
  const lines = custom ?? (solo ? (initial?.length ? initial : practice) : [primary, d.lines[5]])
  const line = part ?? lines[round]
  const end = round + 1 === lines.length
  const phrase = !part && line && isGuided(d.n) ? explainGreeting(line, log) : undefined
  const vi = vietnamese(log)
  function change(to: Tab, list?: Line[]) {
    stop()
    hide(false)
    select(to)
    set(0)
    choose(list)
    focus(undefined)
    window.scrollTo(0, 0)
  }
  function advance() {
    stop()
    if (end) {
      if (custom) return change("progress")
      update({ ["spoken." + d.n]: true })
      next()
      return
    }
    set(round + 1)
    hide(false)
    window.scrollTo(0, 0)
  }
  function isolate(l?: Line) {
    stop()
    hide(false)
    focus(l)
    window.scrollTo(0, 0)
  }
  const free = tab === "free" && !part
  return (
    <>
      <Intro
        title={custom || part ? "Sound practice" : "Speak aloud"}
        copy={
          part
            ? "Tập âm này trước, sau đó quay lại nói cả câu."
            : custom
              ? "Từ âm đơn đến câu giao tiếp. Thu lại để kiểm tra tiến bộ."
              : free
                ? "Thử trả lời bằng tiếng Hàn mà không nhìn câu mẫu."
                : tab === "progress"
                  ? "Ôn các âm hay nhầm và theo dõi điểm của bạn."
                  : "Nghe mẫu, nói theo rồi thử lại bằng giọng của bạn."
        }
        art="speak"
      />
      {solo &&
        !part &&
        (custom ? (
          <button className="text-link" onClick={() => change("progress")}>
            <ArrowLeft size={17} />
            Về âm cần luyện
          </button>
        ) : (
          <div className="seg speech-tabs" role="group" aria-label="Speaking practice" lang="vi">
            {(["repeat", "free", "progress"] as const).map((key, i) => (
              <button
                key={key}
                aria-pressed={tab === key}
                onClick={() => {
                  if (tab !== key) change(key)
                }}
              >
                {["Theo mẫu", "Tự nói", "Âm yếu"][i]}
              </button>
            ))}
          </div>
        ))}
      {tab === "progress" ? (
        <Progress day={d.n} start={(list) => change("repeat", list)} />
      ) : (
        <>
          <div className="panel work shadow" key={free ? "free" : line[0]}>
            {free ? (
              <div className="shadow-line">
                <span className="eyebrow">{d.title}</span>
                <p>{d.scene}</p>
                <SoundPair line={d.lines[0]} />
                <small lang="vi">
                  Nghe câu mở đầu hoặc nói tự do. Lingolix sẽ tự chép lời bạn.
                </small>
              </div>
            ) : (
              <>
                <div className="spread">
                  <span className="eyebrow">
                    {part ? "Luyện âm riêng" : "Phrase " + (round + 1) + " / " + lines.length}
                  </span>
                  {phrase ? (
                    <Mark line={line} id={phrase.id} />
                  ) : (
                    /^\d+-\d+$/.test(line[0]) && <Mark line={line} />
                  )}
                </div>
                <div className="shadow-line">
                  {phrase ? (
                    blind ? (
                      <h2>
                        <Meaning phrase={phrase} vi={vi} />
                      </h2>
                    ) : (
                      <Aligned phrase={phrase} vi={vi} />
                    )
                  ) : blind ? (
                    <h2>{line[2]}</h2>
                  ) : (
                    <Words large line={line} />
                  )}
                  <SoundPair line={line} />
                  <button className="text-link" onClick={() => hide(!blind)}>
                    {blind ? <Eye size={18} /> : <EyeOff size={18} />}
                    {blind ? "Show Korean" : "Hide Korean"}
                  </button>
                </div>
              </>
            )}
            {!free && !part && !blind && isGuided(d.n) && <Breakdown key={line[0]} line={line} />}
            <Recorder line={free ? undefined : line} isolate={part ? undefined : isolate} />
          </div>
          {!free && !line[0].startsWith("h") && (
            <Tip>
              {line[1].endsWith("?")
                ? "Nghe kỹ hướng giọng hai tiếng cuối câu hỏi, bắt chước rồi thử lại cả câu."
                : "Đọc chậm một lần. Sau đó thử bắt chước nhịp ngắt và âm cuối ở tốc độ tự nhiên."}
            </Tip>
          )}
          {solo && !custom && !part && (
            <button className="text-link" onClick={() => go("live", d.n)}>
              <AudioLines size={19} /> Live conversation · OpenAI
            </button>
          )}
          {part ? (
            <Action button="Quay lại luyện cả câu" onClick={() => isolate()} />
          ) : (
            <Action
              button={
                free
                  ? "Finish speaking"
                  : end
                    ? custom
                      ? "Xem lại âm cần luyện"
                      : solo
                        ? "Finish speaking"
                        : "Try a conversation"
                    : "I said it · next phrase"
              }
              onClick={free ? next : advance}
            />
          )}
        </>
      )}
    </>
  )
}
