"use client"
import { useState } from "react"
import { Check, Eye, Keyboard, Languages } from "lucide-react"
import { byId, lineDay, normalize } from "@/course/model"
import { HangulKeys } from "./hangul-keys"
import { words } from "@/course/deck"
import { useHaru } from "./store"
import { Speaker } from "./bits"

export function AnswerField({
  answer,
  open,
  draft,
  setDraft,
  check,
  label,
}: {
  answer: string
  open: boolean
  draft: string
  setDraft: (draft: string) => void
  check: () => void
  label: string
}) {
  const [typing, toggleTyping] = useState(false)
  if (open) return draft.trim() ? <Comparison text={draft} answer={answer} /> : null
  return (
    <>
      {typing && (
        <div className="recall-type">
          <input
            className="entry"
            lang="ko"
            maxLength={210}
            value={draft}
            autoComplete="off"
            spellCheck={false}
            autoCapitalize="off"
            autoCorrect="off"
            aria-label="Your Korean answer"
            placeholder="한국어…"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing && !e.repeat) {
                e.preventDefault()
                check()
              }
            }}
          />
          <HangulKeys value={draft} onChange={setDraft} />
        </div>
      )}
      <button className="btn soft reveal-answer" onClick={check}>
        <Eye /> {label}
      </button>
      <button
        className="text-link type-answer"
        aria-expanded={typing}
        onClick={() => {
          toggleTyping(!typing)
          setDraft("")
        }}
      >
        <Keyboard size={19} />
        {typing ? "Hide keyboard" : "Type an answer"}
      </button>
    </>
  )
}

function Comparison({ text, answer }: { text: string; answer: string }) {
  const actual = Array.from(normalize(text))
  const target = Array.from(normalize(answer))
  const mismatch = actual.findIndex((block, i) => block !== target[i])
  const first = mismatch < 0 ? actual.length : mismatch
  if (mismatch < 0 && actual.length === target.length)
    return (
      <p className="typed-match">
        <Check size={18} /> Matches the example
      </p>
    )
  return (
    <div className="typed-difference">
      <p>
        You wrote <b lang="ko">{text}</b>
      </p>
      <p>
        Check block {first + 1}.{" "}
        {target[first] ? (
          <>
            The example uses <b lang="ko">{target[first]}</b>.
          </>
        ) : (
          "The example ends earlier."
        )}
      </p>
    </div>
  )
}

export function WordLanguage() {
  const { deck, update } = useHaru()
  return (
    <div className="word-language" role="group" aria-label="Vocabulary prompts">
      <Languages size={18} />
      <div className="seg">
        <button aria-pressed={!deck.vietnamese} onClick={() => update({ wordLanguage: "en" })}>
          English
        </button>
        <button
          lang="vi"
          aria-pressed={deck.vietnamese}
          onClick={() => update({ wordLanguage: "vi" })}
        >
          Tiếng Việt
        </button>
      </div>
    </div>
  )
}

export function WordExample({ id, index = 0 }: { id: string; index?: number }) {
  const { deck } = useHaru()
  const { line, vi } = words[id].examples[index]
  const ko = byId[id][1]
  const start = line[1].indexOf(ko)
  return (
    <div className="word-sample">
      <div>
        <span className="eyebrow">Day {lineDay(line[0])} · In context</span>
        <p lang="ko">
          {line[1].slice(0, start)}
          <mark>{ko}</mark>
          {line[1].slice(start + ko.length)}
        </p>
        <p lang={deck.vietnamese ? "vi" : "en"}>{deck.vietnamese ? vi : line[2]}</p>
      </div>
      <Speaker line={line} mini />
    </div>
  )
}

export function CardCount({ count, word = "card" }: { count: number; word?: string }) {
  return (
    <>
      {count} {word}
      {count === 1 ? "" : "s"}
    </>
  )
}
