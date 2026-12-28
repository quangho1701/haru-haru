"use client"
import { useEffect, useState } from "react"
import { AudioLines } from "lucide-react"
import { pitchRate, pitchTrack, pitchMessage, type Pitch } from "@/course/pitch"

type Trace = { own: Pitch | null; sample: Pitch | null }
async function decode(bytes: ArrayBuffer) {
  const audio = await new OfflineAudioContext(1, 1, pitchRate).decodeAudioData(bytes)
  return pitchTrack(audio.getChannelData(0))
}
export function usePitch(clip: Blob, id?: string) {
  const [trace, setTrace] = useState<Trace>()
  useEffect(() => {
    const ctrl = new AbortController()
    const own = clip
      .arrayBuffer()
      .then(decode)
      .catch(() => null)
    const sample = id
      ? fetch("/voices/" + encodeURIComponent(id) + ".mp3", { signal: ctrl.signal })
          .then((r) => r.arrayBuffer())
          .then(decode)
          .catch(() => null)
      : null
    void Promise.all([own, sample]).then(([own, sample]) => {
      if (!ctrl.signal.aborted) setTrace({ own, sample })
    })
    return () => ctrl.abort()
  }, [clip, id])
  return trace
}

function path(track: Pitch) {
  // Relative time and semitones around each speaker's median. Preserve gaps.
  return track.values
    .map((n, i) => {
      if (n === null) return ""
      return (
        (track.values[i - 1] == null ? "M" : "L") +
        (6 + (i * 328) / (track.values.length - 1)).toFixed(1) +
        " " +
        (51 - n * 4).toFixed(1)
      )
    })
    .join(" ")
}
function pitchNumbers(p: Pitch) {
  const ending = p.end == null ? "chưa rõ" : (p.end > 0 ? "+" : "") + p.end.toFixed(1)
  return "cuối câu " + ending + (p.span == null ? "" : " · khoảng biến thiên " + p.span.toFixed(1))
}
export function Intonation({ trace }: { trace?: Trace }) {
  if (typeof OfflineAudioContext === "undefined")
    return (
      <small lang="vi">
        Trình duyệt này không hỗ trợ đo cao độ. Bạn vẫn có thể nghe lại và chấm phát âm.
      </small>
    )
  if (!trace) return <small lang="vi">Đang đo cao độ trên máy…</small>
  const { own, sample } = trace
  if (!own)
    return <small lang="vi">Chưa đo được cao độ. Thử nói rõ một câu dài hơn ở nơi yên tĩnh.</small>
  const hint = pitchMessage(own, sample)
  return (
    <section className="intonation" lang="vi">
      <div className="spread">
        <h2 className="small-heading">
          <AudioLines size={18} /> Ngữ điệu
        </h2>
        <small>Đo trên máy</small>
      </div>
      <div className="pitch-key">
        <span>Bạn · {own.duration.toFixed(1)} s</span>
        {sample && <span>Mẫu · {sample.duration.toFixed(1)} s</span>}
      </div>
      <svg viewBox="0 0 340 102" aria-label={"Đường cao độ tương đối. " + hint} role="img">
        <path
          d="M6 20H334 M6 51H334 M6 82H334"
          stroke="#d3e4df"
          strokeWidth="1"
          strokeDasharray="3 4"
        />
        <path
          d={path(own)}
          fill="none"
          stroke="#097154"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {sample && (
          <path
            d={path(sample)}
            fill="none"
            stroke="#8054aa"
            strokeWidth="2.4"
            strokeDasharray="5 4"
            strokeLinecap="round"
          />
        )}
      </svg>
      <p>{hint}</p>
      <details>
        <summary>Cách đọc biểu đồ</summary>
        <p>
          <b>Ước lượng theo bán âm</b>
          <br />
          Bạn · {pitchNumbers(own)}
          {sample && (
            <>
              <br />
              Mẫu · {pitchNumbers(sample)}
            </>
          )}
        </p>
        <p>
          Haru so 80 ms cuối có giọng với 220 ms ngay trước đó. Dấu + là lên, dấu − là xuống. Khoảng
          biến thiên tính trên 80% số đo ở giữa để bớt ảnh hưởng của nhiễu.
        </p>
        <p>
          Đường đi lên khi giọng cao hơn mức giữa của mỗi người. Khoảng trống là lúc không đo rõ cao
          độ. Mỗi bản thu được co giãn theo chiều ngang từ đầu đến cuối phần có giọng.{" "}
          {sample ? "Mẫu là giọng tổng hợp, chỉ để so sánh. " : ""}Đây không phải điểm giống người
          bản xứ.
        </p>
      </details>
    </section>
  )
}
