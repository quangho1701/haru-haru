"use client"
import { HangulKeys } from "./hangul-keys"
import { useState, useEffect, useMemo, useRef } from "react"
import {
  Mic,
  AudioLines,
  Square,
  Send,
  Languages,
  Shuffle,
  RotateCcw,
  ChevronDown,
  Repeat2,
  Lightbulb,
  MicOff,
  ChevronUp,
  Globe2,
} from "lucide-react"
import { type Line, days, extra, isCheckpoint } from "@/course/model"
import { isGreeting, personalReply } from "@/course/greeting-lines"
import { respond, expectedTurns, type Phase, loadModel } from "@/course/dialogue"
import { useHaru } from "./store"
import { type Move, Action } from "./learn"
import Live from "./speech/live"
import { Sheet, Tip, Score, Words, Speaker, Friend, AIStamp } from "./bits"

interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  maxAlternatives: number
  onresult: ((e: { results: { transcript: string }[][] }) => void) | null
  onerror: ((e: { error: string }) => void) | null
  onend: (() => void) | null
  start(): void
  stop(): void
  abort(): void
}
type Recognizer = new () => Recognition
function recognizer() {
  const w = window as Window & {
    SpeechRecognition?: Recognizer
    webkitSpeechRecognition?: Recognizer
  }
  return w.SpeechRecognition || w.webkitSpeechRecognition
}

function Dictation({ put }: { put: (s: string) => void }) {
  const { stop, active } = useHaru()
  const [warn, tell] = useState("")
  const [listening, toggle] = useState(false)
  const [ask, permission] = useState(false)
  const [allowed, allow] = useState(false)
  const mic = useRef<Recognition | null>(null)
  const timer = useRef<number>(0)
  const alive = useRef(true)
  const [supported] = useState(() => typeof window !== "undefined" && !!recognizer())
  useEffect(() => {
    alive.current = true
    const standby = () => {
      if (mic.current) {
        const rec = mic.current
        mic.current = null
        toggle(false)
        clearTimeout(timer.current)
        rec.abort()
      }
    }
    const pause = () => {
      if (document.hidden) standby()
    }
    window.addEventListener("haru-pause", standby)
    document.addEventListener("visibilitychange", pause)
    return () => {
      alive.current = false
      clearTimeout(timer.current)
      mic.current?.abort()
      window.removeEventListener("haru-pause", standby)
      document.removeEventListener("visibilitychange", pause)
    }
  }, [])
  useEffect(() => {
    if (active && mic.current) mic.current.stop()
  }, [active])
  function listen() {
    if (listening) {
      mic.current?.stop()
      toggle(false)
      return
    }
    const Rec = recognizer()
    if (!Rec) {
      tell("Use the dictation key on your phone’s Korean keyboard, type or choose a phrase.")
      return
    }
    if (!allowed) {
      permission(true)
      return
    }
    begin(Rec)
  }
  function begin(Rec: Recognizer) {
    try {
      stop()
      tell("")
      const rec = new Rec()
      mic.current = rec
      rec.lang = "ko-KR"
      rec.maxAlternatives = 1
      rec.interimResults = false
      rec.continuous = false
      rec.onresult = (e) => {
        if (alive.current && rec === mic.current) put(e.results[0][0].transcript)
      }
      rec.onerror = (e) => {
        if (alive.current && rec === mic.current) {
          toggle(false)
          tell(
            e.error === "no-speech"
              ? "No words heard. Try again or tap a reply."
              : "Voice typing didn’t connect. Use Korean keyboard dictation, type, or tap a line.",
          )
        }
      }
      rec.onend = () => {
        if (alive.current && rec === mic.current) {
          toggle(false)
          clearTimeout(timer.current)
          mic.current = null
        }
      }
      rec.start()
      toggle(true)
      timer.current = window.setTimeout(() => {
        if (mic.current === rec) rec.stop()
      }, 20000)
    } catch {
      toggle(false)
      tell("This browser couldn’t start voice typing. Try your keyboard or tap a reply.")
    }
  }
  return (
    <>
      <button
        type="button"
        className={"mic-input icon-btn " + (listening ? "running" : "")}
        onClick={listen}
        aria-label={listening ? "Stop dictation" : "Voice typing"}
        title="Voice typing"
      >
        {listening ? (
          <Square size={18} fill="currentColor" />
        ) : supported ? (
          <Mic size={21} />
        ) : (
          <MicOff size={21} />
        )}
      </button>
      {(warn || listening) && (
        <div className="dict-message" role="status">
          {listening ? "Listening in Korean… Review the text before you send." : warn}
        </div>
      )}
      {ask && (
        <Sheet title="Voice typing" close={() => permission(false)}>
          <p>Speak in Korean to fill in the message box. You can edit the words before sending.</p>
          <Tip>
            Your browser may send your voice to its speech recognition service. Haru doesn’t store
            the sound. You can always type or pick an example.
          </Tip>
          <button
            className="btn primary"
            onClick={() => {
              permission(false)
              allow(true)
              const R = recognizer()
              if (R) begin(R)
            }}
          >
            Use voice typing
          </button>
          <button className="text-link" onClick={() => permission(false)}>
            Keep typing instead
          </button>
        </Sheet>
      )}
    </>
  )
}
type Message = { mine: boolean; line: Line }
type ChatState = {
  phase: Phase
  messages: Message[]
  text: string
  tip: string
  showHints: boolean
  complete: boolean
  choice: number
  swapped: boolean
}
export default function Chat({ d, next, solo }: Move) {
  const [live, call] = useState(false)
  const { play, active, stop, log, reading, autoplay, open, activity } = useHaru()
  const [q, a, b] = d.lines
  const [questions, chooseQuestions] = useState(false)
  const savedChats = useRef<Partial<Record<"questions" | "role", ChatState>>>({})
  const [phase, progress] = useState<Phase>("answer")
  const [messages, set] = useState<Message[]>([{ mine: false, line: q }])
  const [showHints, hints] = useState(!isCheckpoint(d.n) && !isGreeting(d.n))
  const [text, type] = useState("")
  const draft = useRef<HTMLInputElement>(null)
  const [model, status] = useState<"ready" | "guided" | "loading">("loading")
  const [tip, explain] = useState("")
  const [pending, wait] = useState(false)
  const [showEnglish, english] = useState(d.n < 31 && !isCheckpoint(d.n))
  const [slow, setSlow] = useState(false)
  const [complete, done] = useState(false)
  const [choice, setChoice] = useState(0)
  const [alternate, change] = useState(false)
  const [swapped, switching] = useState(false)
  const timer = useRef<number>(0)
  const alive = useRef(true)
  const feed = useRef<HTMLDivElement>(null)
  const own = isGreeting(d.n) ? personalReply(d.n, log) : undefined
  const related = useMemo(
    () => [
      d.lines[0],
      extra.how,
      extra.weather,
      ...[3, 4, 5, 7, 9, 10, 15, 16, 19, 20, 8, 11].map((n) => days[n - 1].lines[0]),
      d.lines[5],
      days[d.n % 180].lines[0],
      days[(d.n + 1) % 180].lines[0],
    ],
    [d],
  )
  const suggested =
    phase === "answer"
      ? own
        ? [own, ...[a, b].filter((line) => line[1] !== own[1])]
        : [a, b]
      : phase === "free"
        ? related.slice(choice * 3, choice * 3 + 3)
        : expectedTurns(d, phase, alternate)
  const free = phase === "free"
  const ended = phase === "done"
  useEffect(() => {
    alive.current = true
    void loadModel().then((ok) => {
      if (alive.current) status(ok ? "ready" : "guided")
    })
    return () => {
      alive.current = false
      window.clearTimeout(timer.current)
    }
  }, [])
  useEffect(() => {
    const el = feed.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, pending, showEnglish])
  const submit = (line?: Line) => {
    if (pending) return
    const entry = (line?.[1] ?? draft.current?.value ?? text).trim()
    if (!entry) return
    stop()
    const match = respond(entry, d, phase, { last: messages.at(-1)?.line, alternate, own })
    const mine = line ?? match.echo ?? (["local-" + messages.length, entry, "", ""] as Line)
    set((items) => [...items.slice(-23), { mine: true, line: mine }])
    explain("")
    type("")
    wait(true)
    timer.current = window.setTimeout(() => {
      if (!alive.current) return
      set((items) => [...items, { mine: false, line: match.reply }])
      wait(false)
      explain(match.tip || "")
      progress(match.phase)
      if (
        match.phase === "done" ||
        (questions && !match.again && !match.tip && match.reply !== extra.say)
      ) {
        done(true)
        activity()
        if (questions) setChoice((x) => (x + 1) % (related.length / 3))
      }
      if (
        (autoplay || match.again) &&
        !document.hidden &&
        !document.querySelector("dialog[open]")
      ) {
        play(match.reply, slow || match.slow)
      }
    }, 320)
  }
  function changeStyle(toQuestions: boolean) {
    if (questions === toQuestions || pending) return
    stop()
    window.dispatchEvent(new Event("haru-pause"))
    savedChats.current[questions ? "questions" : "role"] = {
      phase,
      messages,
      // Mobile keyboards can commit a composing syllable on blur just before this tap.
      text: draft.current?.value ?? text,
      tip,
      showHints,
      complete,
      choice,
      swapped,
    }
    const previous = savedChats.current[toQuestions ? "questions" : "role"]
    chooseQuestions(toQuestions)
    switching(previous?.swapped ?? false)
    set(previous?.messages ?? [{ mine: false, line: toQuestions ? extra.ask : q }])
    progress(previous?.phase ?? (toQuestions ? "free" : "answer"))
    hints(previous?.showHints ?? (toQuestions || !isCheckpoint(d.n)))
    type(previous?.text ?? "")
    explain(previous?.tip ?? "")
    done(previous?.complete ?? false)
    setChoice(previous?.choice ?? 0)
  }
  const restart = (switchRole = false) => {
    stop()
    window.dispatchEvent(new Event("haru-pause"))
    if (questions) {
      set([{ mine: false, line: extra.ask }])
      progress("free")
      explain("")
      type("")
      setChoice(0)
      hints(true)
      done(false)
      return
    }
    switching(switchRole)
    if (switchRole) change((v) => !v)
    set([{ mine: false, line: switchRole ? extra.start : q }])
    progress(switchRole ? "switch" : "answer")
    explain("")
    type("")
    setChoice(0)
    hints(false)
  }
  if (live) return <Live d={d} next={next} guided={() => call(false)} />
  const prompt =
    phase === "answer"
      ? "Answer in Korean"
      : phase === "ask"
        ? "Now ask back"
        : phase === "switch"
          ? "You start this time"
          : phase === "react"
            ? "React to Haru’s reply"
            : phase === "respond"
              ? "Answer the follow-up"
              : questions
                ? "Ask in Korean"
                : "Ask Haru another question"
  return (
    <>
      <div className="chat-heading">
        <div>
          <h1>{questions ? "Ask Haru" : d.title}</h1>
          <p>
            {questions
              ? "Ask about everyday life. Haru uses imagined details for practice."
              : swapped && !free
                ? "Now you open the scene. React to Haru, then answer the follow-up."
                : d.scene}
          </p>
        </div>
        <button
          className="lang-btn"
          aria-pressed={showEnglish}
          onClick={() => english((v) => !v)}
          title="English translations"
        >
          <Languages size={19} />
          English
        </button>
      </div>
      <button
        className="text-link"
        disabled={pending}
        onClick={() => {
          stop()
          window.dispatchEvent(new Event("haru-pause"))
          call(true)
        }}
      >
        <AudioLines size={18} /> Live conversation · OpenAI
      </button>
      {solo && (
        <div className="seg chat-mode" role="group" aria-label="Conversation style">
          <button disabled={pending} aria-pressed={!questions} onClick={() => changeStyle(false)}>
            Role-play
          </button>
          <button disabled={pending} aria-pressed={questions} onClick={() => changeStyle(true)}>
            Ask Haru
          </button>
        </div>
      )}
      <section className="chat-panel panel">
        <div className="chat-tools">
          <span>
            <Friend size={39} />
            Haru{model === "guided" ? <small>Guided</small> : <AIStamp />}
          </span>
          <button className="text-link" disabled={pending} onClick={() => restart()}>
            <RotateCcw size={16} />
            Restart
          </button>
        </div>
        <div
          className="conversation"
          ref={feed}
          role="log"
          aria-live="polite"
          aria-label="Conversation with Haru"
          tabIndex={0}
        >
          {messages.map(({ mine, line }, i) => {
            const known = !line[0].startsWith("local-")
            return (
              <div
                key={i}
                className={
                  "exchange " + (mine ? "mine" : "partner") + (active === line[0] ? " playing" : "")
                }
              >
                <div className="bubble">
                  <Words
                    line={line}
                    showEnglish={showEnglish}
                    roman={reading(line) && showEnglish}
                  />
                  {known && <Speaker line={line} mini />}
                </div>
              </div>
            )
          })}
          {pending && <span className="typing">•••</span>}
        </div>
        {!pending && tip && (
          <div role="status" className="coach">
            <Lightbulb size={17} />
            {tip}
          </div>
        )}
        {ended ? (
          <div className="chat-finish">
            <Score
              subtitle={
                swapped
                  ? "Change one detail for another round."
                  : "Try leading this time, or ask something new."
              }
            >
              {swapped ? "You led the conversation." : "You answered and asked back."}
            </Score>
            <div className="button-row">
              <button className="btn ghost small" onClick={() => restart(true)}>
                <Repeat2 size={17} />
                Switch roles
              </button>
              <button
                className="btn soft small"
                onClick={() => {
                  progress("free")
                  explain("")
                  hints(true)
                }}
              >
                Keep chatting
              </button>
            </div>
          </div>
        ) : (
          <div className="response">
            <div className="spread">
              <strong>{prompt}</strong>
              <button
                className="text-link"
                onClick={() => hints(!showHints)}
                aria-expanded={showHints}
              >
                {showHints ? "Hide examples" : "Get a hint"}
                {showHints ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
              </button>
            </div>
            {showHints && (
              <div className="suggestions">
                {suggested.map((l) => (
                  <div key={l[0]} className="suggestion">
                    <button className="choose-phrase" onClick={() => submit(l)} disabled={pending}>
                      <Words line={l} showEnglish roman={reading(l)} />
                    </button>
                    {!l[0].startsWith("local") && <Speaker mini line={l} />}
                  </div>
                ))}
                {free && (
                  <button
                    className="text-link"
                    onClick={() => setChoice((x) => (x + 1) % (related.length / 3))}
                  >
                    <Shuffle size={16} />
                    More ideas
                  </button>
                )}
              </div>
            )}
            <form
              className="chat-entry"
              onSubmit={(e) => {
                e.preventDefault()
                submit()
              }}
            >
              <Dictation put={type} />
              <input
                type="text"
                ref={draft}
                aria-label="Your Korean message"
                lang="ko"
                placeholder="Type in Korean…"
                value={text}
                maxLength={210}
                autoComplete="off"
                onChange={(e) => type(e.target.value)}
              />
              <button
                type="submit"
                className="send"
                aria-label="Send message"
                disabled={pending || !text.trim()}
              >
                <Send size={20} />
              </button>
            </form>
            <div className="chat-input-tools">
              <HangulKeys value={text} onChange={type} disabled={pending} />
              <button
                className="text-link"
                onClick={() => {
                  setSlow(!slow)
                  if (active) stop()
                }}
                aria-pressed={slow}
              >
                {slow ? "Slow replies on" : "Slow replies"}
              </button>
            </div>
          </div>
        )}
      </section>
      {complete && !pending && (ended || free || swapped) && (
        <Action button={solo ? "Finish practice" : "Check your memory"} onClick={next} />
      )}
      <div className="chat-foot">
        <button
          className="text-link"
          onClick={() => {
            stop()
            open("chatgpt")
          }}
        >
          <Globe2 size={17} />
          Open-ended practice in ChatGPT
        </button>
        <p>
          {model === "guided"
            ? "Using phrase matching while the model is offline."
            : "Guided AI matches your words to practice lines on this device."}{" "}
          It can miss your meaning. Tap an example to send it.
        </p>
      </div>
    </>
  )
}
