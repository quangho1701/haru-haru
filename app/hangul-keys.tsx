"use client"
import { useEffect, useState, useRef } from "react"
import { Keyboard, Delete, RotateCcw, Lightbulb } from "lucide-react"
import { compose, keysFor, keyboardRows, shiftRow } from "@/course/hangul"
import { Sheet } from "./bits"
import { useHaru } from "./store"

type Props = {
  value: string
  onChange: (text: string) => void
  limit?: number
  model?: string
  disabled?: boolean
}
export function HangulKeys({ value, onChange, limit = 210, model = "", disabled = false }: Props) {
  const [open, show] = useState(false)
  const { stop } = useHaru()
  return (
    <>
      <button
        type="button"
        className="text-link keys-link"
        disabled={disabled}
        onClick={() => {
          stop()
          window.dispatchEvent(new Event("haru-pause"))
          show(true)
        }}
      >
        <Keyboard size={18} />
        Hangul keys
      </button>
      {open && (
        <Keypad
          close={() => show(false)}
          value={value}
          onChange={onChange}
          limit={limit}
          model={model}
        />
      )}
    </>
  )
}
function Keypad({
  value,
  onChange,
  limit,
  model,
  close,
}: Required<Omit<Props, "disabled">> & { close: () => void }) {
  const [keys, set] = useState(() => keysFor(value))
  const [shift, toggle] = useState(false)
  const [help, hint] = useState(false)
  const draft = compose(keys)
  const field = useRef<HTMLOutputElement>(null)
  useEffect(() => {
    if (field.current) field.current.scrollTop = field.current.scrollHeight
  }, [draft])
  const add = (letter: string) => {
    toggle(false)
    set((prev) => {
      const next = [...prev, letter]
      return compose(next).length <= limit ? next : prev
    })
  }
  return (
    <Sheet close={close} title="Hangul keyboard">
      <div className="type-panel">
        <div className="spread">
          <button
            type="button"
            className="text-link"
            onClick={() => hint((v) => !v)}
            aria-expanded={help}
          >
            <Lightbulb size={17} />
            {help ? "Hide guide" : model ? "Show letters" : "How to type"}
          </button>
          <button
            type="button"
            className="text-link"
            disabled={keys.length === 0}
            onClick={() => set([])}
          >
            <RotateCcw size={16} />
            Clear
          </button>
        </div>
        {help && (
          <div className="key-guide" tabIndex={0}>
            {model && (
              <div lang="ko">
                {Array.from(model).map((c, i) =>
                  c === " " ? (
                    <span key={i}> / </span>
                  ) : (
                    <span key={i}>
                      <b>{c}</b> {keysFor(c).join(" + ")}
                    </span>
                  ),
                )}
              </div>
            )}
            {model ? (
              <p>
                Type each set in order. Use Shift to find extra letters like <b lang="ko">ㅖ</b>.
              </p>
            ) : (
              <p>
                Start with a consonant. Tap <b lang="ko">ㅇ</b> and <b lang="ko">ㅏ</b> to make{" "}
                <b lang="ko">아</b>. Add <b lang="ko">ㄴ</b> for <b lang="ko">안</b>. For a combined
                vowel like <b lang="ko">ㅘ</b>, tap <b lang="ko">ㅗ</b> then <b lang="ko">ㅏ</b>.
                Shift gives you <span lang="ko">ㄲ</span> and other extra letters.
              </p>
            )}
          </div>
        )}
        <output tabIndex={0} className="typed" aria-live="polite" lang="ko" ref={field}>
          {draft}
          <i aria-hidden="true" />
        </output>
        <div className="keyboard" aria-label="Korean letters" role="group">
          {keyboardRows.map((row, i) => (
            <div key={i} className="key-row">
              {i === 2 && (
                <button
                  type="button"
                  className="fn shift"
                  aria-pressed={shift}
                  onClick={() => toggle(!shift)}
                >
                  Shift
                </button>
              )}
              {Array.from(shift && i === 0 ? shiftRow : row).map((c) => (
                <button type="button" key={c} lang="ko" onClick={() => add(c)}>
                  {c}
                </button>
              ))}
              {i === 2 && (
                <button
                  type="button"
                  aria-label="Delete last letter"
                  className="fn backspace"
                  disabled={!keys.length}
                  onClick={() => set((v) => v.slice(0, -1))}
                >
                  <Delete size={19} />
                </button>
              )}
            </div>
          ))}
          <div className="key-row">
            <button type="button" onClick={() => add(",")}>
              ,
            </button>
            <button type="button" className="space-key" onClick={() => add(" ")}>
              Space
            </button>
            {[".", "?", "!"].map((c) => (
              <button type="button" key={c} onClick={() => add(c)}>
                {c}
              </button>
            ))}
          </div>
        </div>
        <p className="micro-hint">
          {!draft
            ? "Try ㅇ + ㅏ to make 아. Use Shift for extra letters."
            : draft.length >= limit
              ? "Character limit reached."
              : "Check your text before using it."}
        </p>
        <div className="key-end">
          <button type="button" className="btn ghost" onClick={close}>
            Cancel
          </button>
          <button
            type="button"
            className="btn primary"
            onClick={() => {
              onChange(draft)
              close()
            }}
          >
            Use text
          </button>
        </div>
      </div>
    </Sheet>
  )
}
