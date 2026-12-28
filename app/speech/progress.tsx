"use client"
import { useState } from "react"
import { ChevronRight, Trash2 } from "lucide-react"
import { attempts, contrast, drill, reference, tipFor, weakSounds } from "@/course/speech"
import { offset } from "@/course/state"
import { type Line } from "@/course/model"
import { useHaru } from "../store"
import { Contrasts } from "./report"

export function Progress({ day, start }: { day: number; start: (lines: Line[]) => void }) {
  const { log, today, update } = useHaru()
  const rows = attempts(log)
  const weak = weakSounds(rows)
  const [selected, set] = useState("")
  const [confirm, ask] = useState(false)
  const focus = selected || weak[0]?.focus || "ㅋ"
  const ids = weak.find((h) => h.focus === focus)?.ids ?? new Set<string>()
  const list = drill(focus, ids, day)
  const history = Array.from({ length: 7 }, (_, i) => {
    const date = offset(today, i - 6)
    const all = rows.filter((a) => a.date === date)
    const avg = all.length
      ? Math.round(all.reduce((sum, v) => sum + v.score, 0) / all.length)
      : null
    return { date, avg, n: all.length }
  })
  const recent = [...new Set(rows.map((r) => r.id).filter(Boolean))].slice(0, 4)
  return (
    <div className="speech-progress" lang="vi">
      <section className="panel work">
        <div className="spread">
          <h2 className="small-heading">Âm cần luyện</h2>
          <small>{rows.length} lượt đã chấm</small>
        </div>
        <p>
          {weak.length
            ? "Ưu tiên những âm hay bị đánh dấu. Khi bạn nói lại câu đó rõ hơn, Haru sẽ cập nhật danh sách."
            : "Sau khi chấm, các âm cần ôn sẽ hiện ở đây. Bạn có thể bắt đầu với bộ ba 가 · 카 · 까."}
        </p>
        {weak.length > 0 && (
          <div className="focus-list">
            {weak.map((w) => (
              <button key={w.focus} aria-pressed={focus === w.focus} onClick={() => set(w.focus)}>
                <b lang="ko">{w.focus}</b> {w.count} lần
              </button>
            ))}
          </div>
        )}
        <div className="sound-detail">
          <h3 lang="ko">{focus}</h3>
          <p>{tipFor(focus)}</p>
          <Contrasts focus={focus} />
          <div className="drill-preview" lang="ko">
            {list.map((l) => (
              <span key={l[0]}>{l[1]}</span>
            ))}
          </div>
          {list.length > 0 && (
            <button className="btn primary" onClick={() => start(list)}>
              Luyện {list.length} mục <ChevronRight />
            </button>
          )}
        </div>
        <details>
          <summary>Chọn cặp âm dễ nhầm</summary>
          <div className="focus-list">
            {[...new Set(contrast.join(""))].map((k) => (
              <button key={k} lang="ko" aria-pressed={k === focus} onClick={() => set(k)}>
                {k}
              </button>
            ))}
          </div>
        </details>
      </section>
      {rows.length > 0 && (
        <section className="panel work">
          <div className="spread">
            <h2 className="small-heading">7 ngày gần nhất</h2>
            <small>Điểm trung bình</small>
          </div>
          <div className="grade-days">
            {history.map(({ date, avg, n }) => (
              <div
                key={date}
                role="img"
                aria-label={date + " · " + n + " lượt · " + (avg ?? "Chưa chấm")}
              >
                <b>{avg ?? "–"}</b>
                <span>
                  <i style={{ height: (avg ?? 0) + "%" }} />
                </span>
                <small>{date === today ? "Nay" : date.slice(-2)}</small>
              </div>
            ))}
          </div>
          <small>
            Gồm các bài đã chấm trong 200 lượt gần đây. Độ khó từng câu và phiên bản mô hình có thể
            làm điểm thay đổi.
          </small>
          {recent.length > 0 && (
            <div className="retry-list">
              <h3>Luyện lại</h3>
              {recent.map((id) => {
                const l = reference(id)!
                const scores = rows.filter((a) => a.id === id)
                const prior = scores.find((v, i) => i > 0 && v.version === scores[0].version)
                return (
                  <button key={id} onClick={() => start([l])}>
                    <span lang="ko">{l[1]}</span>
                    <small>
                      {prior ? prior.score + " → " : ""}
                      {scores[0].score}
                    </small>
                    <ChevronRight size={17} />
                  </button>
                )
              })}
            </div>
          )}
          <small>
            Tiến độ chỉ giữ điểm, mã bài và âm cần ôn. Không lưu audio hay bản chép hội thoại.
          </small>
          {confirm ? (
            <div className="button-row">
              <button className="btn ghost small" onClick={() => ask(false)}>
                Giữ lại
              </button>
              <button
                className="btn mic-button small"
                onClick={() => {
                  update(
                    Object.fromEntries(
                      Object.keys(log)
                        .filter((k) => k.startsWith("voice."))
                        .map((k) => [k, null]),
                    ),
                  )
                  set("")
                  ask(false)
                }}
              >
                Xác nhận xóa lịch sử nói
              </button>
            </div>
          ) : (
            <button className="text-link" onClick={() => ask(true)}>
              <Trash2 size={16} /> Xóa lịch sử nói
            </button>
          )}
        </section>
      )}
    </div>
  )
}
