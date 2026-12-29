"use client"
import { HangulKeys } from "./hangul-keys"
import { useCallback, useEffect, useRef, useState } from "react"
import { X, Clock3, Pause, Play, BookOpen, Info, RotateCcw, Globe2 } from "lucide-react"
import { useHaru, type Run } from "./store"
import { days, type Day, unitOf, isCheckpoint, studios } from "@/course/model"
import { cardLine, isCard, isGreeting, isGuided, lessonIds } from "@/course/greeting-lines"
import { greetingLesson, vietnamese } from "@/course/greetings"
import { Greeting, LanguageSwitch } from "./greetings"
import { type Patch, type Takes, getResume, ymd, streak, reviewLimit } from "@/course/state"
import { cardId, newWordLimit, uniqueCards, words } from "@/course/deck"
import { dueLabel } from "@/course/review"
import { Friend, Flame as Fire, LineRow, Sheet, Reveal } from "./bits"
import { Intro, Action, Phrases, Listening, Writer } from "./learn"
import { Recall } from "./recall"
import { SentencePractice } from "./sentence-practice"
import Studio from "./studio"
import Shadow from "./voice"
import Live from "./speech/live"
import { LessonLive } from "./speech/lesson-live"
import Chat from "./chat"

const labels: Record<string, string> = {
  warm: "Review",
  meet: "Key phrases",
  listen: "Listening",
  hangul: "Hangul studio",
  write: "Writing",
  shadow: "Speaking",
  speak: "Speaking",
  live: "Live voice",
  sounds: "My sounds",
  chat: "Conversation",
  review: "Recall",
  due: "Review",
  words: "Vocabulary",
  context: "Words in context",
  mission: "Real-world challenge",
}
const clock = (sec: number) =>
  Math.floor(sec / 60) + ":" + String(Math.floor(sec % 60)).padStart(2, "0")
function Mission({ d, next }: { d: Day; next: () => void }) {
  const { log, activity, update, open } = useHaru()
  const key = "journal." + d.n
  const done = "mission." + d.n
  return (
    <>
      <Intro
        title="Take it into real life"
        copy="Try this with a willing Korean speaker, or act out both parts by yourself."
        art="speak"
      />
      <div className="panel work mission">
        <div className="mission-prompt">
          <span className="eyebrow">
            Day {d.n} · {d.title}
          </span>
          <h2>{d.mission}</h2>
        </div>
        <Reveal label={isGuided(d.n) ? "Show my examples" : "Show the three phrases"}>
          {lessonIds(d, log, true).map((id) => (
            <LineRow key={id} line={cardLine(id, log)} id={id} />
          ))}
        </Reveal>
        <Reveal label="Listen for it in a show">
          <div className="about-copy">
            <p>
              Listen to this word. Pick a short scene from a Korean show you enjoy and try to catch
              it or part of today’s phrases.
            </p>
            <LineRow line={d.lines[7]} />
            <p>
              Check the Korean captions. If you hear a different familiar word, use that one. Change
              one detail and say the line yourself.
            </p>
          </div>
        </Reveal>
        <label className="setting-row">
          A line to remember
          <textarea
            value={String(log[key]?.value || "")}
            maxLength={1000}
            lang="ko"
            placeholder="Write your own version here…"
            onChange={(e) => update({ [key]: e.target.value })}
          />
          <small>Optional · Saved in your notebook</small>
        </label>
        <HangulKeys
          limit={1000}
          value={String(log[key]?.value || "")}
          onChange={(s) => update({ [key]: s })}
        />
        <button className="text-link" onClick={() => open("chatgpt")}>
          <Globe2 size={17} />
          Practice in ChatGPT
        </button>
      </div>
      <Action
        button={log[done]?.value ? "Finish" : "I tried it"}
        onClick={() => {
          activity({ [done]: true })
          next()
        }}
      />
    </>
  )
}
function Finish({
  d,
  seconds,
  run,
  again,
}: {
  d: Day
  seconds: number
  run: Run
  again: () => void
}) {
  const { log, finished, today, select, go, open, deck } = useHaru()
  const target = cardId(d.lines[7][0])
  const lesson = run.mode === "lesson"
  const total = finished.length
  const full = total === 180
  const milestone =
    lesson &&
    d.n % 30 === 0 &&
    Array.from({ length: 30 }, (_, i) => d.n - i).every((n) => log["done." + n]?.value)
  const title = lesson
    ? full
      ? "All 180 lessons!"
      : milestone
        ? "Month complete!"
        : isCheckpoint(d.n)
          ? "Checkpoint complete!"
          : "Lesson complete!"
    : "Practice complete!"
  const stand = run.mode === "hangul"
  const text = lesson ? d.title : stand ? studios[d.n - 1][0] : labels[run.mode]
  const name = String(log.name?.value ?? "").trim()
  return (
    <main className="finish flow">
      <div className="celebrate">
        <Friend kind="crown" size={154} />
      </div>
      <div className="finish-title">
        <h1>{title}</h1>
        <p>
          <span lang="ko">잘했어요!</span> Nice work{name ? ", " + name : ""}.
        </p>
      </div>
      <div className="panel finish-panel">
        <h2 className="small-heading">
          {lesson ? "Day " + d.n + " · " : ""}
          {text}
        </h2>
        <div className="lesson-stats">
          <span>
            <Clock3 size={20} />
            {clock(seconds)}
          </span>
          <span>
            <Fire size={21} />
            {streak(log, today)} day streak
          </span>
          {lesson && (
            <span>
              <BookOpen size={20} />
              {total} / 180
            </span>
          )}
        </div>
        {lesson && (
          <>
            <div className="stat-track">
              <i style={{ width: total / 1.8 + "%" }} />
            </div>
            <p>
              {isGuided(d.n)
                ? "Your three sentences are in Notebook."
                : "Your phrases are in Notebook."}{" "}
              {deck.dates[target] !== undefined && (
                <>
                  Word review · <b lang="ko">{d.lines[7][1]}</b> ·{" "}
                  {dueLabel(deck.dates[target], deck.now)}
                </>
              )}
            </p>
            <button className="text-link" onClick={() => select("review")}>
              See review schedule
            </button>
          </>
        )}
      </div>
      {lesson && (
        <div className="day-idea">
          <h2 className="small-heading">Try it today</h2>
          <p>{d.mission}</p>
          <button className="text-link" onClick={() => go("mission", d.n)}>
            Open challenge
          </button>
          {isGreeting(d.n) && (
            <button className="text-link" onClick={() => go("chat", d.n)}>
              Try a role-play
            </button>
          )}
        </div>
      )}
      {run.mode === "chat" && (
        <button className="text-link" onClick={() => open("chatgpt")}>
          <Globe2 size={18} />
          Continue in ChatGPT
        </button>
      )}
      <div className="finish-actions">
        <button className="btn primary" onClick={() => select("today")}>
          Back to Today
        </button>
        {stand && d.n < 30 ? (
          <button className="text-link" onClick={() => go("hangul", d.n + 1)}>
            Next sounds · {studios[d.n][0]}
          </button>
        ) : lesson && d.n < 180 ? (
          <button className="text-link" onClick={() => go("lesson", d.n + 1)}>
            Next lesson · {days[d.n].title}
          </button>
        ) : (
          <button className="text-link" onClick={again}>
            <RotateCcw size={17} />
            Practice again
          </button>
        )}
      </div>
    </main>
  )
}
export default function Session({ run }: { run: Run }) {
  const { log, update, activity, go, due, deck, stop, open, back, modal, tab } = useHaru()
  const lesson = run.mode === "lesson"
  const [saved] = useState(() => getResume(log))
  const d = days[(run.mode === "hangul" ? ((run.day - 1) % 30) + 1 : run.day) - 1]
  const workshops = lesson ? greetingLesson(d.n, log) : []
  const targets = lessonIds(d, log, true)
  const [takes, remember] = useState<Takes>(() => (saved?.day === d.n ? (saved.takes ?? {}) : {}))
  const soundKeys = workshops.map(({ line, pick }) =>
    line[0].startsWith("local-") ? line[0] + "-" + (log["greeting." + pick]?.at ?? 0) : line[0],
  )
  // An imported completion-only log has no established review routine.
  // Offer its vocabulary in Review until the learner first rates a card.
  const [warm] = useState(() =>
    d.n === 1
      ? []
      : saved?.day === d.n
        ? saved.ids.filter((id) => isCard(id) && (saved.step !== "warm" || due.includes(id)))
        : Object.keys(deck.cards).length
          ? due.filter((id) => isCard(id) && !targets.includes(id)).slice(0, reviewLimit(d.n))
          : [],
  )
  const [ids] = useState(() => {
    if (run.mode === "context")
      return uniqueCards(run.ids ?? Object.keys(deck.cards))
        .filter((id) => words[id] && !deck.paused.has(id) && deck.cards[id])
        .slice(0, deck.roundSize)
    if (run.mode === "due")
      return uniqueCards(run.ids ?? due)
        .filter((id) => due.includes(id))
        .slice(0, deck.roundSize)
    if (run.mode === "words")
      return uniqueCards(run.ids ?? deck.fresh)
        .filter((id) => words[id] && !deck.cards[id] && !deck.paused.has(id))
        .slice(0, newWordLimit)
    return uniqueCards(run.ids ?? (due.length ? due.slice(0, deck.roundSize) : targets))
  })
  const flashcards = ["review", "words", "due", "context"].includes(run.mode)
  const plan = lesson
    ? [
        ...(warm.length ? ["warm"] : []),
        ...(workshops.length
          ? ["c-1", "c-2", "c-3", "c-live"]
          : [
              "meet",
              "listen",
              ...(d.n <= 30 ? ["hangul"] : []),
              "write",
              "shadow",
              "chat",
              "review",
            ]),
      ]
    : [run.mode]
  const [pos, set] = useState(() => {
    if (!lesson || saved?.day !== d.n) return 0
    const requested = plan.indexOf(saved.step)
    if (!workshops.length || saved.step === "warm") return Math.max(0, requested)
    const first = plan.indexOf("c-1")
    const missing = soundKeys.findIndex((key, n) => takes[n]?.line !== key)
    return requested < first ? first : Math.min(requested, first + (missing < 0 ? 3 : missing))
  })
  const [done, finish] = useState(false)
  const [pause, freeze] = useState(false)
  const [replace, toggle] = useState(lesson && saved !== undefined && saved.day !== d.n)
  const [elapsed, time] = useState(() => (lesson && saved?.day === d.n ? saved.time : 0))
  const elapsedRef = useRef(elapsed)
  const step = plan[pos] || plan[0]
  const index = ["c-1", "c-2", "c-3"].indexOf(step)
  const workshop = workshops[index]
  const vi = vietnamese(log)
  const title = workshop
    ? (vi ? "Câu " : "Sentence ") + (index + 1) + (vi ? " / 3" : " of 3")
    : step === "c-live"
      ? vi
        ? "Luyện trực tiếp"
        : "Live practice"
      : labels[step]
  const save = useCallback(
    (t: number) => {
      if (lesson && !done && !replace)
        update({
          resume: JSON.stringify({
            day: d.n,
            step,
            ids: warm,
            time: t,
            takes: Object.keys(takes).length ? takes : undefined,
          }),
        })
    },
    [lesson, done, replace, update, d.n, step, warm, takes],
  )
  useEffect(() => {
    if (pause || done || replace || modal) return
    const tick = window.setInterval(() => {
      if (document.hidden) return
      const next = elapsedRef.current + 1
      elapsedRef.current = next
      time(next)
      if (next % 15 === 0) save(next)
    }, 1000)
    const leave = () => {
      if (document.hidden) save(elapsedRef.current)
    }
    document.addEventListener("visibilitychange", leave)
    return () => {
      clearInterval(tick)
      document.removeEventListener("visibilitychange", leave)
    }
  }, [pause, done, step, replace, modal, save])
  useEffect(() => {
    if (!done && !replace) save(elapsedRef.current)
  }, [step, done, replace, save])
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [step, done, replace])
  function move(to: number) {
    stop()
    set(to)
    window.scrollTo(0, 0)
  }
  function complete() {
    const patch: Patch = {}
    if (lesson) {
      patch.resume = null
      if (workshops.length) {
        if (isGreeting(d.n)) patch["greeting." + d.n] = true
        if (!log["guided." + d.n]?.value) patch["guided." + d.n] = ymd()
        patch["spoken." + d.n] = true
      }
      if (!log["done." + d.n]?.value) patch["done." + d.n] = ymd()
      if (!log["done." + d.n]?.value || log.next?.value === d.n)
        patch.next = d.n === 180 ? null : d.n + 1
    }
    activity(patch)
    window.history.replaceState({ haru: true, to: tab, session: null }, "", "#" + tab)
    finish(true)
    window.scrollTo(0, 0)
  }
  function advance() {
    stop()
    if (pos + 1 === plan.length) complete()
    else move(pos + 1)
  }
  function close() {
    save(elapsedRef.current)
    stop()
    back()
  }
  const props = { d, solo: !lesson, next: advance }
  useEffect(() => {
    if (pause || modal || replace) {
      stop()
      window.dispatchEvent(new Event("haru-pause"))
    }
  }, [pause, modal, replace, stop])
  if (done)
    return (
      <Finish
        run={run}
        d={d}
        seconds={elapsed}
        again={() => go(run.mode, run.day, run.ids, true)}
      />
    )
  return (
    <div className={"session " + (step === "chat" ? "chat-session" : "")}>
      <header className="learn-head">
        <div className="learn-bar">
          <button
            aria-label={lesson ? "Save and close lesson" : "Close practice"}
            className="icon-btn close"
            onClick={close}
          >
            <X />
          </button>
          <div className="track-wrap">
            <div className="track-info">
              <strong>{title}</strong>
              <span>
                {lesson
                  ? workshops.length
                    ? step === "c-live"
                      ? "OpenAI"
                      : vi
                        ? "Nói & luyện tập"
                        : "Speak & practice"
                    : "Step " + (pos + 1) + " of " + plan.length
                  : flashcards
                    ? ids.length + (ids.length === 1 ? " card" : " cards")
                    : step === "hangul"
                      ? "Set " + d.n + " of 30"
                      : d.title}
              </span>
            </div>
            {lesson && (
              <div
                role="progressbar"
                aria-label="Lesson completion"
                aria-valuenow={pos + 1}
                aria-valuemin={0}
                aria-valuemax={plan.length}
                className="tracking"
              >
                {plan.map((s, i) => (
                  <i key={s} className={i < pos ? "complete" : i === pos ? "current" : ""} />
                ))}
              </div>
            )}
          </div>
          <button
            className={"timer " + (elapsed >= 600 ? "reached" : "")}
            aria-label={"Pause practice " + clock(elapsed)}
            onClick={() => {
              stop()
              freeze(true)
            }}
          >
            <Pause size={15} fill="currentColor" />
            {clock(elapsed)}
          </button>
        </div>
      </header>
      <main className="learn-wrap">
        {lesson && (
          <div className="stage-label">
            <span className="eyebrow">
              Day {d.n} · {unitOf(d.n)}
            </span>
            {workshops.length > 0 && step !== "warm" && <LanguageSwitch />}
            {pos > 0 ? (
              <button onClick={() => move(pos - 1)} className="text-link prev">
                {workshops.length && vi ? "Quay lại" : "Previous"}
              </button>
            ) : (
              <button className="text-link prev" onClick={() => open("about")}>
                <Info size={17} />
                Guide
              </button>
            )}
          </div>
        )}
        <div className="exercise flow" key={step}>
          {step === "warm" ? (
            <Recall ids={warm} review next={advance} />
          ) : workshop ? (
            <Greeting
              phrase={workshop}
              day={d.n}
              last={index === 2}
              next={advance}
              lesson={{
                vi,
                saved: takes[index]?.line === soundKeys[index] ? takes[index].score : undefined,
                onResult: (score) =>
                  remember((previous) => ({
                    ...previous,
                    [index]: { line: soundKeys[index], score },
                  })),
              }}
            />
          ) : step === "c-live" ? (
            <LessonLive day={d.n} phrases={workshops} next={advance} vi={vi} />
          ) : step === "meet" ? (
            <Phrases {...props} />
          ) : step === "listen" ? (
            <Listening {...props} />
          ) : step === "hangul" ? (
            <Studio index={d.n} next={advance} solo={!lesson} />
          ) : step === "write" ? (
            <Writer {...props} />
          ) : step === "shadow" || step === "speak" || step === "sounds" ? (
            <Shadow {...props} />
          ) : step === "live" ? (
            <Live {...props} />
          ) : step === "chat" ? (
            <Chat {...props} />
          ) : step === "mission" ? (
            <Mission d={d} next={advance} />
          ) : step === "context" ? (
            <SentencePractice ids={ids} close={close} />
          ) : (
            <Recall
              ids={lesson ? targets : ids}
              next={lesson ? advance : close}
              solo={!lesson}
              introduce={run.mode === "words"}
            />
          )}
        </div>
      </main>
      {pause && (
        <Sheet title="Practice paused" close={() => freeze(false)}>
          <p>
            {step === "context" ? labels[step] : flashcards ? "Spaced repetition" : d.title} ·{" "}
            {clock(elapsed)} of {lesson ? "about 10 minutes" : "practice"}
          </p>
          <p>Take the time you need. There’s no penalty for going over.</p>
          <button className="btn primary" onClick={() => freeze(false)}>
            <Play />
            Resume practice
          </button>
          <button className="text-link" onClick={close}>
            {lesson ? "Save and close" : "Leave practice"}
          </button>
        </Sheet>
      )}
      {replace && saved && (
        <Sheet title="Switch lessons?" close={back}>
          <p>
            You have a lesson in progress on day {saved.day}. Starting day {d.n} replaces that
            bookmark. Saved phrases and finished lessons stay in your notebook.
          </p>
          <button className="btn primary" onClick={() => toggle(false)}>
            Start day {d.n}
          </button>
          <button className="btn ghost" onClick={() => go("lesson", saved.day)}>
            Resume day {saved.day}
          </button>
        </Sheet>
      )}
    </div>
  )
}
