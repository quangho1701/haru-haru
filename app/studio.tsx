"use client"
import { useState, useRef, type PointerEvent as PE } from "react"
import { Play, RotateCcw, Undo2, Volume2, Eye } from "lucide-react"
import { type Sound, studios, type Line, blockParts, shuffled } from "@/course/model"
import { useHaru } from "./store"
import { Tip, Score, Speaker } from "./bits"
import { Intro, Action } from "./learn"
const example = (entry: Sound): Line => [entry[1], entry[2], entry[3], ""]
const guide: Record<string, string[]> = {
  ㅏ: ["M89 35 V185", "M89 103 H148"],
  ㅓ: ["M60 103 H125", "M125 35 V185"],
  ㅗ: ["M110 65 V134", "M36 134 H184"],
  ㅜ: ["M36 84 H184", "M110 84 V153"],
  ㅡ: ["M35 110 H185"],
  ㅣ: ["M110 34 V186"],
  ㄴ: ["M50 49 V169 H170"],
  ㄱ: ["M47 52 H168 V174"],
  ㅁ: ["M50 49 V169", "M50 49 H169 V169", "M50 169 H169"],
  ㅇ: ["M110 42 a68 68 0 1 0 0 136 a68 68 0 1 0 0 -136"],
  ㅑ: ["M89 35 V185", "M89 79 H148", "M89 126 H148"],
  ㅕ: ["M64 79 H124", "M64 126 H124", "M124 35 V185"],
  ㅛ: ["M85 75 V137", "M134 75 V137", "M36 137 H184"],
  ㅠ: ["M36 80 H184", "M85 80 V146", "M134 80 V146"],
  ㅐ: ["M60 35 V185", "M60 103 H135", "M135 35 V185"],
  ㅔ: ["M42 103 H95", "M95 39 V177", "M154 35 V185"],
  ㄷ: ["M52 49 H166", "M52 49 V169 H166"],
  ㅅ: ["M118 43 Q112 130 40 177", "M103 108 L178 177"],
  ㅂ: ["M52 44 V172", "M166 44 V172", "M52 106 H166", "M52 172 H166"],
  ㄹ: ["M50 44 H166 V105", "M50 105 H166", "M50 105 V170 H170"],
  ㅋ: ["M47 52 H168 V174", "M47 107 H168"],
  ㅎ: ["M110 25 V43", "M40 62 H180", "M110 87 a49 49 0 1 0 0 98 a49 49 0 1 0 0 -98"],
  ㅍ: ["M41 56 H179", "M78 56 L82 159", "M142 56 L138 159", "M37 159 H183"],
}
// Some common vowels merge in everyday Seoul speech. Distinguish the spelling visually.
const shapeHints: Record<string, string> = {
  ㅐ: "Join ㅏ and ㅣ. The short stroke connects the two tall lines.",
  ㅔ: "Join ㅓ and ㅣ. Look for the short stroke on the far left.",
  ㅒ: "Join ㅑ and ㅣ. The two short strokes connect the tall lines.",
  ㅖ: "Join ㅕ and ㅣ. Look for two short strokes on the far left.",
  ㅘ: "Look for ㅗ followed by ㅏ.",
  ㅙ: "Look for ㅗ followed by ㅐ.",
  ㅚ: "Look for ㅗ followed by just one vertical stroke, ㅣ.",
}
type Point = [number, number]
export function Trace({ text }: { text: string }) {
  const [strokes, set] = useState<Point[][]>([])
  const pen = useRef<number | null>(null)
  const [moving, animate] = useState(0)
  const [show, toggle] = useState(true)
  const shape = guide[text]
  function point(e: PE<SVGSVGElement>): Point {
    const b = e.currentTarget.getBoundingClientRect()
    return [
      Math.round(((e.clientX - b.left) / b.width) * 220),
      Math.round(((e.clientY - b.top) / b.height) * 220),
    ]
  }
  return (
    <div className="tracing">
      <svg
        role="img"
        aria-label={"Writing pad for " + text}
        viewBox="0 0 220 220"
        className="pad"
        onPointerDown={(e) => {
          if (pen.current !== null || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          pen.current = e.pointerId
          const p = point(e)
          set((a) => [...a, [p, p]])
        }}
        onPointerMove={(e) => {
          if (pen.current !== e.pointerId) return
          const p = point(e)
          set((a) => (a.length ? [...a.slice(0, -1), [...a[a.length - 1], p]] : a))
        }}
        onPointerUp={(e) => {
          if (e.pointerId === pen.current) pen.current = null
        }}
        onPointerCancel={() => {
          pen.current = null
        }}
        onLostPointerCapture={() => {
          pen.current = null
        }}
      >
        <path d="M110 0 V220 M0 110 H220" stroke="#c9ddd1" strokeWidth="1" strokeDasharray="5 6" />
        {show &&
          (shape ? (
            <g fill="none" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round">
              {shape.map((s, i) => (
                <path key={i} d={s} stroke="#d6e9dd" />
              ))}
              {moving > 0 && (
                <g key={moving}>
                  {shape.map((s, i) => (
                    <path
                      d={s}
                      pathLength="1"
                      key={i}
                      stroke="#e6a642"
                      className="draw-demo"
                      style={{ animationDelay: i * 0.78 + "s" }}
                    />
                  ))}
                </g>
              )}
            </g>
          ) : (
            <text
              x="110"
              y="161"
              textAnchor="middle"
              lang="ko"
              fill="#d2e5d8"
              fontFamily="NotoKR, sans-serif"
              fontSize="164"
              fontWeight="500"
            >
              {text}
            </text>
          ))}
        <g
          fill="none"
          stroke="#168557"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="10"
        >
          {strokes.map((s, i) => (
            <polyline key={i} points={s.map((p) => p.join(",")).join(" ")} />
          ))}
        </g>
      </svg>
      <div className="pad-tools">
        {shape && (
          <button
            className="btn soft small"
            onClick={() => {
              set([])
              toggle(true)
              animate((x) => x + 1)
            }}
          >
            <Play size={17} />
            Show strokes
          </button>
        )}
        <button
          className="text-link"
          onClick={() => {
            toggle((x) => !x)
            animate(0)
          }}
        >
          <Eye size={18} />
          {show ? "Hide guide" : "Show guide"}
        </button>
        <div className="button-row">
          <button
            className="icon-btn"
            aria-label="Undo last stroke"
            disabled={!strokes.length}
            onClick={() => set((a) => a.slice(0, -1))}
          >
            <Undo2 size={19} />
          </button>
          <button
            className="icon-btn"
            aria-label="Clear pad"
            onClick={() => {
              set([])
              animate(0)
            }}
          >
            <RotateCcw size={19} />
          </button>
        </div>
      </div>
    </div>
  )
}
export default function Studio({
  index,
  next,
  solo,
}: {
  index: number
  next: () => void
  solo: boolean
}) {
  const [title, note, cards] = studios[index - 1]
  const { run, active, play, stop, update } = useHaru()
  const [pick, select] = useState(0)
  const [char, setChar] = useState(0)
  const [quiz, ask] = useState(false)
  const [answer, choose] = useState(-1)
  const [help, reveal] = useState(false)

  const [which] = useState(
    () =>
      shuffled(
        cards.map((_, i) => i),
        (run?.seed ?? 121) % 9517,
      )[0],
  )
  const now = cards[pick]
  const trace = now[0][char] ?? now[0][0]
  const sound = example(cards[which])
  const clue = shapeHints[cards[which][0]]
  const useBlocks = new Set(cards.map((c) => c[0])).size < cards.length
  const label = (c: Sound) => (useBlocks ? c[2] : c[0])
  const right = which === answer
  function finish() {
    update({ ["hang." + index]: true })
    next()
  }
  function startQuiz() {
    stop()
    ask(true)
    play(sound)
    window.scrollTo(0, 0)
  }
  if (quiz)
    return (
      <>
        <Intro
          title={clue ? "Which spelling fits?" : "Which sound did you hear?"}
          copy={
            clue
              ? "These sounds can be close. Match the shape to this clue."
              : "Play it again if you need to. Tap the matching letters."
          }
          art="listen"
        />
        <div className="work panel quiz">
          {clue && <Tip>{clue}</Tip>}
          <div className="big-center">
            <Speaker line={sound} label="Play sound" />
          </div>
          <div className="block-grid">
            {cards.map(([, id, , guide], i) => (
              <button
                key={id}
                className={"sound-choice " + (i === answer ? (right ? "yes" : "no") : "")}
                aria-pressed={answer === i}
                onClick={() => {
                  if (right) return
                  choose(i)
                  play(sound, i !== which)
                }}
              >
                <b lang="ko">{label(cards[i])}</b>
                {help && <span>{guide}</span>}
              </button>
            ))}
          </div>
          <div aria-live="polite">
            {right ? (
              <Score subtitle={cards[which][3]}>
                That’s <span lang="ko">{label(cards[which])}</span>!
              </Score>
            ) : answer >= 0 ? (
              <p className="try-again">Try again. Listen to the sound and compare the shapes.</p>
            ) : null}
          </div>
          <div className="spread">
            <button
              className="text-link"
              onClick={() => {
                ask(false)
                choose(-1)
                reveal(false)
                stop()
              }}
            >
              Review shapes
            </button>
            <button className="text-link" onClick={() => reveal(!help)}>
              {help ? "Hide hints" : "Show hints"}
            </button>
          </div>
          {help && (
            <Tip>
              Listen for <span lang="ko">{cards[which][2]}</span>. {cards[which][3]}
            </Tip>
          )}
        </div>
        {right && <Action button={solo ? "Finish practice" : "Try writing"} onClick={finish} />}
      </>
    )
  return (
    <>
      <Intro
        title={title}
        copy="Tap each sound, say it back and trace the shape with your finger."
      />
      <div className="work panel studio">
        <div className="block-grid">
          {cards.map((c, i) => (
            <button
              className={"sound-choice " + (i === pick ? "selected" : "")}
              key={c[1]}
              onClick={() => {
                select(i)
                setChar(0)
                if (active === c[1]) stop()
                else play(example(c))
              }}
              aria-pressed={i === pick}
            >
              <b lang="ko">{label(c)}</b>
              <span>
                <Volume2 size={17} />
                {c[3]}
              </span>
            </button>
          ))}
        </div>
        <p className="studio-note">{note}</p>
        <div className="make-block">
          {now[0].length > 1 ? (
            <div className="char-tabs">
              {Array.from(now[0]).map((s, i) => (
                <button lang="ko" aria-pressed={i === char} key={i} onClick={() => setChar(i)}>
                  {s}
                </button>
              ))}
            </div>
          ) : (
            <div className="block-sum" lang="ko">
              {blockParts(now[2]).join(" + ")} <span>=</span> <b>{now[2][0]}</b>
            </div>
          )}
          <Speaker line={example(now)} mini />
        </div>
        <Trace key={now[1] + char} text={trace} />
        <small className="micro-hint">
          Trace in the square. Compare your strokes with the guide.
        </small>
      </div>
      <Action button="Check the sound" onClick={startQuiz} />
    </>
  )
}
