"use client"
import { useEffect, useRef, useState } from "react"
import { CircleHelp, MessageCircle, Play, Undo2 } from "lucide-react"
import { byId, lineDay } from "@/course/model"
import { cardLine, translation } from "@/course/greeting-lines"
import { explainGreeting, vietnamese } from "@/course/greetings"
import { Aligned, Breakdown, Meaning } from "./greeting-breakdown"
import { interleave, planReview, reviewKey, words } from "@/course/deck"
import { dueLabel, gradeNames, grades, intervalLabel, isDue, type Grade } from "@/course/review"
import type { Entry } from "@/course/state"
import { Friend, Mark, Reveal, Sheet, SoundPair, Speaker, Words } from "./bits"
import { useHaru } from "./store"
import { Action, Intro } from "./learn"
import { AnswerField, CardCount, WordExample, WordLanguage } from "./review-bits"

function MeetWords({ ids, start }: { ids: string[]; start: () => void }) {
  const { deck } = useHaru()
  return (
    <>
      <Intro
        title={ids.length === 1 ? "Meet a word" : "Meet your words"}
        copy="Listen and repeat. Then try saying each word with the Korean hidden."
        art="cards"
      />
      <WordLanguage />
      <div className="work panel meet-words">
        {ids.map((id) => (
          <section key={id}>
            <div className="line-row">
              <Speaker line={byId[id]} />
              <div className="line-body">
                <Words line={byId[id]} showEnglish={!deck.vietnamese} />
                {deck.vietnamese && <p lang="vi">{words[id].vi}</p>}
              </div>
              <Mark line={byId[id]} />
            </div>
            <Reveal label="Hear it in a sentence">
              <WordExample id={id} />
            </Reveal>
          </section>
        ))}
      </div>
      <Action button="Start recall" onClick={start} />
    </>
  )
}

function GradeGuide({ close }: { close: () => void }) {
  return (
    <Sheet title="How to rate your recall" close={close}>
      <p>Rate what you remembered before seeing the answer. A natural alternative can count too.</p>
      <div className="grade-guide">
        <p>
          <b>Again</b> · I forgot or needed to see it. Try again in 10 minutes, or once at the end
          if there are enough cards in between.
        </p>
        <p>
          <b>Hard</b> · I got it right with effort.
        </p>
        <p>
          <b>Got it</b> · I remembered on my own.
        </p>
        <p>
          <b>Easy</b> · I knew it instantly.
        </p>
      </div>
      <p>
        Each button previews your next review. Successful early practice keeps the same date. If you
        forget, Haru brings it forward.
      </p>
      <p className="shortcut-guide">
        Keyboard shortcuts · Space to reveal, 1–4 to rate, Z to undo.
      </p>
      <button className="btn primary" onClick={close}>
        Close guide
      </button>
    </Sheet>
  )
}

type Round = {
  queue: string[]
  ratings: Grade[]
}
type Undo = { round: Round; key: string; before: Entry["value"]; after: Entry["value"] }

export function Recall({
  ids,
  next,
  review = false,
  solo = false,
  introduce = false,
}: {
  ids: string[]
  next: () => void
  review?: boolean
  solo?: boolean
  introduce?: boolean
}) {
  const { log, deck, play, stop, activity, update, notice, go } = useHaru()
  const [base] = useState(() => interleave(ids))
  const [round, setRound] = useState<Round>(() => ({ queue: base, ratings: [] }))
  const [undo, setUndo] = useState<Undo | null>(null)
  const [meeting, setMeeting] = useState(introduce && base.length > 0)
  const [open, reveal] = useState(false)
  const [draft, setDraft] = useState("")
  const [help, showHelp] = useState(false)
  const cardTitle = useRef<HTMLHeadingElement>(null)
  const i = round.ratings.length
  const id = round.queue[i]
  const line = cardLine(id, log)
  const word = words[id]
  const phrase = !word && line ? explainGreeting(line, log, id) : undefined
  const vi = word ? deck.vietnamese : (!!phrase || /^[1-6]-(0|5|8|9)$/.test(id)) && vietnamese(log)
  const previous = deck.cards[id]
  const paused = deck.paused.has(id)
  const repeat = i >= base.length
  const early = previous && !repeat && !isDue(previous.due, deck.now)
  const retryHere = i + 2 < base.length
  const canUndo = undo && (log[undo.key]?.value ?? null) === undo.after
  const current = line && (vi ? (word ? word.vi : translation(line, log)) : line[2])

  function check() {
    if (!line || open) return
    reveal(true)
    play(line)
  }

  function mark(grade: Grade) {
    if (!open || !line) return
    stop()
    const key = reviewKey(log, id)
    const card = planReview(deck, id, grade, Date.now(), repeat)
    const before = log[key]?.value ?? null
    const after = paused || card === previous ? before : JSON.stringify(card)
    // Record the grade before navigating so closing a session cannot lose it.
    activity(after === before ? {} : { [key]: after })
    const queue = grade === 1 && retryHere && !paused ? [...round.queue, id] : round.queue
    setUndo({ round, key, before, after })
    setRound({ queue, ratings: [...round.ratings, grade] })
    reveal(false)
    setDraft("")
    if (i + 1 >= queue.length && !solo) next()
  }

  function restore() {
    if (!undo) return
    if (!canUndo) return notice("This card changed on another device.")
    stop()
    if (undo.after !== undo.before) update({ [undo.key]: undo.before })
    setRound(undo.round)
    setUndo(null)
    setDraft("")
    reveal(true)
  }
  useEffect(() => {
    if (!meeting) {
      window.scrollTo(0, 0)
      cardTitle.current?.focus({ preventScroll: true })
    }
  }, [i, meeting])
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        e.repeat ||
        e.isComposing ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        meeting ||
        document.querySelector("dialog[open]") ||
        (e.target instanceof HTMLElement &&
          e.target.closest("input,textarea,select,[contenteditable]"))
      )
        return
      if (e.code === "Space" && !open && line && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault()
        check()
      } else if (open && /^[1-4]$/.test(e.key)) {
        e.preventDefault()
        mark(grades[Number(e.key) - 1])
      } else if (e.key.toLowerCase() === "z" && undo) {
        e.preventDefault()
        restore()
      }
    }
    window.addEventListener("keydown", keyboard)
    return () => window.removeEventListener("keydown", keyboard)
  })

  const undoButton = undo && (
    <button className="text-link undo-grade" onClick={restore}>
      <Undo2 size={17} /> Undo rating
    </button>
  )
  if (meeting)
    return (
      <MeetWords
        ids={base}
        start={() => {
          stop()
          setMeeting(false)
        }}
      />
    )
  if (!line) {
    const misses = round.ratings.slice(0, base.length).filter((g) => g === 1).length
    const nextCards = deck.due.slice(0, deck.roundSize)
    const practice = base
      .filter((id) => words[id] && deck.cards[id] && !deck.paused.has(id))
      .sort((a, b) => Number(deck.tough.has(b)) - Number(deck.tough.has(a)))
      .slice(0, deck.roundSize)
    const retryCount = base.filter(
      (k) => typeof deck.dates[k] === "number" && !isDue(deck.dates[k], deck.now),
    ).length
    return (
      <>
        <div className="work panel big-center review-done">
          <Friend kind="crown" size={118} />
          <h1 ref={cardTitle} tabIndex={-1}>
            {base.length ? "Review complete" : "All caught up"}
          </h1>
          {base.length > 0 && (
            <p>
              You recalled{" "}
              <b>
                {base.length - misses} of {base.length}
              </b>{" "}
              on the first try.
            </p>
          )}
          <p role="status">
            {nextCards.length ? (
              <>
                <CardCount count={deck.due.length} /> still due.
              </>
            ) : deck.next ? (
              <>Next review · {dueLabel(deck.next, deck.now)}</>
            ) : (
              "Learn a word or finish a lesson to start your schedule."
            )}
            {retryCount > 0 && (
              <>
                {" "}
                <CardCount count={retryCount} /> to retry soon.
              </>
            )}
          </p>
          {undoButton}
        </div>
        <div className="review-done-actions">
          {nextCards.length > 0 && (
            <button
              className="btn primary"
              onClick={() => go("due", lineDay(nextCards[0]), nextCards)}
            >
              <Play size={18} fill="currentColor" /> Review <CardCount count={nextCards.length} />
            </button>
          )}
          <button className={"btn " + (nextCards.length ? "ghost" : "primary")} onClick={next}>
            Done
          </button>
          {practice.length > 0 && (
            <button
              className="btn soft"
              onClick={() => go("context", lineDay(practice[0]), practice)}
            >
              <MessageCircle size={19} /> Try in sentences
            </button>
          )}
        </div>
      </>
    )
  }

  return (
    <>
      <Intro
        title={review ? "A quick warm-up" : solo ? "Say it in Korean" : "Can you remember?"}
        copy={
          review ? "Try a few cards before your lesson." : "Speak first or type what comes to mind."
        }
        art="cards"
      />
      <section className="panel flashcard work" aria-label="Memory card">
        <div className="spread card-meta">
          <span className="eyebrow">
            {repeat ? "Try again" : word ? "Word" : "Phrase"} · Day {lineDay(id)}
          </span>
          <span className="card-position">
            {i + 1} / {round.queue.length}
          </span>
        </div>
        <div className="stat-track" aria-hidden="true">
          <i style={{ width: ((i + 1) * 100) / round.queue.length + "%" }} />
        </div>
        <div className="flash-body">
          <h2 ref={cardTitle} lang={vi ? "vi" : "en"} tabIndex={-1}>
            {phrase ? <Meaning phrase={phrase} vi={vi} /> : current}
          </h2>
          {open && (
            <div className="review-answer" aria-live="polite">
              {phrase ? (
                <Aligned phrase={phrase} vi={vi} meaning={false} />
              ) : (
                <Words line={line} large showEnglish={false} />
              )}
              <div className="review-audio">
                <SoundPair line={line} />
                <Mark line={line} id={id} />
              </div>
            </div>
          )}
          <AnswerField
            answer={line[1]}
            open={open}
            draft={draft}
            setDraft={setDraft}
            label={word ? "Reveal word" : "Reveal phrase"}
            check={check}
          />
          {open && phrase && <Breakdown key={id} id={id} line={line} />}
          {open && word && (
            <WordExample
              id={id}
              index={(previous && "v" in previous ? previous.reps : 0) % word.examples.length}
            />
          )}
        </div>
      </section>
      <div className="review-tools">
        {undoButton}
        <button className="text-link" onClick={() => showHelp(true)}>
          <CircleHelp size={18} /> How to rate
        </button>
      </div>
      {open && (
        <div className="grade-area">
          <p className="micro-hint">
            {paused
              ? "Paused card. This practice won’t change the schedule."
              : early
                ? "Early practice. A correct answer keeps your date."
                : "Again if you forgot. Hard if you recalled with effort."}
          </p>
          <div className="rating actions">
            {grades.map((grade, index) => {
              const data = planReview(deck, id, grade, deck.now, repeat)
              return (
                <button
                  key={grade}
                  className={"rate " + ["pink", "butter", "mint", "sky"][index]}
                  aria-keyshortcuts={String(grade)}
                  onClick={() => mark(grade)}
                >
                  <strong>{gradeNames[index]}</strong>
                  <span>
                    {paused
                      ? "Paused"
                      : grade === 1 && retryHere
                        ? "End of set"
                        : intervalLabel(data.due, deck.now, true)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      )}
      {review && (
        <div className="warmup-skip">
          <button
            className="text-link"
            onClick={() => {
              stop()
              next()
            }}
          >
            Go to today’s lesson
          </button>
          <p className="micro-hint">
            {deck.due.length > 0 ? (
              <>
                <CardCount count={deck.due.length} /> left in Review. You can come back later.
              </>
            ) : (
              "Your next review is scheduled."
            )}
          </p>
        </div>
      )}
      {help && <GradeGuide close={() => showHelp(false)} />}
    </>
  )
}
