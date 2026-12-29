"use client"

import { useEffect, useState } from "react"
import { ArrowRight, Languages, RotateCcw, Undo2, Check } from "lucide-react"
import { shuffled, type Line } from "@/course/model"
import { choices, wordLine } from "@/course/greeting-lines"
import { vietnamese, type CoursePhrase } from "@/course/greetings"
import { useHaru } from "./store"
import { Friend, Mark, Sheet, SoundPair, Words } from "./bits"
import { GreetingPicker } from "./greeting-picker"
import { Aligned, Breakdown, Meaning, WordRow } from "./greeting-breakdown"
import { Recorder } from "./voice"
import type { LessonScore } from "./speech/report"

export function LanguageSwitch() {
  const { update, log } = useHaru()
  const vi = vietnamese(log)
  return (
    <button
      className="text-link prev g-language"
      lang={vi ? "en" : "vi"}
      onClick={() => update({ "greeting.language": vi ? "en" : "vi" })}
    >
      <Languages size={16} />
      {vi ? "English" : "Tiếng Việt"}
    </button>
  )
}

function Customize({ phrase, day, vi }: { phrase: CoursePhrase; day: number; vi: boolean }) {
  const { stop, update } = useHaru()
  if (!phrase.pick) return null
  if (phrase.pick !== "reply") return <GreetingPicker slot={phrase.pick} />
  const labels: Record<number, string[]> = vi
    ? {
        8: ["Mỗi ngày", "Thỉnh thoảng"],
        9: ["Phim truyền hình", "Phim điện ảnh"],
        10: ["Chụp ảnh", "Đọc sách"],
        11: ["Ăn cay được", "Không giỏi ăn cay"],
        12: ["Bóng đá", "Âm nhạc"],
      }
    : {
        8: ["Every day", "Sometimes"],
        9: ["TV dramas", "Movies"],
        10: ["Taking photos", "Reading"],
        11: ["I can", "Not very well"],
        12: ["Soccer", "Music"],
      }
  return (
    <div
      className="seg g-visits"
      role="group"
      aria-label={vi ? "Chọn câu trả lời" : "Choose your answer"}
    >
      {labels[day].map((label, n) => (
        <button
          key={n}
          aria-pressed={phrase.id === day + "-" + (n + 1)}
          onClick={() => {
            if (phrase.id === day + "-" + (n + 1)) return
            stop()
            window.dispatchEvent(new Event("haru-pause"))
            update({ ["greeting.reply" + day]: n + 1 })
          }}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

// Keep each word on screen until the learner asks for the next one. The
// middle slot comes last in the two reusable “I ___ am / like” frames.
function Build({
  phrase,
  day,
  vi,
  onBuilt,
  known,
  onLearn,
}: {
  phrase: CoursePhrase
  day: number
  vi: boolean
  onBuilt: () => void
  known: boolean
  onLearn: () => void
}) {
  const { play, stop, autoplay, reading, update } = useHaru()
  const { parts, teach } = phrase
  const [seen, see] = useState(known ? phrase.parts.length : 1)
  const [count, set] = useState(0)
  const [wrong, miss] = useState(-1)
  const building = seen > parts.length
  const l = vi ? 1 : 0
  const [bank] = useState(() => {
    const choices = shuffled(
      parts.map((_, i) => i),
      day * 97 + phrase.id.charCodeAt(phrase.id.length - 1),
    )
    if (choices[0] === 0) choices.push(choices.shift()!)
    return choices
  })
  const order = parts.map(({ gloss }) => gloss[l].split(/ · | \+ | \(| \/ /)[0])
  function choose(n: number) {
    if (n !== count) {
      miss(n)
      return
    }
    miss(-1)
    if (n === parts.length - 1) {
      onBuilt()
      if (autoplay) play(phrase.line)
      else stop()
    } else {
      if (autoplay) play(parts[n].sound)
      set(count + 1)
    }
  }
  function reveal() {
    stop()
    if (seen < parts.length && autoplay) play(parts[teach[seen]].sound)
    if (seen + 1 === parts.length) onLearn()
    see(seen + 1)
  }
  return (
    <div className="panel g-card">
      <h2 className="g-intent">
        <Meaning phrase={phrase} vi={vi} />
      </h2>
      {!building ? (
        <>
          <div className="g-rows" aria-live="polite">
            {teach.slice(0, seen).map((n, j) => (
              <WordRow key={n} part={parts[n]} vi={vi} current={j === seen - 1} />
            ))}
          </div>
          {phrase.pick === "favorite" && seen === parts.length && (
            <div className="g-favorite">
              <p>
                {vi ? "Đến lượt bạn. Chọn thứ bạn thích." : "Your turn. Pick something you like."}
              </p>
              <div>
                {choices.favorite.slice(0, 4).map((c) => (
                  <button
                    key={c.ko}
                    aria-pressed={parts[1].sound[1] === c.ko}
                    onClick={() => {
                      if (autoplay) play(wordLine("favorite", c))
                      update({ "greeting.favorite": c.ko })
                    }}
                  >
                    {vi ? c.vi : c.en}
                  </button>
                ))}
              </div>
            </div>
          )}
          <button className="btn primary" onClick={reveal}>
            {seen < parts.length
              ? vi
                ? "Từ tiếp theo"
                : "Next word"
              : vi
                ? "Ghép câu"
                : "Build the sentence"}
            <ArrowRight size={18} />
          </button>
        </>
      ) : (
        <>
          <div className="g-order">
            <span className="eyebrow">{vi ? "Thứ tự tiếng Hàn" : "Korean word order"}</span>
            <ol aria-label={vi ? "Thứ tự ghép" : "Build in this order"}>
              {parts.map(({ ink, sound }, n) => (
                <li key={n} className={n === count ? "is-next" : n < count ? "is-set" : ""}>
                  <span data-ink={ink}>{order[n]}</span>
                  <b lang="ko" data-ink={ink}>
                    {n < count ? sound[1] : ""}
                  </b>
                </li>
              ))}
            </ol>
            <div role="status" className={wrong >= 0 ? "g-correct" : ""}>
              {wrong >= 0
                ? (vi ? "Tìm từ có nghĩa “" : "Look for “") + order[count] + "”."
                : (phrase.tip?.[l] ??
                  (vi ? "Chạm từng từ theo thứ tự trên." : "Tap the words in this order."))}
            </div>
          </div>
          <div className="g-bank">
            {bank.map((n) => {
              const { sound, ink } = parts[n]
              return (
                <button
                  key={n}
                  disabled={n < count}
                  onClick={() => choose(n)}
                  aria-label={sound[1]}
                  data-ink={ink}
                  className={n === wrong ? "is-wrong" : ""}
                >
                  <b lang="ko">{sound[1]}</b>
                  {reading(sound) && sound[3] && <small>{sound[3]}</small>}
                </button>
              )
            })}
          </div>
          <div className="g-tools">
            <button
              className="text-link"
              onClick={() => {
                miss(-1)
                set(0)
                see(parts.length)
              }}
            >
              {vi ? "Xem lại từ" : "Review words"}
            </button>
            <button
              disabled={!count}
              className="text-link"
              onClick={() => {
                miss(-1)
                set(count - 1)
              }}
            >
              <Undo2 size={16} />
              {vi ? "Hoàn tác" : "Undo"}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

type LessonProps = {
  phrase: CoursePhrase
  day: number
  last: boolean
  next: () => void
  lesson: LessonScore
}
export function Greeting(props: LessonProps) {
  // A substitution changes the target and clears the old take. Keep the
  // words the learner has already seen in this frame.
  const [known, learn] = useState(false)
  return (
    <Sentence key={props.phrase.line[1]} {...props} known={known} onLearn={() => learn(true)} />
  )
}
function Sentence({
  phrase,
  day,
  last,
  next,
  lesson,
  known,
  onLearn,
}: LessonProps & { known: boolean; onLearn: () => void }) {
  const { vi, saved } = lesson
  const { stop } = useHaru()
  const [built, build] = useState(phrase.parts.length === 1 || saved !== undefined)
  const [justScored, set] = useState(false)
  const [recording, capture] = useState(false)
  const [part, isolate] = useState<Line>()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [built])
  return (
    <section className="g-lesson" lang={vi ? "vi" : "en"}>
      <header className="g-heading">
        <h1>{phrase.prompt[vi ? 1 : 0]}</h1>
        <Friend size={56} kind={built ? "speak" : "cards"} />
      </header>
      {!recording && <Customize phrase={phrase} day={day} vi={vi} />}
      {!built ? (
        <Build
          phrase={phrase}
          day={day}
          vi={vi}
          onBuilt={() => build(true)}
          known={known}
          onLearn={onLearn}
        />
      ) : (
        <>
          <div className="panel g-card g-say">
            <div className="g-model">
              <Aligned phrase={phrase} vi={vi} />
              <div className="g-model-audio">
                <SoundPair line={phrase.line} />
                <Mark line={phrase.line} id={phrase.id} />
              </div>
            </div>
            {!recording && phrase.parts.length > 1 && (
              <Breakdown line={phrase.line} id={phrase.id} />
            )}
            <Recorder
              line={phrase.line}
              isolate={(sound) => {
                stop()
                window.dispatchEvent(new Event("haru-clip"))
                isolate(sound)
              }}
              lesson={{
                ...lesson,
                onResult: (score) => {
                  set(true)
                  lesson.onResult(score)
                },
              }}
              onCapture={capture}
            />
            {part && (
              <Sheet
                title={vi ? "Luyện âm riêng" : "Sound practice"}
                close={() => {
                  stop()
                  isolate(undefined)
                }}
              >
                <div className="g-model">
                  <Words large line={part} showEnglish={false} />
                  <SoundPair line={part} />
                </div>
                <Recorder line={part} language={vi ? "vi" : "en"} />
                <button
                  className="text-link"
                  onClick={() => {
                    stop()
                    isolate(undefined)
                  }}
                >
                  {vi ? "Trở lại câu của tôi" : "Back to my sentence"}
                </button>
              </Sheet>
            )}
            {saved === "self" && !justScored && (
              <small role="status">
                {vi ? "Đã tự luyện · Chưa chấm điểm" : "Practiced · Unscored"}
              </small>
            )}
            {typeof saved === "number" && !justScored && (
              <div className="g-saved">
                <Check size={16} /> {vi ? "Điểm đã chấm" : "Previous score"} · {saved}/100
              </div>
            )}
            {saved !== undefined && !recording && (
              <button className="btn primary" onClick={next}>
                {last
                  ? vi
                    ? "Luyện trực tiếp với OpenAI"
                    : "Live practice with OpenAI"
                  : vi
                    ? "Câu tiếp theo"
                    : "Next sentence"}
                <ArrowRight size={18} />
              </button>
            )}
          </div>
          {phrase.parts.length > 1 && !recording && (
            <button
              className="text-link g-rebuild"
              onClick={() => {
                stop()
                set(false)
                build(false)
              }}
            >
              <RotateCcw size={15} />
              {vi ? "Ghép lại" : "Rebuild"}
            </button>
          )}
        </>
      )}
    </section>
  )
}
