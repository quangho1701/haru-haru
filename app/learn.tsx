"use client"
import { HangulKeys } from "./hangul-keys"
import { useMemo, useState, type ReactNode } from "react"
import {
  Check,
  Play,
  RotateCcw,
  Eye,
  EyeOff,
  Turtle,
  Layers,
  Lightbulb,
  Keyboard,
  Pause,
} from "lucide-react"
import { useHaru } from "./store"
import {
  Friend,
  Mark,
  PlayAll,
  Speaker,
  Words,
  LineRow,
  SoundPair,
  Tip,
  Score,
  Reveal,
} from "./bits"
import {
  type Day,
  asName,
  byId,
  days,
  normalize,
  learnedLines,
  shuffled,
  blockParts,
  isCheckpoint,
} from "@/course/model"
import { readReview, schedule, ymd } from "@/course/state"
export type Move = { d: Day; next: () => void; solo?: boolean }
export function Action({
  children,
  button,
  disabled = false,
  onClick,
  kind = "primary",
}: {
  children?: ReactNode
  button: string
  disabled?: boolean
  onClick: () => void
  kind?: "primary" | "soft" | "ghost"
}) {
  return (
    <div className="actions">
      {children}
      <button className={"btn " + kind} disabled={disabled} onClick={onClick}>
        {button}
      </button>
    </div>
  )
}
export function Intro({ title, copy, art }: { title: string; copy: string; art?: string }) {
  return (
    <div className="exercise-intro">
      <div>
        <h1>{title}</h1>
        <p>{copy}</p>
      </div>
      {art && <Friend size={78} kind={art} />}
    </div>
  )
}
export function Phrases({ d, next }: Move) {
  const focus = learnedLines(d)
  const { log, play, active, stop, update, heard } = useHaru()
  const [blind, hide] = useState(isCheckpoint(d.n))

  const name = String(log.name?.value || "")
  const personalized = asName(name)
  return (
    <>
      <Intro
        title={isCheckpoint(d.n) ? "Try it from memory" : "Meet three phrases"}
        copy={d.scene}
        art="cards"
      />
      <div className="work panel phrases">
        <div className="button-row">
          <div className="play-three">
            <PlayAll lines={focus} label="Play all three" />
            <PlayAll lines={focus} slow />
          </div>
          <button className="text-link" onClick={() => hide((v) => !v)}>
            {blind ? <Eye /> : <EyeOff />}
            {blind ? "Show hints" : "Hide hints"}
          </button>
        </div>
        {focus.map((line, i) => (
          <section key={line[0]} className={"study-line " + (active === line[0] ? "current" : "")}>
            <Speaker line={line} />
            <button
              className="speak-text"
              onClick={() => (active === line[0] ? stop() : play(line))}
            >
              <span className="eyebrow">
                {["Listen for", "Your reply", "Ask back"][i]}
                {heard.has(line[0]) && <Check size={15} />}
              </span>
              <Words line={line} roman={blind ? false : undefined} showEnglish={!blind} />
            </button>
            <Mark line={line} />
          </section>
        ))}
        <Tip>{d.note}</Tip>
        {d.n === 1 && (
          <Reveal label="Try your own name">
            <label className="setting-row">
              Name in Hangul
              <input
                className="entry"
                placeholder="e.g. 유나"
                lang="ko"
                value={name}
                onChange={(e) => update({ name: e.target.value })}
                maxLength={16}
              />
            </label>
            <HangulKeys value={name} limit={16} onChange={(name) => update({ name })} />
            <p>
              {personalized ? (
                <span lang="ko">{personalized}</span>
              ) : (
                "You can say your name aloud in the gap. Try 저는 …예요 for a name ending in a vowel, or 저는 …이에요 after a consonant."
              )}
            </p>
          </Reveal>
        )}
      </div>
      <p className="micro-hint">Echo each line, then hide the hints and try again.</p>
      <Action button="Listen to the scene" onClick={next} />
    </>
  )
}
export function Listening({ d, next, solo }: Move) {
  const [part, setPart] = useState(0)
  const { play, stop, active, run } = useHaru()
  const [text, reveal] = useState(false)
  const [started, hear] = useState(false)
  const [chosen, select] = useState(-1)
  const [missed, miss] = useState<number[]>([])
  const seq = useMemo(() => [0, 1, 3, 5, 6].map((i) => d.lines[i]), [d])
  const oth = useMemo(() => [0, 2, 4, 5, 6].map((i) => d.lines[i]), [d])
  const [alt] = useState(() => (d.n + (run?.seed || 0)) % 2 === 1)
  const altNow = part === 0 ? alt : !alt
  const scene = altNow ? oth : seq
  const target = part === 0 ? scene[1] : scene[4]
  const options = useMemo(
    () =>
      part === 0
        ? shuffled([d.lines[1], d.lines[2]], d.n * 137 + (run?.seed || 0))
        : shuffled(
            [d.lines[6], days[(d.n + 7) % 180].lines[6], days[(d.n + 12) % 180].lines[6]],
            d.n * 381 + (run?.seed || 0),
          ),
    [part, d, run?.seed],
  )
  const correct = chosen >= 0 && options[chosen][0] === target[0]
  const wrong = chosen >= 0 && !correct
  const pos = scene.findIndex((l) => l[0] === active)
  const playing = pos !== -1
  const listen = (slow = false) => {
    hear(true)
    if (playing && !slow) {
      stop()
      return
    }
    play(scene, slow)
  }
  function check(i: number) {
    if (correct) return
    stop()
    select(i)
    if (options[i][0] !== target[0]) {
      miss((a) => Array.from(new Set([...a, i])))
      play(target, true)
    } else play(target)
  }
  function proceed() {
    stop()
    if (part === 0 && solo) {
      setPart(1)
      reveal(false)
      hear(false)
      select(-1)
      miss([])
      window.scrollTo(0, 0)
      return
    }
    next()
  }
  return (
    <>
      <Intro title={part === 0 ? "Listen in" : "A different reply"} copy={d.scene} art="listen" />
      <div className="work panel listen-box">
        <div className="audio-strip">
          <button
            className="audio-play"
            onClick={() => listen()}
            aria-label={playing ? "Pause scene" : "Play scene"}
          >
            {playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
          </button>
          <div className="wave" aria-hidden="true">
            {Array.from({ length: 39 }, (_, i) => (
              <i
                key={i}
                className={playing && i < ((pos + 1) * 39) / 5 ? "lit" : ""}
                style={{
                  height:
                    9 + Math.round(22 * Math.abs(Math.sin(i * 7.7) * Math.cos(i * 0.32))) + "px",
                  animationDelay: (i % 8) * 0.1 + "s",
                }}
              />
            ))}
          </div>
          <button
            className="audio-slow"
            onClick={() => listen(true)}
            aria-label="Play the scene slowly"
          >
            <Turtle />
          </button>
        </div>
        <div className="audio-caption">
          <span>
            {playing
              ? "Line " + (pos + 1) + " of 5"
              : started
                ? "Replay anytime"
                : "Tap play to listen"}
          </span>
          <button
            className="text-link"
            onClick={() => {
              reveal((v) => !v)
              hear(true)
            }}
          >
            {text ? "Hide transcript" : "Show transcript"}
          </button>
        </div>
        {text && (
          <div className="transcript">
            {scene.map((line, i) => (
              <LineRow line={line} key={line[0]} tag={i === 1 || i === 3 ? "You" : "Partner"} />
            ))}
          </div>
        )}
        <h2 className="small-heading">
          {part === 0 ? "Which reply did you hear?" : "What did the partner say at the end?"}
        </h2>
        <div className="option-list">
          {options.map((line, i) => (
            <button
              key={i}
              className={
                "answer-opt " +
                (chosen === i ? (correct ? "right" : "wrong") : missed.includes(i) ? "wrong" : "")
              }
              aria-pressed={chosen === i}
              onClick={() => check(i)}
              disabled={(!started && !text) || (correct && i !== chosen)}
            >
              <span className="option-letter">{String.fromCharCode(65 + i)}</span>
              <span>
                {line[2]}
                {(correct || text) && (
                  <span className="translation" lang="ko">
                    {line[1]}
                  </span>
                )}
              </span>
              {chosen === i && correct ? <Check /> : null}
            </button>
          ))}
        </div>
        <div aria-live="polite">
          {correct ? (
            <Score subtitle={target[2]}>
              You caught it! <span lang="ko">{target[1]}</span>
            </Score>
          ) : wrong ? (
            <p className="try-again">Listen to the key line again, then try the other meaning.</p>
          ) : null}
        </div>
      </div>
      {correct && (
        <Action
          button={
            part === 0 && solo
              ? "Try the other version"
              : solo
                ? "Finish practice"
                : d.n <= 30
                  ? "Practice Hangul"
                  : "Practice writing"
          }
          onClick={proceed}
        />
      )}
    </>
  )
}
export function Writer({ d, next, solo }: Move) {
  const [round, setRound] = useState(0)
  const { play, stop, run } = useHaru()
  const [keymode, type] = useState(false)
  const [selections, choose] = useState<number[]>([])
  const [typed, write] = useState("")
  const [shown, hint] = useState(d.n <= 3)
  const [checked, check] = useState(false)
  const line = d.lines[round === 0 ? 7 : 1]
  const full = line[1].replace(/[.,?!…]/g, "").trim()
  const expected = normalize(full)
  const chunks = round === 0 || !full.includes(" ") ? Array.from(expected) : full.split(/\s+/)
  const bank = (() => {
    const extras =
      round === 0
        ? ["안", "리", "호", "다", "모", "서", "가", "바", "요", "우", "나", "미"].filter(
            (t) => !chunks.includes(t),
          )
        : ["가끔", "어제", "우리", "다음", "저는", "여기", "내일"].filter(
            (t) => !chunks.includes(t),
          )
    const more = shuffled(extras, d.n + round * 419)
    const mixed = shuffled(
      [...chunks, ...more.slice(0, round ? 1 : 2)],
      Math.floor((run?.seed || 0) % 27113) + 13 * round + d.n,
    )
    if (mixed.slice(0, chunks.length).join("") === chunks.join("")) mixed.reverse()
    return mixed
  })()
  const attempt = keymode ? typed : selections.map((i) => bank[i]).join(round ? " " : "")
  const answer = normalize(attempt)
  const right = checked && answer === expected
  const miss = checked && !right
  const mismatch = Array.from(expected).findIndex((s, k) => s !== answer[k])
  const reset = () => {
    choose([])
    write("")
    check(false)
  }
  const submit = () => {
    if (!answer) return
    check(true)
    if (answer === expected) play(line)
  }
  const advance = () => {
    stop()
    if (round === 0) {
      reset()
      hint(d.n === 1)
      setRound(1)
      window.scrollTo(0, 0)
    } else next()
  }
  return (
    <>
      <Intro
        title={round ? "Build your reply" : "Write what you hear"}
        copy={
          round
            ? "Rebuild the example reply. Say it as you write."
            : "Listen, then spell the word with Hangul blocks. You can tap tiles or type."
        }
        art="write"
      />
      <div className="work panel writing">
        <div className="write-prompt">
          <SoundPair line={line} />
          <div>
            <span className="eyebrow">
              {round ? "Reply" : "Word"} {round + 1} / 2
            </span>
            <h2 className="small-heading">{line[2]}</h2>
          </div>
        </div>
        <div className="write-row controls">
          <button className="text-link" onClick={() => hint((v) => !v)}>
            <Lightbulb size={18} />
            {shown ? "Hide hint" : "Show hint"}
          </button>
          <HangulKeys
            model={full}
            value={attempt}
            limit={130}
            disabled={right}
            onChange={(s) => {
              write(s)
              choose([])
              check(false)
              type(true)
            }}
          />
          <button
            className="text-link"
            disabled={right}
            onClick={() => {
              type(!keymode)
              reset()
            }}
          >
            {keymode ? <Layers size={18} /> : <Keyboard size={18} />}
            {keymode ? "Use tiles" : "Use keyboard"}
          </button>
        </div>
        {shown && (
          <div className="model-hint">
            <Words line={line} showEnglish={false} />
            {!round && (
              <span className="parts" lang="ko">
                {Array.from(expected)
                  .map((x) => blockParts(x).join(" + ") + " = " + x)
                  .join(" · ")}
              </span>
            )}
          </div>
        )}
        {keymode ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              submit()
            }}
          >
            <input
              autoCapitalize="off"
              spellCheck="false"
              autoComplete="off"
              type="text"
              lang="ko"
              className="entry answer-field"
              placeholder="한글"
              value={typed}
              maxLength={130}
              aria-label="Type your answer in Korean"
              onChange={(e) => {
                write(e.target.value)
                check(false)
              }}
              disabled={right}
            />
          </form>
        ) : (
          <>
            <div className="tray" aria-label="Your answer">
              {!selections.length ? (
                <span className="tray-empty">Tap the tiles in order</span>
              ) : (
                selections.map((i) => (
                  <button
                    lang="ko"
                    key={i}
                    disabled={right}
                    className="tile"
                    onClick={() => {
                      choose(selections.filter((x) => x !== i))
                      check(false)
                    }}
                  >
                    {bank[i]}
                  </button>
                ))
              )}
              <button
                className="icon-btn"
                aria-label="Clear answer"
                disabled={right || !selections.length}
                onClick={reset}
              >
                <RotateCcw size={19} />
              </button>
            </div>
            <div className="tiles">
              {bank.map((s, i) => (
                <button
                  key={i}
                  lang="ko"
                  className="tile"
                  disabled={right || selections.includes(i)}
                  onClick={() => {
                    choose((old) => [...old, i])
                    check(false)
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </>
        )}
        <div aria-live="polite">
          {right ? (
            <Score subtitle={line[2]}>
              <span lang="ko">{line[1]}</span>
            </Score>
          ) : miss ? (
            <p className="try-again">
              {mismatch === -1 ? (
                "You have the word. Remove the extra characters."
              ) : (
                <>
                  Check block {mismatch + 1}.{" "}
                  {answer[mismatch] ? (
                    <>
                      You wrote <b lang="ko">{answer[mismatch]}</b>.{" "}
                    </>
                  ) : null}
                  Listen for <b lang="ko">{expected[mismatch]}</b> and try again.
                </>
              )}
            </p>
          ) : (
            <p className="micro-hint">
              {keymode
                ? "Punctuation and spacing are optional."
                : "Tap a tile in your answer to put it back."}
            </p>
          )}
        </div>
      </div>
      <Action
        button={
          right
            ? round
              ? solo
                ? "Finish writing"
                : "Practice speaking"
              : "Try a full reply"
            : "Check answer"
        }
        disabled={!answer}
        onClick={right ? advance : submit}
      />
    </>
  )
}
export function Recall({
  ids,
  next,
  review = false,
  solo = false,
}: {
  ids: string[]
  next: () => void
  review?: boolean
  solo?: boolean
}) {
  const { log, update, play, stop, today } = useHaru()
  const [queue, queueSet] = useState(() => Array.from(new Set(ids)).filter((k) => byId[k]))
  const [i, setI] = useState(0)
  const [open, reveal] = useState(false)
  const [again, add] = useState<string[]>([])
  const [finish, setFinish] = useState(false)
  const id = queue[i]
  const line = byId[id]
  const previous = readReview(log, id)
  const repeat = again.includes(id)
  const question = id?.endsWith("-5") || id?.endsWith("-0")
  function mark(result: "again" | "good" | "easy") {
    stop()
    const { level, due } = schedule(previous, repeat ? "again" : result, ymd())
    const items = result === "again" && !repeat ? [...queue, id] : queue
    if (items.length !== queue.length) {
      queueSet(items)
      add([...again, id])
    }
    update({ ["card." + id]: due + "/" + level })
    reveal(false)
    if (i + 1 < items.length) setI(i + 1)
    else if (solo) setFinish(true)
    else next()
  }
  if (finish || !line)
    return (
      <>
        <div className="work panel big-center">
          <Friend kind="crown" size={116} />
          <h1>{line ? "Review complete" : "Ready when you are"}</h1>
          <p>
            {line
              ? ids.length + " phrases practiced. Your next review is scheduled."
              : "Start a lesson to collect more phrases."}
          </p>
        </div>
        <Action button="Done" onClick={next} />
      </>
    )
  return (
    <>
      <Intro
        title={review ? "A quick warm-up" : "Can you remember?"}
        copy={
          review
            ? "Give yourself about two minutes. Say each phrase in Korean, then check."
            : "Say it in Korean before revealing the answer."
        }
        art="cards"
      />
      <div className="panel flashcard work">
        <div className="spread">
          <span className="eyebrow">
            {question ? "Ask in Korean" : "Say in Korean"} · {i + 1} / {queue.length}
          </span>
          <Mark line={line} />
        </div>
        <div className="flash-body">
          <h2>{line[2]}</h2>
          {open ? (
            <>
              <Words line={line} large showEnglish={false} />
              <SoundPair line={line} />
            </>
          ) : (
            <button
              className="btn soft"
              onClick={() => {
                reveal(true)
                play(line)
              }}
            >
              <Eye />
              Reveal phrase
            </button>
          )}
        </div>
        <p className="micro-hint">
          {repeat
            ? "A second try. You’ll see this line again tomorrow."
            : open
              ? "How easily did the Korean come to mind?"
              : "Try it aloud, even if you remember just one word."}
        </p>
      </div>
      {open && (
        <div className="rating actions">
          {(["again", "good", "easy"] as const).map((result, k) => {
            const data = schedule(previous, repeat ? "again" : result, today)
            const daysLeft = Math.max(
              1,
              Math.round((Date.parse(data.due) - Date.parse(today)) / 86400000),
            )
            return (
              <button
                className={"rate " + ["pink", "butter", "mint"][k]}
                key={k}
                onClick={() => mark(result)}
              >
                <strong>{["Again", "Got it", "Easy"][k]}</strong>
                <span>
                  {repeat
                    ? "Tomorrow"
                    : !k
                      ? "Retry + 1 day"
                      : daysLeft === 1
                        ? "Tomorrow"
                        : daysLeft + " days"}
                </span>
              </button>
            )
          })}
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
          <p className="micro-hint">Finish any remaining cards in Practice.</p>
        </div>
      )}
    </>
  )
}
