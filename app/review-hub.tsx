"use client"
import { useState } from "react"
import {
  AudioLines,
  Bookmark,
  BookOpen,
  CalendarDays,
  Check,
  CircleHelp,
  Clock3,
  Flame,
  Layers,
  MessageCircle,
  Pause,
  Play,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Target,
} from "lucide-react"
import { useHaru } from "./store"
import { Friend, Mark, Reveal, Sheet, Speaker, Words } from "./bits"
import { days, lineDay, normalize } from "@/course/model"
import { cardLine } from "@/course/greeting-lines"
import { gradeNames, dueLabel, retentionOptions, roundSizes } from "@/course/review"
import { wordIds, words, newWordLimit, type Deck } from "@/course/deck"
import { SearchBox } from "./home"
import { CardCount, WordExample, WordLanguage } from "./review-bits"

const names = ["Vocabulary", "Phrases", "Saved", "Tricky cards", "Paused"] as const
type Category = (typeof names)[number]
function collections(deck: Deck): Record<Category, string[]> {
  return {
    Vocabulary: wordIds,
    Phrases: deck.phrases,
    Saved: [...deck.saved],
    "Tricky cards": [...deck.tough].filter((id) => !deck.paused.has(id)),
    Paused: [...deck.paused],
  }
}

function Settings({ close }: { close: () => void }) {
  const { deck, update } = useHaru()
  return (
    <Sheet title="Review settings" close={close}>
      <div className="setting-row">
        Vocabulary prompts
        <WordLanguage />
        <small>
          Choose the language for word meanings and examples. Phrase prompts stay in English.
        </small>
      </div>
      <div className="setting-row">
        Cards per round
        <div role="group" aria-label="Cards per round" className="seg">
          {roundSizes.map((size) => (
            <button
              key={size}
              aria-pressed={size === deck.roundSize}
              onClick={() => update({ roundSize: size })}
            >
              {size}
            </button>
          ))}
        </div>
        <small>Do one short round or keep going. Extra cards stay due.</small>
      </div>
      <div className="setting-row">
        Target recall
        <div role="group" aria-label="Target recall" className="seg">
          {retentionOptions.map((size) => (
            <button
              key={size}
              aria-pressed={size === deck.retention}
              onClick={() => update({ retention: size })}
            >
              {size}%
            </button>
          ))}
        </div>
        <small>
          {deck.retention === 90
            ? "Balanced."
            : deck.retention < 90
              ? "Longer gaps, fewer reviews."
              : "Shorter gaps, more reviews."}{" "}
          This is a target for future ratings. Existing dates stay put.
        </small>
      </div>
      <Reveal label="How spaced repetition works">
        <div className="about-copy">
          <p>
            Haru uses FSRS-7 to estimate how long you’ll remember each card. Your ratings and the
            time since your last attempt shape the next interval.
          </p>
          <p>
            Try recalling the Korean before you reveal it. Choose Again if you forgot, Hard if you
            remembered with effort, Got it if you remembered, or Easy if it came instantly.
          </p>
          <p>
            A missed card returns in 10 minutes or once later in the round. New cards get a first
            check within a week. Correct early practice keeps the original date.
          </p>
          <p>
            After a lesson, the writing word joins your schedule the next day. Haru introduces up to
            three older lesson words a day. You can always choose more in Vocabulary.
          </p>
        </div>
      </Reveal>
      <button className="btn primary" onClick={close}>
        Done
      </button>
    </Sheet>
  )
}

function Forecast() {
  const { deck } = useHaru()
  const [help, explain] = useState(false)
  const high = Math.max(1, ...deck.forecast.map((x) => x.count))
  const hasCards = !!Object.keys(deck.dates).length
  if (!hasCards && !deck.practiced)
    return (
      <aside className="panel review-how">
        <h2 className="small-heading">How it works</h2>
        <p>
          <span className="butter">
            <AudioLines />
          </span>
          Listen to the word in a sentence.
        </p>
        <p>
          <span className="lilac">
            <MessageCircle />
          </span>
          Say it from memory or type it.
        </p>
        <p>
          <span className="mint">
            <CalendarDays />
          </span>
          Rate your recall to set the next date.
        </p>
      </aside>
    )

  return (
    <aside className="panel forecast" aria-label="Review schedule">
      <div className="spread">
        <h2 className="small-heading">Next 7 days</h2>
        <button
          className="icon-btn"
          aria-label="About the review statistics"
          onClick={() => explain(true)}
        >
          <CircleHelp size={20} />
        </button>
      </div>
      <div className="forecast-bars">
        {deck.forecast.map(({ day, count }, i) => (
          <div key={day} className={i === 0 ? "now" : ""} title={day}>
            <strong>{count}</strong>
            <span className="bar">
              <i style={{ height: count ? Math.max(8, (count / high) * 100) + "%" : 0 }} />
            </span>
            <span>
              {i === 0
                ? "Today"
                : new Date(day + "T12:00:00").toLocaleDateString("en", { weekday: "short" })}
            </span>
          </div>
        ))}
      </div>
      <div className="review-metrics">
        <span>
          <b>{deck.practiced}</b> Rated today
        </span>
        <span>
          <b>{deck.attempts ? Math.round((deck.right / deck.attempts) * 100) + "%" : "—"}</b> 28-day
          recall
        </span>
      </div>
      {help && (
        <Sheet title="Your review numbers" close={() => explain(false)}>
          <div className="about-copy">
            <h3>Next 7 days</h3>
            <p>
              Cards already on your schedule, including lesson words. Today includes overdue cards
              and retries later today. Future ratings can change these counts.
            </p>
            <h3>Rated today</h3>
            <p>
              Distinct cards with a new rating on your schedule today. Early play that keeps an old
              date doesn’t count.
            </p>
            <h3>28-day recall</h3>
            <p>
              {deck.attempts
                ? "You remembered " + deck.right + " of " + deck.attempts + " on the first try."
                : "Your first result will appear after a scheduled review on a later day."}{" "}
              This uses self-ratings on due cards. It excludes first encounters, early practice and
              short retries.
            </p>
          </div>
          <button className="btn primary" onClick={() => explain(false)}>
            Done
          </button>
        </Sheet>
      )}
    </aside>
  )
}

function NextRound() {
  const { deck, go } = useHaru()
  const due = deck.due.length
  const first = !Object.keys(deck.cards).length && !due && !deck.next
  const wordCount = deck.due.filter((id) => words[id]).length
  const batch = deck.due.slice(0, deck.roundSize)
  const fresh = deck.fresh.slice(0, Math.max(0, newWordLimit - deck.introduced))
  return (
    <section className="next-round">
      <div className="review-illustration" aria-hidden="true">
        <Sparkles className="sparkle-a" />
        <Sparkles className="sparkle-b" />
        <Friend kind={due || first ? "cards" : "crown"} size={240} />
      </div>
      <div className="round-info">
        <span className="eyebrow">
          <RotateCcw size={16} /> Spaced repetition
        </span>
        <h2>
          {due ? (
            <>
              <CardCount count={due} /> due
            </>
          ) : first ? (
            "Your first words"
          ) : (
            "All caught up!"
          )}
        </h2>
        <p>
          {due ? (
            <>
              {wordCount > 0 && <CardCount count={wordCount} word="word" />}
              {wordCount > 0 && due > wordCount && " · "}
              {due > wordCount && <CardCount count={due - wordCount} word="phrase" />}
            </>
          ) : first ? (
            "Start with three words from the course. Haru will plan your next review."
          ) : deck.next ? (
            <>
              <Clock3 size={17} /> Next review · {dueLabel(deck.next, deck.now)}
            </>
          ) : (
            "No cards are due right now."
          )}
        </p>
      </div>
      <div className="round-action">
        {due ? (
          <button className="btn primary" onClick={() => go("due", lineDay(batch[0]), batch)}>
            <Play size={18} fill="currentColor" /> Review <CardCount count={batch.length} />
          </button>
        ) : fresh.length > 0 ? (
          <button className="btn primary" onClick={() => go("words", lineDay(fresh[0]), fresh)}>
            <Play size={18} fill="currentColor" /> Learn{" "}
            <CardCount count={fresh.length} word="word" />
          </button>
        ) : (
          <button className="btn primary" onClick={() => go("lesson")}>
            <BookOpen /> Open lesson
          </button>
        )}
      </div>
    </section>
  )
}
function LibraryCard({ id }: { id: string }) {
  const { deck, update, go, stop, log } = useHaru()
  const [open, toggle] = useState(false)
  const line = cardLine(id, log),
    card = deck.cards[id],
    word = words[id]
  const paused = deck.paused.has(id)
  const vi = deck.vietnamese && word
  const date = deck.dates[id]
  const label = paused ? "Paused" : date ? dueLabel(date, deck.now) : "New"
  return (
    <div className={"library-card" + (open ? " expanded" : "")}>
      <div className="library-head">
        <Speaker line={line} mini />
        <button aria-expanded={open} onClick={() => toggle(!open)}>
          <span>
            <b lang="ko">{line[1]}</b>
            <small lang={vi ? "vi" : "en"}>{vi ? word.vi : line[2]}</small>
          </span>
          <span className={"library-date" + (deck.due.includes(id) ? " due" : "")}>{label}</span>
        </button>
      </div>
      {open && (
        <div className="library-details">
          <div className="spread">
            <small>
              Day {lineDay(id)} · {days[lineDay(id) - 1].title}
            </small>
            <Mark line={line} id={id} />
          </div>
          {word ? (
            word.examples.map(({ line }, index) => (
              <WordExample key={line[0]} id={id} index={index} />
            ))
          ) : (
            <Words line={line} />
          )}
          {card && "v" in card && (
            <p className="library-history">
              Last rating · <b>{gradeNames[card.grade - 1]}</b> · {card.reps}{" "}
              {card.reps === 1 ? "attempt" : "attempts"}
            </p>
          )}
          <div className="library-controls">
            {!paused && (
              <button
                className="btn soft small"
                onClick={() => {
                  go(word && !card ? "words" : "review", lineDay(id), [id])
                }}
              >
                {card ? (deck.due.includes(id) ? "Review now" : "Practice early") : "Learn card"}
              </button>
            )}
            <button
              className="text-link"
              onClick={() => {
                stop()
                const key = (word?.ids ?? [id]).find((k) => log["paused." + k]?.value) ?? id
                update({ ["paused." + key]: !paused })
              }}
            >
              {paused ? <Play size={16} /> : <Pause size={16} />}
              {paused ? "Resume card" : "Pause card"}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function Library({ category, close }: { category: Category; close: () => void }) {
  const { deck, go, select, log } = useHaru()
  const [query, setQuery] = useState("")
  const [limit, show] = useState(16)
  const all = collections(deck)[category]
  const q = normalize(query)
  const entries = all.filter(
    (id) =>
      !q ||
      normalize(
        [...cardLine(id, log).slice(1), words[id]?.vi ?? "", days[lineDay(id) - 1].title].join(" "),
      ).includes(q) ||
      String(lineDay(id)) === q,
  )
  const inSet = new Set(entries.filter((id) => !deck.paused.has(id)))
  const due = deck.due.filter((id) => inSet.has(id)).slice(0, deck.roundSize)
  const ungraded = [...inSet].filter((id) => words[id] && !deck.cards[id]).slice(0, newWordLimit)
  const practice = [...inSet]
    .filter((id) => words[id] && deck.cards[id] && !deck.due.includes(id))
    .sort((a, b) => Number(deck.tough.has(b)) - Number(deck.tough.has(a)))
    .slice(0, deck.roundSize)
  const early = [...inSet]
    .filter((id) => deck.cards[id] || !words[id])
    .sort(
      (a, b) =>
        (deck.cards[a] && "v" in deck.cards[a] ? deck.cards[a].last : 0) -
        (deck.cards[b] && "v" in deck.cards[b] ? deck.cards[b].last : 0),
    )
    .slice(0, deck.roundSize)
  const round = due.length
    ? due
    : category === "Vocabulary" && ungraded.length
      ? ungraded
      : early.length
        ? early
        : ungraded
  const introducing = round === ungraded
  const empty = {
    Phrases: "Finish a lesson or save a line to build your phrase deck.",
    Vocabulary: "Try another word.",
    Saved:
      "Bookmark words and lines to collect them here. Their schedule starts when you rate them.",
    "Tricky cards":
      "Cards rated Again or Hard appear here. A missed scheduled review stays here until another review or the end of the 28-day window.",
    Paused:
      "Paused cards keep their history and stay out of scheduled rounds until you resume them.",
  }
  return (
    <Sheet title={category} close={close} wide>
      {all.length ? (
        <>
          {category === "Vocabulary" && <WordLanguage />}
          <SearchBox
            value={query}
            set={(value) => {
              setQuery(value)
              show(16)
            }}
            label="Search review cards"
            placeholder="Find a word, phrase or day"
          />
          {round.length > 0 && (
            <button
              className="btn primary"
              onClick={() =>
                go(due.length ? "due" : introducing ? "words" : "review", lineDay(round[0]), round)
              }
            >
              {due.length ? (
                <>Review {due.length} due</>
              ) : introducing ? (
                <>
                  Learn <CardCount count={round.length} word="word" />
                </>
              ) : (
                <>
                  Practice <CardCount count={round.length} />
                </>
              )}
            </button>
          )}
          {practice.length > 0 && (
            <button
              className="btn soft"
              onClick={() => go("context", lineDay(practice[0]), practice)}
            >
              <MessageCircle size={18} /> Fill the gaps ·{" "}
              <CardCount count={practice.length} word="word" />
            </button>
          )}
          <small>
            {entries.length ? (
              <>
                <CardCount count={entries.length} /> · Tap a card for details
              </>
            ) : (
              "No matching cards. Try a shorter search."
            )}
          </small>
          <div className="library-list">
            {entries.slice(0, limit).map((id) => (
              <LibraryCard key={id} id={id} />
            ))}
          </div>
          {entries.length > limit && (
            <button className="btn ghost" onClick={() => show(limit + 24)}>
              Show more cards
            </button>
          )}
        </>
      ) : (
        <>
          <div className="library-empty">
            <Friend kind="cards" size={112} />
            <p>{empty[category]}</p>
          </div>
          {category === "Saved" ? (
            <button className="btn soft" onClick={() => select("notebook")}>
              Open Notebook
            </button>
          ) : category === "Phrases" ? (
            <button className="btn soft" onClick={() => go("lesson")}>
              Open lesson
            </button>
          ) : (
            <button className="btn soft" onClick={close}>
              Back to Review
            </button>
          )}
        </>
      )}
    </Sheet>
  )
}

export function ReviewHub() {
  const { deck, stop } = useHaru()
  const [settings, show] = useState(false)
  const [category, browse] = useState<Category | null>(null)
  const groups = collections(deck)
  const descriptions = [
    wordIds.length + " words with audio",
    "Your lesson lines",
    "From Notebook",
    "Again or Hard",
  ]
  return (
    <main className="shell flow pagebody review-hub">
      <div className="section-head">
        <h1>Review</h1>
        <button className="btn ghost small review-settings" onClick={() => show(true)}>
          <SlidersHorizontal size={18} /> Review settings
        </button>
      </div>
      <div className="review-overview">
        <NextRound />
        <Forecast />
      </div>
      <div className="section-head decks-heading">
        <h2>Your decks</h2>
        {deck.paused.size > 0 && (
          <button className="text-link" onClick={() => browse("Paused")}>
            <Pause size={16} /> Paused ({deck.paused.size})
          </button>
        )}
      </div>
      <div className="review-collections">
        {names.slice(0, 4).map((name, i) => {
          const Icon = [Layers, MessageCircle, Bookmark, Flame][i]
          const group = new Set(groups[name])
          const ready = deck.due.filter((id) => group.has(id)).length
          return (
            <button className="panel collection" key={name} onClick={() => browse(name)}>
              <span className={"collection-icon " + ["mint", "lilac", "butter", "pink"][i]}>
                <Icon />
              </span>
              <span>
                <strong>{name}</strong>
                <small>
                  {ready ? (
                    ready + " due"
                  ) : i === 0 || !group.size ? (
                    descriptions[i]
                  ) : (
                    <CardCount count={group.size} />
                  )}
                </small>
              </span>
            </button>
          )
        })}
      </div>
      <div className="review-foot">
        <span>
          <Target size={17} /> {deck.retention}% target recall
        </span>
        <span>
          <Check size={17} /> {Object.keys(deck.dates).length} scheduled
        </span>
      </div>
      {settings && <Settings close={() => show(false)} />}
      {category && (
        <Library
          category={category}
          close={() => {
            stop()
            browse(null)
          }}
        />
      )}
    </main>
  )
}
