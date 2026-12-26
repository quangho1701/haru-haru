"use client"
import { useCallback, useEffect, useRef, useState } from "react"
import { Mic, Play, Pause, Square, Eye, EyeOff } from "lucide-react"
import { useHaru } from "./store"
import { Words, SoundPair, Mark, Tip } from "./bits"
import { Action, Intro, type Move } from "./learn"
import { learnedLines } from "@/course/model"

function Recorder() {
  const { stop, active } = useHaru()
  const [state, phase] = useState<"ready" | "request" | "record" | "playing">("ready")
  const [time, setTime] = useState(0)
  const [message, error] = useState("")
  const [url, show] = useState("")
  const urlRef = useRef("")
  const stream = useRef<MediaStream | null>(null)
  const recording = useRef<MediaRecorder | null>(null)
  const timer = useRef<number>(0)
  const player = useRef<HTMLAudioElement>(null)
  const alive = useRef(true)
  const attempt = useRef(0)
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
      player.current?.pause()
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
      if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    }
  }, [cancel])
  useEffect(() => {
    if (active) {
      player.current?.pause()
      if (recording.current) halt()
      else if (state === "request") cancel()
    }
  }, [active, cancel, halt, state])
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
      error(
        "Recording is unavailable here. Say the line out loud and use the audio to check yourself.",
      )
      return
    }
    stop()
    player.current?.pause()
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
      const rec = new MediaRecorder(s)
      recording.current = rec
      const parts: Blob[] = []
      rec.ondataavailable = (e) => {
        if (e.data.size) parts.push(e.data)
      }
      rec.onerror = () => {
        if (alive.current) {
          error("The microphone stopped. You can continue aloud.")
          cancel()
        }
      }
      rec.onstop = () => {
        if (!alive.current || attempt.current !== id) return
        const clip = new Blob(parts, { type: rec.mimeType || parts[0]?.type || "audio/webm" })
        if (clip.size < 200) {
          error("That recording was very short. Try a full sentence.")
          return
        }
        if (urlRef.current) URL.revokeObjectURL(urlRef.current)
        urlRef.current = URL.createObjectURL(clip)
        show(urlRef.current)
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
      release()
      if (!alive.current || attempt.current !== id) return
      phase("ready")
      error(
        "No microphone access. You can still repeat the line aloud, then play the example to compare.",
      )
    }
  }
  return (
    <section className="recorder">
      {url && (
        <audio
          ref={player}
          src={url}
          onEnded={() => phase("ready")}
          onPause={() => {
            if (state === "playing") phase("ready")
          }}
          onError={() =>
            error("This device couldn’t play the recording. Try again or practice aloud.")
          }
        />
      )}
      <div className="button-row">
        {state === "record" ? (
          <button className="btn recording" onClick={halt}>
            <Square fill="currentColor" />
            Stop · {time}s
          </button>
        ) : state === "request" ? (
          <button className="btn ghost" onClick={cancel}>
            Cancel mic request
          </button>
        ) : (
          <button className="btn mic-button" onClick={start}>
            <Mic />
            {url ? "Record again" : "Record myself"}
          </button>
        )}
        {url && state !== "record" && state !== "request" && (
          <button
            className="btn soft"
            onClick={() => {
              stop()
              if (state === "playing") {
                player.current?.pause()
                return
              }
              if (player.current) {
                player.current.currentTime = 0
                player.current
                  .play()
                  .then(() => phase("playing"))
                  .catch(() => {
                    phase("ready")
                    error("Tap again to play the recording.")
                  })
              }
            }}
          >
            {state === "playing" ? <Pause /> : <Play />}
            {state === "playing" ? "Pause" : "Hear myself"}
          </button>
        )}
      </div>
      <div aria-live="polite">
        {message ? (
          <p className="try-again">{message}</p>
        ) : (
          <p className="micro-hint">
            {state === "record"
              ? "Speak now. Recording stops at 25 seconds."
              : url
                ? "Compare your ending with the example, then try again."
                : "Optional. Recording stays here and is discarded when you move on."}
          </p>
        )}
      </div>
    </section>
  )
}
export default function Shadow({ d, next, solo }: Move) {
  const { stop, update } = useHaru()
  const [round, set] = useState(0)
  const [blind, hide] = useState(false)
  const lines = solo ? learnedLines(d) : [d.lines[1], d.lines[5]]
  const line = lines[round]
  const end = round + 1 === lines.length
  function advance() {
    stop()
    if (end) {
      update({ ["spoken." + d.n]: true })
      next()
      return
    }
    const i = round + 1
    set(i)
    hide(false)
    window.scrollTo(0, 0)
  }
  return (
    <>
      <Intro
        title="Speak aloud"
        copy="Listen to the rhythm. Say the line with the speaker, then try it on your own."
        art="speak"
      />
      <div className="panel work shadow">
        <div className="spread">
          <span className="eyebrow">
            Phrase {round + 1} / {lines.length}
          </span>
          <Mark line={line} />
        </div>
        <div className="shadow-line">
          {blind ? <h2>{line[2]}</h2> : <Words large line={line} />}
          <SoundPair line={line} />
          <button className="text-link" onClick={() => hide(!blind)}>
            {blind ? <Eye size={18} /> : <EyeOff size={18} />}
            {blind ? "Show Korean" : "Hide Korean"}
          </button>
        </div>
        <Recorder key={line[0]} />
      </div>
      <Tip>
        {line[1].endsWith("?")
          ? "Listen to the rise or fall at the end of the question. Copy the speaker’s last two syllables, then try the whole line."
          : "Try it slowly once. Then match the speaker’s pauses and final syllable at normal speed."}
      </Tip>
      <Action
        button={end ? (solo ? "Finish speaking" : "Try a conversation") : "I said it · next phrase"}
        onClick={advance}
      />
    </>
  )
}
