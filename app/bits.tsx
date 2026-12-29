"use client"
import { useEffect, useRef, useState, type ReactNode } from "react"
import {
  Bookmark,
  Check,
  Clock3,
  Pause,
  Volume2,
  Turtle,
  X,
  ChevronDown,
  Sparkles,
  Lightbulb,
  Play,
} from "lucide-react"
import { useHaru } from "./store"
import { type Line } from "@/course/model"
import { cardId, words } from "@/course/deck"
import { explainGreeting, vietnamese } from "@/course/greetings"
import { Aligned } from "./greeting-breakdown"
export function Friend({
  kind = "haru",
  size = 50,
  alt = "",
  className = "",
}: {
  kind?: string
  size?: number
  alt?: string
  className?: string
}) {
  // These small, pre-optimized WebP stickers are served directly from the Site assets.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={"/art/" + kind + ".webp"}
      draggable={false}
      alt={alt}
      width={size}
      height={size}
      className={"friend " + className}
    />
  )
}
export function Logo() {
  const { select } = useHaru()
  return (
    <button className="logo" aria-label="Haru home" onClick={() => select("today")}>
      <Friend size={57} />
      <span>haru</span>
    </button>
  )
}
export function Flame({ size = 25 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 28 31" aria-hidden="true">
      <path
        fill="#FF8838"
        d="M14.6 1.1c-.7-.6-1.9-.1-1.9.8C12.6 8 5 10.3 5.3 16c-1.2-.4-2.1-1.9-2.3-2.7-.2-.7-1.2-.7-1.4 0-3.4 10 4.6 16.8 12 16.8 8.1 0 13.5-5.6 13.5-12.6 0-5.4-2.9-8.9-4.2-10.1-.5-.5-1.3-.2-1.4.6-.1 1.1-.6 2.4-1.7 3.3.7-4.2-2.7-8.6-5.2-10.2Z"
      />
      <path
        fill="#FFD052"
        d="M14.3 13.9c0-.5-.7-.8-1.1-.4-1.6 1.8-6.1 6.2-6.1 9.4a6.8 6.8 0 1 0 13.5 0c0-1.7-.7-3.7-1.9-4.8-.3-.3-.7-.2-.9.2-.4.8-.9 1.4-1.7 1.6.4-2.9-1.4-4.6-1.8-6Z"
      />
    </svg>
  )
}
export function Time({ children }: { children: ReactNode }) {
  return (
    <span className="time">
      <Clock3 size={17} />
      {children}
    </span>
  )
}
export function Speaker({
  line,
  slow = false,
  label,
  mini = false,
}: {
  line: Line
  slow?: boolean
  label?: string
  mini?: boolean
}) {
  const { play, stop, active, slowActive } = useHaru()
  const on = active === line[0] && slowActive === slow
  return (
    <button
      className={
        "sound " +
        (slow ? "turtle " : "") +
        (on ? "playing " : "") +
        (label ? "sound-text " : "") +
        (mini ? "mini" : "")
      }
      aria-label={
        label || (on ? "Stop audio for " : slow ? "Slow audio for " : "Play audio for ") + line[1]
      }
      title={on ? "Stop" : slow ? "Play slowly" : "Listen"}
      onClick={(e) => {
        e.stopPropagation()
        if (on) stop()
        else play(line, slow)
      }}
    >
      {on ? (
        <Pause size={mini ? 18 : 22} fill="currentColor" />
      ) : slow ? (
        <Turtle size={mini ? 20 : 23} />
      ) : (
        <Volume2 size={mini ? 19 : 22} />
      )}{" "}
      {label}
    </button>
  )
}
export function SoundPair({ line }: { line: Line }) {
  return (
    <div className="sound-pair">
      <Speaker line={line} />
      <Speaker slow line={line} />
    </div>
  )
}
export function Mark({ line, id = line[0] }: { line: Line; id?: string }) {
  const { log, update, notice } = useHaru()
  const ids = (words[cardId(id)]?.ids ?? [id]).map((id) => "saved." + id)
  const existing = ids.filter((id) => log[id]?.value)
  const saved = existing.length > 0
  return (
    <button
      aria-pressed={saved}
      className={"mark icon-btn " + (saved ? "marked" : "")}
      onClick={(e) => {
        e.stopPropagation()
        update(
          saved ? Object.fromEntries(existing.map((id) => [id, false])) : { ["saved." + id]: true },
        )
        notice(saved ? "Removed from Notebook" : "Saved to Notebook")
      }}
      aria-label={(saved ? "Unsave " : "Save ") + line[1]}
      title={saved ? "Unsave" : "Save to Notebook"}
    >
      <Bookmark size={21} fill={saved ? "currentColor" : "none"} />
    </button>
  )
}
export function Words({
  line,
  showEnglish = true,
  roman,
  large = false,
}: {
  line: Line
  showEnglish?: boolean
  roman?: boolean
  large?: boolean
}) {
  const { reading } = useHaru()
  return (
    <span className={"words" + (large ? " large" : "")}>
      <b lang="ko">{line[1]}</b>
      {(roman ?? reading(line)) && line[3] && <span className="roman">{line[3]}</span>}
      {showEnglish && line[2] && <span className="meaning">{line[2]}</span>}
    </span>
  )
}
export function LineRow({
  line,
  tag,
  save = true,
  id,
}: {
  line: Line
  tag?: string
  save?: boolean
  id?: string
}) {
  const { active, log } = useHaru()
  const phrase = id ? explainGreeting(line, log, id) : undefined
  return (
    <div className={"line-row " + (active === line[0] ? "current" : "")}>
      <Speaker line={line} />
      <div className="line-body">
        {tag && <div className="eyebrow">{tag}</div>}
        {phrase ? <Aligned phrase={phrase} vi={vietnamese(log)} /> : <Words line={line} />}
      </div>
      {save && <Mark line={line} id={id} />}
    </div>
  )
}
export function Tip({ children }: { children: ReactNode }) {
  return (
    <div className="tip">
      <Lightbulb size={21} />
      <span>{children}</span>
    </div>
  )
}
export function PlayAll({
  lines,
  label = "Play scene",
  slow = false,
  after,
}: {
  lines: Line[]
  label?: string
  slow?: boolean
  after?: () => void
}) {
  const { active, play, stop, slowActive, sequence } = useHaru()
  const on = !!active && slow === slowActive && sequence && lines.some((l) => l[0] === active)

  return (
    <button
      className={slow ? "slow-all icon-btn" : "btn soft"}
      title={slow ? "Play all three slowly" : undefined}
      aria-label={slow ? (on ? "Stop slow audio" : "Play all three slowly") : undefined}
      onClick={() => {
        if (on) stop()
        else {
          play(lines, slow, after)
        }
      }}
    >
      {on ? <Pause fill="currentColor" /> : slow ? <Turtle /> : <Play fill="currentColor" />}
      {!slow && (on ? "Stop" : label)}
    </button>
  )
}
export function Reveal({
  label,
  children,
  firstOpen = false,
}: {
  label: string
  children: ReactNode
  firstOpen?: boolean
}) {
  const [show, setShow] = useState(firstOpen)
  return (
    <div className={"reveal" + (show ? " opened" : "")}>
      <button className="reveal-head" aria-expanded={show} onClick={() => setShow((v) => !v)}>
        {label}
        <ChevronDown size={18} />
      </button>
      {show && <div className="reveal-body">{children}</div>}
    </div>
  )
}
export function Sheet({
  children,
  title,
  close,
  wide = false,
}: {
  children: ReactNode
  title: string
  close: () => void
  wide?: boolean
}) {
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const d = dialog.current!
    d.showModal()
    const prev = document.body.style.overflow
    document.body.style.overflow = "hidden"
    return () => {
      d.close()
      document.body.style.overflow = prev
    }
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-label={title}
      className={"sheet" + (wide ? " wide" : "")}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <div className="sheet-inside">
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="icon-btn" aria-label="Close" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
export function Score({ children, subtitle = "" }: { children: ReactNode; subtitle?: string }) {
  return (
    <div className="score">
      <span>
        <Check size={20} />
      </span>
      <div>
        <b>{children}</b>
        {subtitle && <p>{subtitle}</p>}
      </div>
    </div>
  )
}
export function AIStamp() {
  return (
    <span className="ai-stamp">
      <Sparkles size={15} />
      Guided AI
    </span>
  )
}
