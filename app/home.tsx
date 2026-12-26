"use client"
import { HangulKeys } from "./hangul-keys"
import {
  BookOpen,
  House,
  Map as MapIcon,
  CalendarDays,
  Play,
  MessagesSquare,
  Check,
  ChevronDown,
  Sparkles,
  Star,
  Search,
  Globe2,
  GraduationCap,
} from "lucide-react"
import { useState } from "react"
import { useHaru } from "./store"
import { Logo, Flame, Friend, Time, Words, Speaker, Mark, LineRow, AIStamp } from "./bits"
import {
  days,
  studios,
  path,
  monthOf,
  unitOf,
  mainIds,
  byId,
  isCheckpoint,
  type Day,
} from "@/course/model"
import { streak, offset, getResume } from "@/course/state"

const nav = [
  ["today", "Today", House],
  ["course", "Course", MapIcon],
  ["practice", "Practice", MessagesSquare],
  ["notebook", "Notebook", BookOpen],
] as const
const looks = ["haru", "cards", "listen", "speak", "write", "crown"]
export function Nav() {
  const { tab, select, open, log, today } = useHaru()
  const count = streak(log, today)
  return (
    <header className="site-head">
      <div className="shell header-inner">
        <Logo />
        <nav className="main-nav" aria-label="Main">
          {nav.map(([t, label, Icon]) => (
            <button
              key={t}
              className={"nav-link " + (t === tab ? "selected" : "")}
              onClick={() => select(t)}
              aria-current={t === tab ? "page" : undefined}
            >
              <Icon size={21} strokeWidth={2.3} />
              <span>{label}</span>
            </button>
          ))}
        </nav>
        <div className="head-tools">
          <button
            className="streak-btn"
            onClick={() => open("progress")}
            title="Practice streak and progress"
          >
            <Flame size={24} />
            <strong>{count}</strong> <span>{count === 1 ? "day" : "days"}</span>
            <span className="sr-only"> in a row. View progress</span>
          </button>
          <i />
          <button
            className="profile"
            aria-label="Profile and settings"
            onClick={() => open("settings")}
          >
            <span>
              <Friend size={43} kind={looks[Number(log.avatar?.value) || 0] || "haru"} />
            </span>
            <ChevronDown size={17} />
          </button>
        </div>
      </div>
    </header>
  )
}
export function Week() {
  const { log, today, open } = useHaru()
  const date = new Date(today + "T12:00:00")
  const start = offset(today, -((date.getDay() + 6) % 7))
  const keys = Array.from({ length: 7 }, (_, i) => offset(start, i))
  const total = keys.filter((k) => log["active." + k]?.value).length
  return (
    <button className="week panel" onClick={() => open("progress")} title="See weekly progress">
      <span className="week-head">
        <strong>This week</strong>
        <span>{total} / 7 days</span>
      </span>
      <span className="week-days">
        {keys.map((k, i) => {
          const w = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]
          return (
            <span
              key={k}
              title={k}
              className={
                "week-day " +
                (k === today ? "is-today " : "") +
                (log["active." + k]?.value ? "practiced" : "")
              }
            >
              <span>{w}</span>
              <i>
                {log["active." + k]?.value ? (
                  <Check size={17} strokeWidth={3} />
                ) : k === today ? (
                  <Star fill="currentColor" size={16} />
                ) : null}
              </i>
            </span>
          )
        })}
      </span>
    </button>
  )
}
function Hero({ d }: { d: Day }) {
  const { go, log, today, finished } = useHaru()
  const resume = getResume(log)
  const done = finished.length === 180
  const did = finished.some((x) => log["done." + x]?.value === today)
  const button = resume
    ? "Resume lesson"
    : done
      ? "Practice again"
      : did
        ? "Next lesson"
        : "Start lesson"
  return (
    <section
      className={"hero " + (d.title.length > 18 ? "long-title" : "")}
      aria-labelledby="hero-title"
    >
      <picture>
        <source media="(max-width: 619px)" srcSet="/art/seoul-phone.webp" />
        <img
          src="/art/seoul.webp"
          alt="Haru waves hello in Seoul beneath the cherry blossoms."
          fetchPriority="high"
        />
      </picture>
      <div className="hero-layer">
        <div className="lesson-kicker">
          <span className="label-day">
            <CalendarDays size={16} strokeWidth={2.5} />
            Day {d.n}
          </span>
          <span className="dot" />
          <span>
            {resume
              ? "In progress"
              : isCheckpoint(d.n)
                ? "Checkpoint"
                : done
                  ? "Course complete"
                  : did
                    ? "Up next"
                    : "Today’s lesson"}
          </span>
        </div>
        <h1 id="hero-title">{d.title}</h1>
        <p>{d.n === 1 ? "Say hello, introduce yourself and ask someone’s name." : d.scene}</p>
        <div className="meta">
          <Time>10 min</Time>
          <span className="dot" />
          <span>
            <MessagesSquare size={18} />3 phrases
          </span>
        </div>
        <button className="btn primary start-btn" onClick={() => go("lesson", d.n)}>
          <Play size={19} strokeWidth={1.7} fill="currentColor" />
          {button}
        </button>
      </div>
    </section>
  )
}
const quick = [
  { mode: "chat", name: "Conversation", art: "speak", label: "Talk with Haru", tint: "pink" },
  { mode: "listen", name: "Listening", art: "listen", label: "Catch each phrase", tint: "lilac" },
  { mode: "hangul", name: "Hangul", art: "write", label: "Read & write", tint: "butter" },
] as const
function Quick() {
  const { go, select, day, log } = useHaru()
  const first = studios.findIndex((_, i) => !log["hang." + (i + 1)]?.value)
  return (
    <section className="quick">
      <div className="section-head">
        <h2>Quick practice</h2>
        <button className="text-link" onClick={() => select("practice")}>
          View all
        </button>
      </div>
      <div className="quick-grid">
        {quick.map((x) => (
          <button
            className={"quick-card " + x.tint}
            key={x.mode}
            onClick={() =>
              go(
                x.mode,
                x.mode === "hangul" ? (first === -1 ? ((day - 1) % 30) + 1 : first + 1) : day,
              )
            }
          >
            <Friend kind={x.art} size={112} />
            <span className="quick-name">{x.name}</span>
            <span className="quick-sub">{x.label}</span>
          </button>
        ))}
      </div>
    </section>
  )
}
function Phrase({ d }: { d: Day }) {
  const line = d.n === 1 ? byId["1-8"] : d.lines[1]
  const { active } = useHaru()
  return (
    <section className={"panel daily-phrase" + (active === line[0] ? " on" : "")}>
      <div className="phrase-head">
        <h3>
          <Sparkles size={19} fill="#ffcf57" stroke="#cd8624" /> Phrase of the day
        </h3>
        <Mark line={line} />
      </div>
      <div className="phrase-body">
        <Words large line={line} />
        <Speaker line={line} />
      </div>
    </section>
  )
}
function ReviewNudge({ d }: { d: Day }) {
  const { due, finished, go, select, log } = useHaru()
  const marked = Object.keys(log).filter((k) => k.startsWith("saved.") && log[k]?.value).length
  return (
    <section className="nudge panel">
      <div className="nudge-art">
        <Friend size={88} kind="cards" />
      </div>
      <div>
        <h3>
          {due.length
            ? "Time for a quick review"
            : finished.length
              ? "Your phrase collection"
              : "Your six-month course"}
        </h3>
        <p>
          {due.length
            ? due.length +
              " " +
              (due.length === 1 ? "phrase is" : "phrases are") +
              " ready to recall."
            : finished.length
              ? marked + " saved · " + finished.length + " of 180 lessons complete"
              : "180 short lessons, from hello to sharing opinions."}
        </p>
      </div>
      <button
        className="btn soft small"
        onClick={() =>
          due.length
            ? go("review", d.n, due.slice(0, 12))
            : select(finished.length ? "notebook" : "course")
        }
      >
        {due.length ? "Review now" : finished.length ? "Open notebook" : "View course"}
      </button>
    </section>
  )
}
export function Today() {
  const { day, stored } = useHaru()
  const d = days[day - 1]
  return (
    <main className="shell today flow">
      {!stored && (
        <p className="warning" role="status">
          Device storage is unavailable. Check sync in Settings before closing Haru.
        </p>
      )}
      <Hero d={d} />
      <div className="home-grid">
        <Quick />
        <Week />
        <ReviewNudge d={d} />
        <Phrase d={d} />
      </div>
    </main>
  )
}

function PageIntro({ name, desc, kicker }: { name: string; desc: string; kicker?: string }) {
  return (
    <section className="page-intro">
      {kicker && <div className="eyebrow">{kicker}</div>}
      <h1>{name}</h1>
      <p>{desc}</p>
    </section>
  )
}
export function Course() {
  const { log, day, finished, go, open } = useHaru()
  const [month, setMonth] = useState(monthOf(day))
  const [query, setQuery] = useState("")
  const active = path[month]
  const matches = days.filter((d) =>
    query
      ? [d.title, d.scene, unitOf(d.n), ...d.lines.map((l) => l[1] + " " + l[2])]
          .join(" ")
          .toLowerCase()
          .includes(query.toLowerCase().trim()) || String(d.n) === query.trim()
      : monthOf(d.n) === month,
  )
  const units = Array.from(new Set(matches.map((d) => Math.floor((d.n - 1) / 6))))
  const done = finished.filter((n) => monthOf(n) === month).length
  return (
    <main className="shell flow pagebody">
      <div className="intro-row">
        <PageIntro
          name="Your course"
          desc="Six months of conversations. Start anywhere or pick up where you left off."
        />
        <button className="stat-btn" onClick={() => open("progress")}>
          <GraduationCap />
          {finished.length} / 180 lessons
        </button>
      </div>
      <SearchBox
        label="Find a lesson"
        placeholder="Find a topic, phrase or day"
        value={query}
        set={setQuery}
      />
      {!query && (
        <div className="months">
          {path.map(([name], i) => (
            <button
              key={i}
              aria-pressed={month === i}
              onClick={() => {
                setMonth(i)
              }}
              className={month === i ? "current" : ""}
            >
              <span>Month {i + 1}</span>
              <strong>{name}</strong>
            </button>
          ))}
        </div>
      )}
      {!query ? (
        <section className="month-summary">
          <Friend size={90} kind={["haru", "cards", "listen", "write", "speak", "crown"][month]} />
          <div>
            <h2>{active[0]}</h2>
            <p>{active[1]}</p>
          </div>
          <span className="month-total">{done} / 30</span>
        </section>
      ) : (
        <h2 className="search-count">
          {matches.length} {matches.length === 1 ? "lesson" : "lessons"} found
        </h2>
      )}
      <div className="units">
        {units.map((i) => {
          const base = i * 6 + 1
          return (
            <section className="unit panel" key={i}>
              <div className="unit-label">
                <h3>{unitOf(base)}</h3>
                <span>
                  Days {base}–{base + 5}
                </span>
              </div>
              {matches
                .filter((d) => Math.floor((d.n - 1) / 6) === i)
                .map((d) => {
                  const isDone = !!log["done." + d.n]?.value
                  return (
                    <button
                      key={d.n}
                      className={
                        "lesson-row" +
                        (isDone ? " completed" : "") +
                        (day === d.n && !isDone ? " current" : "")
                      }
                      onClick={() => go("lesson", d.n)}
                    >
                      <span className="round-day" title={"Day " + d.n}>
                        {isDone ? <Check strokeWidth={3} /> : d.n}
                      </span>
                      <span>
                        {d.title}
                        {isCheckpoint(d.n) && <small>Checkpoint</small>}
                      </span>
                      {d.n === day && !isDone ? (
                        <span className="here">You’re here</span>
                      ) : (
                        <Play className="row-play" size={17} />
                      )}
                    </button>
                  )
                })}
            </section>
          )
        })}
      </div>
      {!matches.length && (
        <Empty
          kind="write"
          title="No lessons found"
          text="Try a shorter word, a day number or a Korean expression."
        />
      )}
    </main>
  )
}
export function SearchBox({
  value,
  set,
  label,
  placeholder,
}: {
  value: string
  set: (s: string) => void
  label: string
  placeholder: string
}) {
  return (
    <label className="search">
      <Search size={20} />
      <input
        type="search"
        aria-label={label}
        value={value}
        onChange={(e) => set(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  )
}
export function Empty({
  kind,
  title,
  text,
  children,
}: {
  kind: string
  title: string
  text: string
  children?: React.ReactNode
}) {
  return (
    <div className="empty panel">
      <Friend size={94} kind={kind} />
      <h2 className="small-heading">{title}</h2>
      <p>{text}</p>
      {children}
    </div>
  )
}
const practices = [
  [
    "chat",
    "Conversation",
    "Reply in your own words and ask a question back.",
    "speak",
    "pink",
    "3 min",
  ],
  [
    "listen",
    "Listening",
    "Follow a short scene with two voices, then check what you heard.",
    "listen",
    "lilac",
    "2 min",
  ],
  [
    "hangul",
    "Hangul",
    "Hear the sounds, build blocks and trace the shapes.",
    "write",
    "butter",
    "3 min",
  ],
  [
    "review",
    "Flashcards",
    "Recall a phrase before you reveal it. Your answers set the next review.",
    "cards",
    "mint",
    "2 min",
  ],
  [
    "shadow",
    "Speak aloud",
    "Listen, record your voice and compare your rhythm.",
    "speak",
    "sky",
    "2 min",
  ],
  [
    "write",
    "Writing",
    "Type a phrase or build it with tiles. Get feedback as you go.",
    "write",
    "pink",
    "2 min",
  ],
] as const
export function Practice() {
  const { day, go, log, due } = useHaru()
  const [n, pick] = useState(day)
  const d = days[n - 1]
  const [studio, selectStudio] = useState(false)

  return (
    <main className="shell flow pagebody">
      <PageIntro
        name="Practice"
        desc="Choose a scene and focus on one skill. Two minutes is enough for a round."
      />
      <div className="choose-scene">
        <label htmlFor="scene">Conversation topic</label>
        <div className="picker">
          <select id="scene" value={n} onChange={(e) => pick(Number(e.target.value))}>
            {days.map((x) => (
              <option key={x.n} value={x.n}>
                Day {x.n} · {x.title}
              </option>
            ))}
          </select>
          <ChevronDown size={18} />
        </div>
      </div>
      <div className="practice-grid">
        {practices.map(([m, t, s, art, tint, time]) => (
          <button
            key={m}
            className={"practice-tile " + tint}
            onClick={() => {
              if (m === "hangul") {
                selectStudio(!studio)
                if (!studio)
                  requestAnimationFrame(() =>
                    document.querySelector("#sounds")?.scrollIntoView({ block: "start" }),
                  )
                return
              }
              go(m, n, m === "review" ? (due.length ? due.slice(0, 12) : mainIds(d)) : undefined)
            }}
          >
            <span className="practice-top">
              <Friend size={92} kind={art} />
              {m === "chat" ? <AIStamp /> : <Time>{time}</Time>}
            </span>
            <strong>{t}</strong>
            <span className="practice-desc">
              {m === "review" && due.length ? due.length + " phrases due. " + s : s}
            </span>
          </button>
        ))}
      </div>
      {studio && (
        <section className="sounds-section" id="sounds">
          <div className="section-head">
            <h2>Hangul studio</h2>
            <button className="text-link" onClick={() => selectStudio(false)}>
              Close
            </button>
          </div>
          <p>Start with the vowels. Come back to any sound whenever you like.</p>
          <div className="studio-grid">
            {studios.map(([name, , cards], i) => (
              <button key={name} className="panel" onClick={() => go("hangul", i + 1)}>
                <span lang="ko">{cards.map((c) => (i === 9 ? c[2] : c[0])).join(" · ")}</span>
                <strong>{name}</strong>
                {log["hang." + (i + 1)]?.value && <Check size={18} />}
              </button>
            ))}
          </div>
        </section>
      )}
      <section className="real-world panel">
        <Globe2 />
        <div>
          <h2 className="small-heading">Try it with someone</h2>
          <p>{d.mission}</p>
        </div>
        <button className="btn soft small" onClick={() => go("mission", n)}>
          Try challenge
        </button>
      </section>
    </main>
  )
}
export function Notebook() {
  const { log, day, go, finished, update } = useHaru()
  const [tab, pick] = useState<"saved" | "learned" | "journal">("saved")
  const [q, search] = useState("")
  const marked = Object.keys(log)
    .filter((k) => k.startsWith("saved.") && log[k]?.value && byId[k.slice(6)])
    .sort((a, b) => log[b].at - log[a].at)
    .map((k) => k.slice(6))
  const learned = finished
    .slice()
    .reverse()
    .flatMap((n) => mainIds(days[n - 1]))
  const set = tab === "saved" ? marked : learned
  const entries = set.filter((k) =>
    byId[k]?.join(" ").toLowerCase().includes(q.toLowerCase().trim()),
  )
  const journals = Object.keys(log)
    .filter((k) => k.startsWith("journal.") && log[k]?.value)
    .sort((a, b) => log[b].at - log[a].at)
  const [draft, edit] = useState(day)
  return (
    <main className="shell flow pagebody notebook">
      <PageIntro
        name="Notebook"
        desc="Save useful phrases, practice from memory and write about your day."
      />
      <div className="tab-row">
        {(["saved", "learned", "journal"] as const).map((t, i) => (
          <button
            key={t}
            className={t === tab ? "active" : ""}
            aria-pressed={t === tab}
            onClick={() => {
              pick(t)
              search("")
            }}
          >
            {["Saved", "Lessons", "Journal"][i]}{" "}
            <span>{[marked.length, learned.length, journals.length][i]}</span>
          </button>
        ))}
      </div>
      {tab !== "journal" ? (
        <>
          {set.length > 0 && (
            <div className="note-tools">
              <SearchBox
                label="Find phrases"
                value={q}
                set={search}
                placeholder="Search Korean or English"
              />
              <button
                className="btn primary small"
                disabled={!entries.length}
                onClick={() => go("review", day, entries)}
              >
                Review {entries.length}
              </button>
            </div>
          )}
          {!entries.length ? (
            <Empty
              kind="cards"
              title={
                q
                  ? "No matching phrases"
                  : tab === "learned"
                    ? "Your lesson phrases will appear here"
                    : "Save your first phrase"
              }
              text={
                q
                  ? "Try one Korean word or a shorter phrase."
                  : tab === "saved"
                    ? "Tap the bookmark next to a line you want to remember."
                    : "Complete a lesson to collect its three key phrases."
              }
            >
              {!q &&
                (tab === "saved" ? (
                  <div className="sample">
                    <LineRow line={days[day - 1].lines[1]} />
                  </div>
                ) : (
                  <button className="btn primary" onClick={() => go("lesson", day)}>
                    Start lesson
                  </button>
                ))}
            </Empty>
          ) : (
            <div className="saved-list">
              {entries.map((id) => (
                <div className="panel" key={id}>
                  <LineRow tag={"Day " + id.split("-")[0]} line={byId[id]} />
                </div>
              ))}
            </div>
          )}
        </>
      ) : (
        <section className="journal">
          <div className="panel editor">
            <div className="picker">
              <select
                value={draft}
                aria-label="Entry for lesson"
                onChange={(e) => edit(+e.target.value)}
              >
                {days.map((d) => (
                  <option key={d.n} value={d.n}>
                    Day {d.n} · {d.title}
                  </option>
                ))}
              </select>
              <ChevronDown />
            </div>
            <p>{days[draft - 1].mission}</p>
            <textarea
              value={String(log["journal." + draft]?.value || "")}
              maxLength={1000}
              lang="ko"
              autoComplete="off"
              onChange={(e) => update({ ["journal." + draft]: e.target.value })}
              aria-label="Korean journal"
              placeholder="오늘은…"
            />
            <HangulKeys
              limit={1000}
              value={String(log["journal." + draft]?.value || "")}
              onChange={(s) => update({ ["journal." + draft]: s })}
            />
            <small>
              {log["journal." + draft]?.value ? "Draft saved · " : ""}One entry per lesson. Use your
              Korean keyboard or paste a phrase.
            </small>
          </div>
          {journals
            .filter((k) => +k.slice(8) !== draft)
            .map((k) => (
              <button
                className="panel journal-note"
                key={k}
                onClick={() => {
                  edit(+k.slice(8))
                  window.scrollTo(0, 0)
                }}
              >
                <span>
                  Day {k.slice(8)} · {days[+k.slice(8) - 1]?.title}
                </span>
                <p lang="ko">{log[k]?.value}</p>
              </button>
            ))}
        </section>
      )}
    </main>
  )
}
