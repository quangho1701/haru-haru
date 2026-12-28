"use client"

import { useEffect, useRef, useState } from "react"
import {
  ArrowDown,
  ArrowLeft,
  Check,
  Ear,
  Eye,
  EyeOff,
  Lightbulb,
  Languages,
  Mic,
  RotateCcw,
  Shuffle,
  Volume2,
} from "lucide-react"
import { blockParts, byId, extra, shuffled, type Line } from "@/course/model"
import {
  ending,
  finalSound,
  greetingAudio,
  piece,
  selected,
  fragment as sound,
  translation,
  wordLine,
  type Choice,
} from "@/course/greeting-lines"
import {
  vietnamese,
  tileTone,
  swapCheck,
  type Assembly,
  type Bridge,
  type Exchange,
  type GreetingStep,
  type LessonNote,
} from "@/course/greetings"
import { useHaru } from "./store"
import { Action, Intro } from "./learn"
import { Mark, Reveal, SoundPair, Speaker, Words } from "./bits"
import { GreetingPicker } from "./greeting-picker"
import { Breakdown, Terms } from "./greeting-breakdown"
import { Recorder } from "./voice"

function useLanguage() {
  const { log } = useHaru()
  const vi = vietnamese(log)
  return { vi, t: (english: string, vietnamese: string) => (vi ? vietnamese : english) }
}

export function LanguageSwitch() {
  const { update } = useHaru()
  const { vi } = useLanguage()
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

function Rehearse({
  step,
  next,
  label,
  day,
}: {
  step: Exchange
  next: () => void
  label: string
  day: number
}) {
  const { t } = useLanguage()
  const { stop, play, active, autoplay, update, run } = useHaru()
  const [text, showText] = useState(false)
  const [hint, showHint] = useState(false)
  const [answer, showAnswer] = useState(false)
  const [finished, finish] = useState(false)
  const [listened, heard] = useState(false)
  const [meaning, pickMeaning] = useState<number>()
  const { meaningCheck } = step
  const { listen, goal, reply } = step
  function respond() {
    stop()
    update({ ["spoken." + day]: true })
    if (!reply) {
      next()
      return
    }
    finish(true)
    window.dispatchEvent(new Event("haru-pause"))
    window.scrollTo(0, 0)
    if (autoplay) play(reply)
  }
  if (finished && reply)
    return (
      <>
        <section className="panel g-finished">
          <span className="g-correct">
            <Ear size={19} />
            {t("Haru’s answer", "Haru trả lời")}
          </span>
          <Model line={reply} />
          <p className="g-rule">{step.replyNote}</p>
          <button
            className="text-link"
            onClick={() => {
              stop()
              finish(false)
              showAnswer(false)
              showHint(false)
            }}
          >
            <RotateCcw size={17} />
            {t("Ask again", "Hỏi lại")}
          </button>
        </section>
        {step.key === "their-name" && <NiceToMeet />}
        <Action button={label} onClick={next} />
      </>
    )
  const heardQuestion = !listen || listened || text
  const ready = heardQuestion && (!meaningCheck || meaning === meaningCheck.answer)
  return (
    <>
      {listen && (
        <section className="panel g-listen">
          <div className="spread">
            <button
              className="btn soft small"
              onClick={() => {
                if (active === listen[0]) stop()
                else {
                  heard(true)
                  play(listen)
                }
              }}
            >
              <Volume2 size={19} />
              {active === listen[0]
                ? t("Stop", "Dừng")
                : listened
                  ? t("Listen again", "Nghe lại")
                  : t("Listen to Haru", "Nghe Haru")}
            </button>
            <button className="text-link" aria-expanded={text} onClick={() => showText(!text)}>
              {text ? <EyeOff size={16} /> : <Eye size={16} />}
              {text ? t("Hide text", "Ẩn lời thoại") : t("Show text", "Xem lời thoại")}
            </button>
          </div>
          {text && (
            <div className="g-transcript">
              <Words line={listen} showEnglish={false} />
              <Speaker line={listen} slow mini />
              <p>{step.translation}</p>
              <Breakdown line={listen} />
            </div>
          )}
        </section>
      )}
      {heardQuestion && meaningCheck && (
        <section className="g-check">
          <h2>{t("What did Haru ask about?", "Haru vừa hỏi về điều gì?")}</h2>
          <div className="g-options g-meanings">
            {shuffled(
              meaningCheck.options.map((_, i) => i),
              (run?.seed ?? 0) + step.key.length,
            ).map((i) => (
              <button
                key={i}
                aria-pressed={meaning === i}
                disabled={ready && meaning !== i}
                className={meaning === i ? (ready ? "right" : "wrong") : ""}
                onClick={() => pickMeaning(i)}
              >
                {meaningCheck.options[i]}
              </button>
            ))}
          </div>
          {meaning !== undefined && <Feedback ok={ready} text={meaningCheck.clue} />}
        </section>
      )}
      {ready && (
        <>
          <section className="panel g-finished">
            <div className="spread">
              <h2 className="small-heading">{t("Your turn", "Đến lượt bạn")}</h2>
              <button className="text-link" onClick={() => showHint(!hint)} aria-expanded={hint}>
                <Lightbulb size={17} />
                {hint ? t("Hide hint", "Ẩn gợi ý") : t("Get a hint", "Gợi ý")}
              </button>
            </div>
            {hint && <p className="g-rule">{step.hint}</p>}
            {answer && (
              <>
                <Model line={goal} saveAs={step.saveAs} />
                <Breakdown line={goal} />
              </>
            )}
            {!answer && (
              <p className="g-say">
                {t(
                  "Try it from memory. You can record or just speak aloud.",
                  "Thử nói theo trí nhớ. Bạn có thể thu âm hoặc chỉ nói thành tiếng.",
                )}
              </p>
            )}
            <PracticeTake line={goal} />
            {day === 6 && step.pick && (hint || answer) && (
              <GreetingPicker slot={step.pick} quiet />
            )}
            <button
              className="text-link g-help"
              onClick={() => showAnswer(!answer)}
              aria-expanded={answer}
            >
              {answer ? <EyeOff size={17} /> : <Eye size={17} />}
              {answer ? t("Hide my line", "Ẩn câu mẫu") : t("Show my line", "Xem câu của tôi")}
            </button>
          </section>
          {step.listenFor && (
            <section className="panel g-study">
              <h2 className="small-heading">
                {t("Listen for these in the reply", "Khi nghe trả lời, chú ý các từ sau")}
              </h2>
              <Terms terms={step.listenFor} />
            </section>
          )}
          <Action
            button={
              reply
                ? t("I asked · hear the answer", "Đã hỏi · nghe câu trả lời")
                : t("I answered · continue", "Đã trả lời · tiếp tục")
            }
            onClick={respond}
          />
        </>
      )}
    </>
  )
}

export function Greeting({
  step,
  following,
  next,
  day,
}: {
  step: GreetingStep
  following?: GreetingStep
  next: () => void
  day: number
}) {
  const { t, vi } = useLanguage()
  const { log } = useHaru()
  const art =
    step.kind === "learn"
      ? "cards"
      : step.kind === "build"
        ? "haru"
        : step.listen
          ? "listen"
          : "speak"
  const label = !following
    ? t("Recall from memory", "Ôn theo trí nhớ")
    : following.kind === "speak"
      ? t("Try a conversation", "Thử trò chuyện")
      : following.kind === "build"
        ? t("Build the sentence", "Ghép câu")
        : step.key === "topic"
          ? t("Where does my name go?", "Tên mình đứng ở đâu?")
          : t("Continue", "Tiếp tục")
  const key =
    step.pick === "visit"
      ? String(log["greeting.visit"]?.value)
      : step.pick
        ? selected(step.pick, log).ko
        : step.key
  return (
    <div className="g-lesson" lang={vi ? "vi" : "en"}>
      <Intro title={step.title} copy={step.lead} art={art} />
      {step.pick && step.kind !== "speak" && <GreetingPicker slot={step.pick} />}
      {step.kind === "learn" ? (
        <Study key={key} step={step} next={next} label={label} />
      ) : step.kind === "build" ? (
        <Assemble key={key} step={step} next={next} label={label} />
      ) : (
        <Rehearse key={key} step={step} next={next} label={label} day={day} />
      )}
      {step.pick && step.kind === "speak" && day !== 6 && <GreetingPicker slot={step.pick} quiet />}
    </div>
  )
}

function WordOrder({ bridge }: { bridge: Bridge }) {
  const { t } = useLanguage()
  const colors = ["topic", "end", "detail"]
  return (
    <div className="g-order">
      <div className="g-order-row">
        <small>{t("English", "Tiếng Việt")}</small>
        <span>
          {bridge.words.map((word, i) => (
            <b key={i} className={"g-" + colors[i]}>
              {word}
            </b>
          ))}
        </span>
      </div>
      <ArrowDown size={18} aria-hidden="true" />
      <div className="g-order-row">
        <small>{t("Korean order", "Thứ tự Hàn")}</small>
        <span>
          {bridge.order.map((i) => (
            <b key={i} className={"g-" + colors[i]}>
              {bridge.words[i]}
            </b>
          ))}
        </span>
      </div>
    </div>
  )
}

function CompareNames({ names }: { names: [Choice, Choice] }) {
  const { reading } = useHaru()
  const { t } = useLanguage()
  return (
    <div className="g-compare">
      {names.map((c) => {
        const final = finalSound(c.ko)
        const noun = wordLine("name", c)
        const tail = piece(final ? "final" : "vowel")
        const combined = greetingAudio.find((l) => l[0] === "g-name-say-" + c.hint)
        const sounds = blockParts(c.ko.slice(-1))
        const word = combined ?? noun
        return (
          <div key={c.ko}>
            <div>
              <strong className="g-detail" lang="ko">
                {c.ko.slice(0, -1)}
                <span
                  className={
                    final ? "g-batchim" : /^[ㅏㅐㅑㅒㅓㅔㅕㅖㅣ]$/.test(sounds[1]) ? "g-vowel" : ""
                  }
                >
                  {c.ko.slice(-1)}
                </span>
              </strong>
              <small>{c.en}</small>
            </div>
            <div className="g-condition">
              <span className="g-letters" lang="ko">
                {sounds.slice(0, -1).join(" + ")} + <mark>{sounds.at(-1)}</mark>
              </span>
              <small>
                {final
                  ? t("consonant", "phụ âm cuối") + (final === "ㅇ" ? " (ng)" : "")
                  : t("vowel", "nguyên âm") + (sounds.at(-1) === "ㅣ" ? " (i)" : "")}
              </small>
            </div>
            <div>
              <strong lang="ko" className="g-end">
                {ending(c.ko)}
              </strong>
              {reading(noun) && <small>{tail[3]}</small>}
            </div>
            <Speaker mini line={word} />
          </div>
        )
      })}
    </div>
  )
}

function Model({ line, saveAs, tiles }: { line: Line; saveAs?: string; tiles?: string[] }) {
  const { reading, log } = useHaru()
  const { vi } = useLanguage()
  let cursor = 0
  const groups = tiles?.map((tile, i) => {
    const start = line[1].indexOf(tile, cursor)
    const space = line[1].slice(cursor, start)
    cursor = start + tile.length
    const role = tileTone(tiles, i)
    return (
      <span key={i} className={"g-" + role}>
        {space}
        {tile}
      </span>
    )
  })
  return (
    <div className="g-model">
      <div className="g-model-text">
        <b lang="ko">
          {groups ? (
            <>
              {groups}
              {line[1].slice(cursor)}
            </>
          ) : (
            line[1]
          )}
        </b>
        {reading(line) && line[3] && <span className="roman">{line[3]}</span>}
        <span className="meaning">{vi ? translation(line, log) : line[2]}</span>
      </div>
      <div className="button-row">
        <SoundPair line={line} />
        {saveAs && <Mark line={line} id={saveAs} />}
      </div>
    </div>
  )
}

function Feedback({ text, ok }: { text: string; ok: boolean }) {
  return (
    <div className={"g-feedback " + (ok ? "success" : "retry")} role="status">
      {ok ? <Check size={19} /> : <Lightbulb size={19} />}
      <span>{text}</span>
    </div>
  )
}

function Study({ step, next, label }: { step: LessonNote; next: () => void; label: string }) {
  const { check, result } = step
  const { t } = useLanguage()
  const { play, stop, reading, run } = useHaru()
  const [pick, choose] = useState("")
  const correct = !check || pick === check.answer
  const answers = check
    ? shuffled([check.answer, check.other], (run?.seed ?? 0) + step.key.length * 103)
    : []
  const action = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (correct && pick) action.current?.scrollIntoView({ block: "nearest" })
  }, [correct, pick])
  return (
    <>
      <section className="panel g-study">
        <Terms terms={step.terms} />
        {step.bridge && <WordOrder bridge={step.bridge} />}
        {step.compare && <CompareNames names={step.compare} />}
        <div className="g-rule">
          <Lightbulb size={19} />
          <div>
            <p>{step.rule}</p>
            {step.sounds && (
              <div className="g-rule-audio">
                {step.sounds.map((line) => (
                  <div key={line[0]}>
                    <Speaker mini line={line} />
                    <b lang="ko">{line[1]}</b>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
      {check && (
        <section className="g-check">
          <h2>{check.question}</h2>
          <div className="g-options">
            {answers.map((answer) => {
              const line = sound(answer)
              const active = answer === pick
              return (
                <button
                  key={answer}
                  className={active ? (correct ? "right" : "wrong") : ""}
                  aria-pressed={active}
                  disabled={correct && !active}
                  onClick={() => {
                    if (correct && active) {
                      play(line)
                      return
                    }
                    stop()
                    choose(answer)
                    if (answer === check.answer && result) play(result)
                    else play(line)
                  }}
                >
                  <b lang="ko">{answer}</b>
                  {reading(line) && line[3] && <small>{line[3]}</small>}
                  {correct && active && <Check size={17} />}
                </button>
              )
            })}
          </div>
          {pick && <Feedback ok={correct} text={correct ? check.why : check.retry} />}
        </section>
      )}
      {correct && result && (
        <div className="g-reveal">
          <Model line={result} saveAs={byId[result[0]] ? result[0] : undefined} />
          {step.key === "hello" && <PracticeTake line={result} />}
        </div>
      )}
      {correct ? (
        <div ref={action}>
          <Action button={label} onClick={next} />
        </div>
      ) : (
        <p className="micro-hint g-hint">
          <Volume2 size={16} />
          {t(
            "Tap a speaker to hear a piece. Choose an answer to continue.",
            "Chạm loa để nghe từng phần. Chọn một đáp án để tiếp tục.",
          )}
        </p>
      )}
    </>
  )
}

// Use the same recorder, syllable report and optional sound drills as Speak aloud.
function PracticeTake({ line }: { line: Line }) {
  const { stop } = useHaru()
  const { t, vi } = useLanguage()
  const [part, setPart] = useState<Line>()
  function change(l?: Line) {
    stop()
    setPart(l)
  }
  return (
    <div className="g-take">
      {part && <Model line={part} />}
      <Recorder
        language={vi ? "vi" : "en"}
        key={(part ?? line)[0]}
        line={part ?? line}
        isolate={part ? undefined : change}
      />
      {part && (
        <button className="text-link" onClick={() => change()}>
          <ArrowLeft size={16} />
          {t("Back to my sentence", "Trở lại câu của tôi")}
        </button>
      )}
    </div>
  )
}

function NiceToMeet() {
  const { t } = useLanguage()
  const { play } = useHaru()
  const [revealed, show] = useState(false)
  return (
    <section className="panel g-study">
      <Reveal label={t("How do I say “Nice to meet you”?", "Nói “Rất vui được gặp bạn” thế nào?")}>
        <Terms
          terms={[
            [
              piece("meet"),
              t("glad to meet someone", "vui khi gặp ai đó"),
              t("This is the dictionary form.", "Đây là dạng từ điển."),
            ],
          ]}
        />
        <p className="g-rule">
          {t(
            "Drop 다. In this word, ㅂ changes to 우 before 어요. The sounds 우 and 어 join to make 워. Try joining 반가 and 워요.",
            "Bỏ 다. Với từ này, ㅂ đổi thành 우 trước 어요. Âm 우 và 어 nhập lại thành 워. Thử ghép 반가 và 워요.",
          )}
        </p>
        {revealed ? (
          <>
            <Model line={extra.glad} />
            <PracticeTake line={extra.glad} />
          </>
        ) : (
          <button
            className="text-link"
            onClick={() => {
              show(true)
              play(extra.glad)
            }}
          >
            <Volume2 size={16} />
            {t("Check how it sounds", "Nghe để đối chiếu")}
          </button>
        )}
      </Reveal>
    </section>
  )
}

function TrySwap({ swap }: { swap: NonNullable<Assembly["swap"]> }) {
  const { play, stop, run, log } = useHaru()
  const { t, vi } = useLanguage()
  const [show, set] = useState(false)
  const [guess, choose] = useState("")
  const check = swapCheck(swap, vi)
  const correct = guess === check.answer
  return (
    <section className="g-swap">
      <button
        className="text-link"
        aria-expanded={show}
        onClick={() => {
          stop()
          set(!show)
          choose("")
        }}
      >
        <Shuffle size={17} />
        {t("Try a different word", "Thử thay một từ")}
      </button>
      {show && (
        <div>
          <div className="g-alt">
            <Speaker line={swap.word} mini />
            <Words
              line={
                vi
                  ? [swap.word[0], swap.word[1], translation(swap.word, log), swap.word[3]]
                  : swap.word
              }
            />
          </div>
          <p>{swap.explanation}</p>
          <div className="g-check">
            <h2>{check.question}</h2>
            <div className="g-options">
              {shuffled([check.answer, check.other], run?.seed ?? 0).map((option) => (
                <button
                  key={option}
                  aria-pressed={guess === option}
                  disabled={correct && guess !== option}
                  className={guess === option ? (correct ? "right" : "wrong") : ""}
                  onClick={() => {
                    choose(option)
                    play(option === check.answer ? swap.answer : sound(option))
                  }}
                >
                  <b lang="ko">{option}</b>
                </button>
              ))}
            </div>
            {guess && <Feedback ok={correct} text={correct ? check.why : check.retry} />}
          </div>
          {correct && <Model line={swap.answer} />}
        </div>
      )}
    </section>
  )
}

function Assemble({ step, next, label }: { step: Assembly; next: () => void; label: string }) {
  const { play, stop, reading, run } = useHaru()
  const { t } = useLanguage()
  const [placed, set] = useState<number[]>([])
  const [miss, setMiss] = useState<number>()
  const [hints, setHints] = useState(false)
  const { tiles, cues, goal, wrong } = step
  const bank = wrong ? [...tiles, wrong[0]] : tiles
  const order = shuffled(
    bank.map((_, i) => i),
    (run?.seed ?? 0) + step.key.length * 37,
  )
  if (order.every((i, index) => i === index)) order.reverse()
  const i = placed.length
  const done = i === tiles.length
  // Either identical tile may fill a slot, including names like 이 or 저는.
  function choose(k: number) {
    const text = bank[k]
    if (text !== tiles[i]) {
      setMiss(k)
      play(sound(text))
      return
    }
    const next = [...placed, k]
    setMiss(undefined)
    set(next)
    if (next.length === tiles.length) {
      window.scrollTo(0, 0)
      play(goal)
    } else play(sound(text))
  }
  function reset(count = 0) {
    stop()
    set(placed.slice(0, count))
    setMiss(undefined)
  }
  const prompt = t("Look for “", "Tìm phần “") + cues[i] + t("” next.", "” tiếp theo.")
  const feedback =
    miss === undefined
      ? ""
      : wrong && miss === tiles.length
        ? wrong[1]
        : miss === tiles.length - 1 && i < tiles.length - 1
          ? t("That part comes last. ", "Phần đó đứng cuối. ") + prompt
          : t("That piece means “", "Phần đó là “") + cues[miss] + t("”. ", "”. ") + prompt
  return done ? (
    <>
      <section className="panel g-finished">
        <div className="spread">
          <span className="g-correct">
            <Check size={18} />
            {t("Your sentence", "Câu của bạn")}
          </span>
          <button className="text-link" onClick={() => reset()}>
            <RotateCcw size={16} />
            {t("Rebuild", "Ghép lại")}
          </button>
        </div>
        <Model line={goal} tiles={tiles} saveAs={step.saveAs} />
        <Breakdown line={goal} assembly={step} />
        <div className="g-rule">
          <Lightbulb size={19} />
          <p>{step.reason}</p>
        </div>
        <p className="g-say">
          {t(
            "Say it aloud. Record if you’d like feedback.",
            "Nói thành tiếng. Thu âm nếu muốn được chấm.",
          )}
        </p>
        <PracticeTake line={goal} />
      </section>
      {step.swap && <TrySwap swap={step.swap} />}
      <Action button={label} onClick={next} />
    </>
  ) : (
    <>
      <section className="panel g-puzzle">
        <div className="spread">
          <strong>{t("Tap in Korean order", "Chạm theo thứ tự tiếng Hàn")}</strong>
          <button
            className="icon-btn"
            disabled={!i && miss === undefined}
            aria-label={t("Start over", "Làm lại")}
            onClick={() => reset()}
          >
            <RotateCcw size={18} />
          </button>
        </div>
        <div
          className="g-slots"
          role="group"
          aria-live="polite"
          aria-label={t("Your sentence", "Câu của bạn")}
        >
          {tiles.map((token, n) => (
            <button
              key={n}
              className={n < i ? "filled" : n === i ? "next" : ""}
              onClick={() => reset(n)}
              disabled={n >= i}
              aria-label={n < i ? t("Undo from ", "Làm lại từ ") + token : undefined}
            >
              <b lang={n < i ? "ko" : "en"}>{n < i ? token : n + 1}</b>
              {(hints || n < i) && <small>{cues[n]}</small>}
            </button>
          ))}
        </div>
        <div className="g-bank">
          {order.map((k) => {
            const token = bank[k],
              line = sound(token)
            return (
              <button
                key={k}
                className={miss === k ? "wrong" : ""}
                disabled={placed.includes(k)}
                onClick={() => choose(k)}
              >
                <b lang="ko">{token}</b>
                {reading(line) && line[3] && <small>{line[3].replace(/[.?!]/g, "")}</small>}
              </button>
            )
          })}
        </div>
        {miss !== undefined && <Feedback ok={false} text={feedback} />}
        <button className="text-link g-help" aria-pressed={hints} onClick={() => setHints(!hints)}>
          <Lightbulb size={17} />
          {hints
            ? t("Hide meanings", "Ẩn gợi ý")
            : t("Show meanings in order", "Gợi ý thứ tự nghĩa")}
        </button>
      </section>
      <p className="micro-hint g-hint">
        <Mic size={16} />
        {t(
          "Say each piece as you tap. Tap a filled spot to undo.",
          "Nói từng phần khi chạm. Chạm ô đã điền để sửa.",
        )}
      </p>
    </>
  )
}
