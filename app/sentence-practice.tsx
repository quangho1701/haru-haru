"use client"
import { useEffect, useRef, useState } from "react"
import { byId, lineDay } from "@/course/model"
import { words } from "@/course/deck"
import { useHaru } from "./store"
import { Mark, SoundPair, Speaker, Words } from "./bits"
import { Action, Intro } from "./learn"
import { AnswerField } from "./review-bits"

// A sentence gives extra retrieval cues. Keep these attempts separate from
// the unassisted ratings that update the schedule and 28-day recall.
export function SentencePractice({ ids, close }: { ids: string[]; close: () => void }) {
  const { deck, activity, play, stop } = useHaru()
  const [i, setIndex] = useState(0)
  const [open, reveal] = useState(false)
  const [draft, setDraft] = useState("")
  const title = useRef<HTMLHeadingElement>(null)
  const id = ids[i]
  useEffect(() => {
    window.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }, [i])
  if (!id)
    return (
      <>
        <Intro
          title="Words in context"
          copy="Review a word first, then practice it in a sentence."
          art="cards"
        />
        <Action button="Done" onClick={close} />
      </>
    )

  const card = deck.cards[id]
  const word = words[id]
  const term = byId[id]
  // Rotate examples when the same word appears in more than one lesson.
  const index = card && "v" in card ? card.reps % word.examples.length : 0
  const example = word.examples[index]
  const line = example.line
  const [left, right] = line[1].split(term[1])
  function check() {
    if (open) return
    reveal(true)
    activity()
    play(line)
  }
  function advance() {
    stop()
    if (i + 1 >= ids.length) return close()
    setDraft("")
    reveal(false)
    setIndex(i + 1)
  }
  return (
    <>
      <Intro
        title="Fill the gap"
        copy="Say or type the missing word. This practice keeps your review dates."
        art="write"
      />
      <section className="panel flashcard work" aria-label="Sentence practice">
        <div className="spread card-meta">
          <span className="eyebrow">In context · Day {lineDay(line[0])}</span>
          <span className="card-position">
            {i + 1} / {ids.length}
          </span>
        </div>
        <div className="stat-track" aria-hidden="true">
          <i style={{ width: ((i + 1) * 100) / ids.length + "%" }} />
        </div>
        <div className="flash-body">
          <h2 ref={title} className="gap-sentence" lang="ko" tabIndex={-1} aria-live="polite">
            {left}
            {open ? (
              <mark>{term[1]}</mark>
            ) : (
              <span role="img" aria-label="빈칸" className="missing-word" />
            )}
            {right}
          </h2>
          <p lang={deck.vietnamese ? "vi" : "en"}>{deck.vietnamese ? example.vi : line[2]}</p>
          {open && (
            <>
              <SoundPair line={line} />
              <div className="word-sample">
                <Speaker line={term} mini />
                <div className="line-body">
                  <Words line={term} showEnglish={!deck.vietnamese} />
                  {deck.vietnamese && <p lang="vi">{word.vi}</p>}
                </div>
                <Mark line={term} />
              </div>
            </>
          )}
          <AnswerField
            open={open}
            draft={draft}
            setDraft={setDraft}
            check={check}
            answer={term[1]}
            label="Show sentence"
          />
        </div>
      </section>
      {open && (
        <Action button={i + 1 === ids.length ? "Done" : "Next sentence"} onClick={advance} />
      )}
    </>
  )
}
