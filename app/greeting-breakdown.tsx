"use client"

import { useState, Fragment } from "react"
import { ChevronDown, Volume2 } from "lucide-react"
import { type Line } from "@/course/model"
import {
  explainGreeting,
  vietnamese,
  type CoursePhrase,
  type Ink,
  type Part,
} from "@/course/greetings"
import { useHaru } from "./store"

export function WordRow({
  part,
  vi,
  current = false,
}: {
  part: Part
  vi: boolean
  current?: boolean
}) {
  const { play, stop, active, reading } = useHaru()
  const { ink, sound, gloss } = part
  const playing = active === sound[0]
  return (
    <button
      type="button"
      className={"g-term" + (playing ? " is-playing" : "") + (current ? " is-new" : "")}
      data-ink={ink}
      onClick={() => (playing ? stop() : play(sound))}
    >
      <span className="g-ear">
        <Volume2 size={18} />
      </span>
      <span className="g-part">
        <b lang="ko">{sound[1]}</b>
        {reading(sound) && sound[3] && <small>{sound[3]}</small>}
      </span>
      <span aria-hidden="true" className="g-equals">
        =
      </span>
      <strong className="g-gloss">{gloss[vi ? 1 : 0]}</strong>
    </button>
  )
}

export function Meaning({ phrase, vi, focus }: { phrase: CoursePhrase; vi: boolean; focus?: Ink }) {
  return (
    <span className="g-meaning" lang={vi ? "vi" : "en"}>
      {phrase.meaning[vi ? 1 : 0].map(([ink, text], index) => (
        <Fragment key={index}>
          {index > 0 ? " " : ""}
          <span data-ink={ink} className={focus === ink ? "is-linked" : undefined}>
            {text}
          </span>
        </Fragment>
      ))}
    </span>
  )
}

// Preserve the original Korean spaces, including 붙여쓰기 after a name. An
// ending can have its own color without adding a space before it.
export function Aligned({
  phrase,
  vi,
  meaning = true,
  quiet = false,
}: {
  phrase: CoursePhrase
  vi: boolean
  meaning?: boolean
  quiet?: boolean
}) {
  const { reading, active, play, stop } = useHaru()
  const [hover, point] = useState<Ink>()
  const { line, parts } = phrase
  const focus = hover ?? parts.find((p) => p.sound[0] === active)?.ink
  let start = 0
  const joins: string[] = []
  for (const { sound } of parts) {
    const index = line[1].indexOf(sound[1], start)
    joins.push(line[1].slice(start, index))
    start = index + sound[1].length
  }
  return (
    <span className="g-aligned">
      <span className="g-korean" lang="ko">
        {parts.map(({ sound, ink }, n) => (
          <Fragment key={n}>
            {joins[n]}
            <button
              type="button"
              data-ink={ink}
              disabled={quiet}
              className={focus === ink ? "is-linked" : undefined}
              onPointerEnter={(e) => {
                if (e.pointerType === "mouse") point(ink)
              }}
              onPointerLeave={() => point(undefined)}
              onFocus={(e) => {
                if (e.currentTarget.matches(":focus-visible")) point(ink)
              }}
              onBlur={() => point(undefined)}
              onClick={() => (active === sound[0] ? stop() : play(sound))}
              aria-label={(vi ? "Nghe " : "Hear ") + sound[1]}
            >
              {sound[1]}
            </button>
          </Fragment>
        ))}
        {line[1].slice(start)}
      </span>
      {reading(line) && parts.every((p) => p.sound[3]) && (
        <span className="g-reading">
          {parts.map(({ ink, sound }, n) => (
            <Fragment key={n}>
              {n ? " " : ""}
              <span data-ink={ink} className={focus === ink ? "is-linked" : undefined}>
                {sound[3]}
              </span>
            </Fragment>
          ))}
        </span>
      )}
      {meaning && <Meaning phrase={phrase} vi={vi} focus={focus} />}
    </span>
  )
}

export function Breakdown({ line, id }: { line: Line; id?: string }) {
  const { log } = useHaru()
  const vi = vietnamese(log)
  const [open, show] = useState(false)
  const phrase = explainGreeting(line, log, id)
  if (!phrase || phrase.parts.length === 1) return null
  return (
    <div className="g-breakdown" lang={vi ? "vi" : "en"}>
      <button type="button" className="text-link" aria-expanded={open} onClick={() => show(!open)}>
        <ChevronDown size={16} />
        {vi ? "Xem từng từ" : "Review words"}
      </button>
      {open && (
        <div className="g-rows">
          {phrase.parts.map((part, n) => (
            <WordRow key={n} part={part} vi={vi} />
          ))}
          {phrase.tip && <p>{phrase.tip[vi ? 1 : 0]}</p>}
        </div>
      )}
    </div>
  )
}
