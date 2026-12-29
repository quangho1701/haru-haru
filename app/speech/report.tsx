"use client"
import { useEffect, useRef, useState } from "react"
import { Check, CircleAlert, Pause, Play, Sparkles, Volume2, X, Mic } from "lucide-react"
import { useHaru } from "../store"
import { Speaker, SoundPair } from "../bits"
import {
  advice,
  attempts,
  comparisons,
  isolatedSound,
  percent,
  points,
  saveAttempt,
  type Assessment,
  type Syllable,
} from "@/course/speech"
import { pitchMessage } from "@/course/pitch"
import { normalize, type Line } from "@/course/model"
import { customWord } from "@/course/greeting-lines"
import { speechRequest } from "./client"
import { Intonation, usePitch } from "./intonation"
import { DeviceAccess } from "./device"

export function Coach({
  data,
  label = "Hỏi thêm cách sửa",
  note = "Gửi kết quả chấm dạng chữ cho OpenAI. Không gửi audio.",
}: {
  data: object
  label?: string
  note?: string
}) {
  const [text, show] = useState("")
  const [error, warn] = useState("")
  const [busy, setBusy] = useState(false)
  const task = useRef<AbortController | null>(null)
  useEffect(() => () => task.current?.abort(), [])
  async function request() {
    if (task.current) return
    const ctrl = (task.current = new AbortController())
    setBusy(true)
    warn("")
    try {
      const reply = await speechRequest<{ text: string }>("coach", data, ctrl.signal)
      if (!ctrl.signal.aborted) show(reply.text)
    } catch (e) {
      if (!ctrl.signal.aborted) warn((e as Error).message)
    } finally {
      if (task.current === ctrl) {
        task.current = null
        setBusy(false)
      }
    }
  }
  return (
    <div className="coach-reply" lang="vi">
      {text ? (
        <>
          <strong>
            <Sparkles size={16} /> Haru · OpenAI
          </strong>
          <p role="status">{text}</p>
        </>
      ) : (
        <>
          <DeviceAccess>
            <button disabled={busy} className="btn soft small" onClick={request}>
              <Sparkles />
              {busy ? "Đang hỏi…" : label}
            </button>
            <small>{note}</small>
          </DeviceAccess>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

function metrics(a: Assessment) {
  return [
    ["Chính xác", a.accuracy],
    ["Trôi chảy", a.fluency],
    ["Đủ âm", a.completeness],
  ] as const
}
export function Contrasts({ focus }: { focus: string }) {
  const lines = comparisons(focus)
  if (lines.length === 0) return null
  return (
    <div className="ear-training">
      <small>Nghe và nhắc lại</small>
      {lines.map((l) => (
        <Speaker key={l[0]} line={l} label={l[1]} mini />
      ))}
    </div>
  )
}

type Actions = { isolate?: (l: Line) => void; retry?: () => void }
function Report({
  a,
  play,
  prior,
  line,
  pitch,
  isolate,
}: {
  a: Assessment
  play: (s: Syllable) => void
  prior?: number
  line?: Line
  pitch?: string
} & Actions) {
  const all = points(a)
  const issues = all.filter((x) => x.flagged)
  const pauses = a.words.filter((w) => w.hesitation_ms && w.hesitation_ms > 0)
  const [selected, pick] = useState(() => all.findIndex((x) => x.flagged))
  const current = all[selected]
  const separate = current?.focus && isolatedSound(current.focus)
  const score = percent(a.overall)
  const data = {
    line: a.text.slice(0, 450),
    spontaneous: !line,
    pitch,
    issues: issues.slice(0, 3).map(({ word, s }) => ({
      word: word.text.slice(0, 100),
      syllable: s.text.slice(0, 40),
      expected: s.expected_ipa.slice(0, 64),
      heard: s.detected_ipa.slice(0, 64),
      type: s.is_extra ? "extra" : s.is_missing ? "missing" : "check",
    })),
    pause: pauses[0]?.text.slice(0, 100),
  }
  const report = useRef<HTMLElement>(null)
  useEffect(() => {
    report.current?.scrollIntoView({ block: "start" })
  }, [])
  let i = 0
  return (
    <section ref={report} className="voice-report" lang="vi">
      <div className="grade-head" role="status">
        <div
          className="grade-ring"
          style={{ background: "conic-gradient(#17805b " + score + "%, #d5e9df 0)" }}
        >
          <strong>
            {score}
            <small>/100</small>
          </strong>
        </div>
        <div>
          <span className="eyebrow">Lingolix</span>
          <h2 className="small-heading">
            {issues.length ? "Cùng sửa từng chỗ" : "Thử nói lại tự nhiên"}
          </h2>
          {prior !== undefined && (
            <small>
              Lần trước {prior} ·{" "}
              {score === prior
                ? "Giữ điểm"
                : (score > prior ? "+" : "") + (score - prior) + " điểm"}
            </small>
          )}
        </div>
      </div>
      <div className="speech-metrics">
        {metrics(a).map(([name, n]) => (
          <div key={name}>
            <b>{n == null ? "—" : percent(n)}</b>
            <small>{name}</small>
          </div>
        ))}
      </div>
      {a.fluency === null && <small>Câu quá ngắn để đo độ trôi chảy.</small>}
      {(!line || (a.transcript && normalize(line[1]) !== normalize(a.transcript))) && (
        <p>
          Máy nghe được <b lang="ko">{a.transcript || a.text}</b>.{" "}
          {line
            ? "Bản chép lời có thể sai."
            : "Điểm dựa trên bản chép tự động. Hãy kiểm tra lại câu."}
        </p>
      )}
      <div className="speech-words" role="group" aria-label="Xem từng âm tiết">
        {a.words.map((word, w) => (
          <span key={w} className="word-group">
            {word.syllables.map((s) => {
              const idx = i++
              const bad = all[idx].flagged
              const scored = word.is_scored && s.is_scored
              const label = s.text || s.detected_ipa || "＋"
              return (
                <button
                  key={idx}
                  className={bad ? "needs-work" : !scored ? "unscored" : ""}
                  aria-pressed={selected === idx}
                  onClick={() => pick(idx)}
                  aria-label={
                    label +
                    " · " +
                    (bad ? "Cần xem lại, " : "") +
                    (scored ? percent(s.accuracy) + " điểm" : "Chưa chấm")
                  }
                >
                  <span lang="ko">{label}</span>
                  {bad ? (
                    <CircleAlert size={13} />
                  ) : scored && word.is_error === false ? (
                    <Check size={13} />
                  ) : (
                    <span className="soft-mark">–</span>
                  )}
                </button>
              )
            })}
          </span>
        ))}
      </div>
      <small>
        Chạm vào âm tiết để nghe lại và xem điểm. Dấu ! gợi ý vị trí cần kiểm tra trong từ.
      </small>
      {current && (
        <div className="sound-detail">
          <div className="spread">
            <strong lang="ko">{current.s.text || current.word.text}</strong>
            <small>
              {current.s.is_missing
                ? "Thiếu âm"
                : current.s.is_extra
                  ? "Thừa âm"
                  : current.s.is_scored && current.word.is_scored
                    ? percent(current.s.accuracy) +
                      "/100 · Từ " +
                      percent(current.word.accuracy) +
                      "/100"
                    : "Chưa chấm"}
            </small>
          </div>
          {(current.s.expected_ipa || current.s.detected_ipa) && (
            <div className="ipa-row">
              <span>
                Đích <b>{current.s.expected_ipa || "—"}</b>
              </span>
              <span>
                Nghe được <b>{current.s.detected_ipa || "—"}</b>
              </span>
            </div>
          )}
          <p>
            {current.focus && <b lang="ko">{current.focus} · </b>}
            {advice(current)}
          </p>
          {!current.s.is_missing && (
            <button className="text-link" onClick={() => play(current.s)}>
              <Volume2 size={17} />
              Nghe lại đoạn này
            </button>
          )}
          {current.focus && <Contrasts focus={current.focus} />}
          {isolate && separate && separate[0] !== line?.[0] && (
            <button className="btn ghost small" onClick={() => isolate(separate)}>
              <Mic />
              Luyện riêng {separate[1]}
            </button>
          )}
        </div>
      )}
      <div className="pace">
        <small>
          {a.speaking_rate.toFixed(1)} âm tiết/giây
          {a.target_speaking_rate
            ? " · Ngưỡng chấm tốc độ của Lingolix " + a.target_speaking_rate.toFixed(1)
            : ""}
        </small>
        {pauses.length > 0 && (
          <p>
            Bạn hơi ngập ngừng ở <b lang="ko">{pauses.map((w) => w.text).join(", ")}</b>. Hãy ghép
            từ này với từ trước rồi đọc liền cụm.
          </p>
        )}
      </div>
      <Coach data={data} label={line ? "Hỏi thêm cách sửa" : "Gợi ý cách nói tự nhiên"} />
      {a.remaining != null && <small>Gói Lingolix còn {+a.remaining.toFixed(2)} phút.</small>}
    </section>
  )
}

// Mount a fresh instance per take. Replaying or re-selecting an IPA chip never
// resubmits the recording. The microphone is already closed at this point.
export type LessonScore = {
  vi: boolean
  onResult: (score: number | "self") => void
  saved?: number | "self"
}
export function Clip({
  clip,
  line,
  isolate,
  retry,
  lesson,
}: { clip: Blob; line?: Line; lesson?: LessonScore } & Actions) {
  const { stop, active, activity, log } = useHaru()
  const player = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Assessment>()
  const [prior, setPrior] = useState<number>()
  const [error, warn] = useState("")
  const [audioError, setAudioError] = useState(false)
  const timer = useRef(0)
  const pending = useRef<AbortController | null>(null)
  const noun = line && customWord(line)
  const trace = usePitch(clip, noun ? undefined : line?.[0])
  const panel = useRef<HTMLDivElement>(null)
  const autoScroll = !!retry
  useEffect(() => {
    const el = player.current!
    const src = URL.createObjectURL(clip)
    el.src = src
    if (autoScroll) panel.current?.scrollIntoView({ block: "nearest" })
    const pause = () => {
      el.pause()
      clearTimeout(timer.current)
    }
    const visibility = () => {
      if (document.hidden) pause()
    }
    window.addEventListener("haru-pause", pause)
    window.addEventListener("haru-clip", pause)
    document.addEventListener("visibilitychange", visibility)
    return () => {
      pause()
      pending.current?.abort()
      URL.revokeObjectURL(src)
      window.removeEventListener("haru-pause", pause)
      window.removeEventListener("haru-clip", pause)
      document.removeEventListener("visibilitychange", visibility)
    }
  }, [clip, autoScroll])
  useEffect(() => {
    if (active) player.current?.pause()
  }, [active])
  async function play(s?: Syllable) {
    const el = player.current!
    clearTimeout(timer.current)
    if (!el.paused && !s) {
      el.pause()
      return
    }
    stop()
    window.dispatchEvent(new Event("haru-clip"))
    setAudioError(false)
    const start = s ? Math.max(0, s.start_ms - 100) : 0
    try {
      el.currentTime = start / 1000
      el.playbackRate = s ? 0.8 : 1
      await el.play()
      if (s)
        timer.current = window.setTimeout(
          () => el.pause(),
          Math.max(220, s.end_ms + 160 - start) / el.playbackRate,
        )
    } catch (e) {
      if ((e as Error).name !== "AbortError") setAudioError(true)
    }
  }
  async function score() {
    if (pending.current || result) return
    const controller = (pending.current = new AbortController())
    setBusy(true)
    warn("")
    try {
      const a = await speechRequest<Assessment>("score", clip, controller.signal, line?.[0], noun)
      if (controller.signal.aborted) return
      if (line)
        setPrior(
          attempts(log).find((h) => h.id === line[0] && h.version === (a.model_version ?? ""))
            ?.score,
        )
      setResult(a)
      lesson?.onResult(percent(a.overall))
      activity(saveAttempt(log, a, noun ? "" : line?.[0]))
    } catch (e) {
      if (!controller.signal.aborted) warn((e as Error).message)
    } finally {
      if (pending.current === controller) {
        pending.current = null
        setBusy(false)
      }
    }
  }
  return (
    <div className="take" lang="vi" ref={panel}>
      <audio
        ref={player}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
      />
      <div className="button-row">
        <button className="btn soft small" onClick={() => play()}>
          {playing ? <Pause /> : <Play />}
          {playing ? "Tạm dừng" : "Nghe giọng mình"}
        </button>
        {line && <SoundPair line={line} />}
      </div>
      {audioError && <small role="alert">Không phát được bản thu trên thiết bị này.</small>}
      {!result && (
        <DeviceAccess>
          <div className="submit-take">
            {busy ? (
              <button className="btn ghost" onClick={() => pending.current?.abort()}>
                <X />
                Đang chấm · Hủy
              </button>
            ) : (
              <button className="btn primary" onClick={score}>
                <Sparkles />
                Chấm phát âm
              </button>
            )}
            <small>
              {lesson && !busy
                ? "Tùy chọn · Gửi bản thu và câu mẫu tới Lingolix, có tính phút."
                : busy
                  ? "Đã gửi bản thu. Hủy có thể vẫn tính phí."
                  : "Chỉ khi bạn chọn chấm, Haru mới gửi bản thu" +
                    (line ? " và câu mẫu" : "") +
                    " tới Lingolix và tính vào số phút của bạn."}
            </small>
            {error && <p role="alert">{error}</p>}
          </div>
        </DeviceAccess>
      )}
      {result && (
        <Report
          a={result}
          prior={prior}
          play={play}
          line={line}
          isolate={isolate}
          pitch={trace?.own ? pitchMessage(trace.own, trace.sample) : undefined}
        />
      )}
      {lesson && !result ? (
        <details className="g-pitch">
          <summary>Ngữ điệu · đo trên máy</summary>
          <Intonation trace={trace} />
        </details>
      ) : (
        <Intonation trace={trace} />
      )}
      {result && retry && (
        <button className="btn mic-button" onClick={retry}>
          <Mic />
          Thu lại để so điểm
        </button>
      )}
    </div>
  )
}
