"use client"

import { useState } from "react"
import { Check, PencilLine } from "lucide-react"
import {
  choices,
  findChoice,
  selected,
  slotKey,
  wordLine,
  type Slot,
} from "@/course/greeting-lines"
import { vietnamese } from "@/course/greetings"
import { Sheet, Speaker } from "./bits"
import { HangulKeys } from "./hangul-keys"
import { useHaru } from "./store"

function EditWord({ slot, close }: { slot: Slot; close: () => void }) {
  const { log, update, stop } = useHaru()
  const vi = vietnamese(log)
  const current = selected(slot, log)
  const [draft, setDraft] = useState("")
  const value = findChoice(slot, draft)
  const labels = vi
    ? { name: "Tên bạn", country: "Đất nước", city: "Thành phố", role: "Nghề nghiệp" }
    : { name: "Your name", country: "Country", city: "City", role: "Job or role" }
  function save(ko: string) {
    stop()
    update({ [slotKey(slot)]: ko })
    close()
  }
  return (
    <Sheet title={labels[slot]} close={close}>
      <p>
        {slot === "name"
          ? vi
            ? "꽝 là cách phiên âm tên Quang theo quy tắc tiếng Hàn. Nếu bạn thường viết 광, có thể chọn cách đó. Cả hai đều có âm cuối ng."
            : "꽝 is the standard spelling for Vietnamese Quang. You can choose 광 if you use that spelling. Both end in ng."
          : vi
            ? "Chọn một ví dụ hoặc nhập từ của bạn. Dùng thông tin giả để luyện tập cũng được."
            : "Use a sample or add your own word. You can practice with a fictional detail."}
      </p>
      <div className="g-preset-list">
        {choices[slot].map((option) => (
          <div key={option.ko}>
            <Speaker line={wordLine(slot, option)} mini />
            <button
              type="button"
              onClick={() => save(option.ko)}
              aria-pressed={current.ko === option.ko}
            >
              <span lang="ko">{option.ko}</span>
              <small>{vi ? option.vi : option.en}</small>
              {current.ko === option.ko && <Check size={15} />}
            </button>
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (value) save(value.ko)
        }}
        className="g-entry"
      >
        <label htmlFor="g-noun">
          {vi ? "Nhập từ khác bằng chữ Hàn" : "Use your own word in Hangul"}
        </label>
        <input
          id="g-noun"
          autoCapitalize="off"
          autoComplete="off"
          spellCheck="false"
          className="entry"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={slot === "name" ? "Quang / 꽝" : "한글"}
          maxLength={32}
        />
        <div className="spread">
          <HangulKeys limit={16} value={draft} onChange={setDraft} />
          <button type="submit" className="btn primary small" disabled={!value}>
            {vi ? "Dùng" : "Use"} {value?.ko}
          </button>
        </div>
        <small role="status">
          {draft && !value
            ? vi
              ? "Dùng 1–16 âm tiết Hangul hoặc chọn một từ ở trên."
              : "Use 1–16 Hangul syllables or one of the examples above."
            : vi
              ? "Từ tự nhập dùng giọng tiếng Hàn của thiết bị nếu có. Haru lưu lựa chọn này trong tiến trình học."
              : "Custom words use your device’s Korean voice when available. Haru saves this choice with your progress."}
        </small>
      </form>
    </Sheet>
  )
}

export function GreetingPicker({ slot, quiet = false }: { slot: Slot | "visit"; quiet?: boolean }) {
  const { log, update, stop } = useHaru()
  const [open, show] = useState(false)
  const vi = vietnamese(log)
  const labels = vi
    ? { name: "Tên", country: "Đất nước", city: "Thành phố", role: "Nghề" }
    : { name: "Name", country: "Country", city: "City", role: "Role" }
  if (slot === "visit") {
    const second = log["greeting.visit"]?.value === "second"
    return (
      <div
        className="seg g-visits"
        aria-label={vi ? "Chọn lần đến" : "Choose a visit"}
        role="group"
      >
        {["first", "second"].map((visit, i) => (
          <button
            key={visit}
            aria-pressed={second === (i === 1)}
            onClick={() => {
              stop()
              update({ "greeting.visit": visit })
            }}
          >
            {(vi ? ["Lần đầu", "Lần thứ hai"] : ["First visit", "Second visit"])[i]}
          </button>
        ))}
      </div>
    )
  }
  const value = selected(slot, log)
  const word = vi ? value.vi : value.en
  const sample =
    !log[slotKey(slot)]?.value &&
    slot === "name" &&
    !!log.name?.value &&
    !findChoice(slot, String(log.name.value))
  return (
    <>
      <button
        className={"g-picker" + (quiet ? " quiet" : "")}
        onClick={() => {
          stop()
          window.dispatchEvent(new Event("haru-pause"))
          show(true)
        }}
      >
        <span>{sample ? (vi ? "Tên mẫu" : "Sample name") : labels[slot]}</span>
        <strong>{word}</strong>
        {!quiet && word !== value.ko && <b lang="ko">{value.ko}</b>}
        <PencilLine size={15} />
        <span className="sr-only">{vi ? "Thay đổi" : "Change"}</span>
      </button>
      {open && (
        <EditWord
          slot={slot}
          close={() => {
            stop()
            show(false)
          }}
        />
      )}
    </>
  )
}
