// A local, YIN-style fundamental frequency estimate. Both recordings are decoded
// at 8 kHz. Compare relative pitch, not speaker sex, loudness or absolute Hz.
export const pitchRate = 8000
const hop = 80,
  width = 208,
  lastLag = 112
const median = (xs: number[]) => {
  const sorted = [...xs].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}
function frequency(x: Float32Array, start: number, d: Float64Array) {
  let sum = 0
  for (let lag = 1; lag <= lastLag; lag++) {
    let delta = 0
    for (let i = start; i < start + width; i++) delta += (x[i] - x[i + lag]) ** 2
    sum += delta
    d[lag] = sum ? (delta * lag) / sum : 1
  }
  // Reject aperiodic consonants and noise instead of connecting them with a line.
  for (let k = 17; k < lastLag; k++) {
    if (d[k] > 0.245 || d[k] > d[k - 1] || d[k] > d[k + 1]) continue
    const curve = d[k - 1] + d[k + 1] - 2 * d[k]
    const t = curve ? (0.5 * (d[k - 1] - d[k + 1])) / curve : 0
    return pitchRate / (k + t)
  }
  return null
}
export type Pitch = {
  values: (number | null)[]
  duration: number
  end: number | null
  span: number | null
}
export function pitchTrack(x: Float32Array): Pitch | null {
  // Attenuate high harmonics and mic hiss without altering the original clip.
  const filtered = new Float32Array(x.length)
  for (let i = 2; i < x.length - 2; i++)
    filtered[i] = (x[i - 2] + 4 * x[i - 1] + 6 * x[i] + 4 * x[i + 1] + x[i + 2]) / 16
  x = filtered
  const rms: number[] = []
  for (let start = 0; start + width + lastLag <= x.length; start += hop) {
    let energy = 0
    for (let i = start; i < start + width; i++) energy += x[i] * x[i]
    rms.push(Math.sqrt(energy / width))
  }
  if (!rms.length) return null
  const gate = Math.max(
    0.002,
    [...rms].sort((a, b) => b - a)[Math.floor(rms.length * 0.05)] * 0.053,
  )
  const d = new Float64Array(lastLag + 1)
  const raw = rms.map((v, i) => (v < gate ? null : frequency(x, i * hop, d)))
  const voiced = raw.filter((v): v is number => v !== null)
  if (voiced.length < 8) return null
  const center = median(voiced)
  const clean = raw.map((hz, i) => {
    if (!hz || Math.abs(12 * Math.log2(hz / center)) > 11) return null
    const around = raw
      .slice(Math.max(0, i - 1), i + 2)
      .filter((n): n is number => !!n && Math.abs(12 * Math.log2(n / hz)) < 5)
    return around.length >= 2 ? 12 * Math.log2(median(around) / center) : null
  })
  const first = clean.findIndex((x) => x !== null)
  if (first === -1) return null
  const values = clean.slice(
    first,
    clean.length - [...clean].reverse().findIndex((x) => x !== null),
  )
  const reliable = values.filter((v): v is number => v !== null).sort((a, b) => a - b)
  if (reliable.length < 8) return null
  const span =
    reliable.length >= 35 && values.length >= 60
      ? reliable[Math.floor(reliable.length * 0.9)] - reliable[Math.floor(reliable.length * 0.1)]
      : null
  // Compare voiced samples in the last 80 ms to the preceding 220 ms.
  // Do not bridge long pauses or isolated spikes at the end of the take.
  const tail = values.slice(-30)
  const early = tail.slice(0, -8).filter((n): n is number => n !== null)
  const late = tail.slice(-8).filter((n): n is number => n !== null)
  const end =
    early.length >= 5 &&
    late.length >= 3 &&
    tail.length >= 16 &&
    !tail
      .map((v) => (v === null ? "-" : "v"))
      .join("")
      .includes("-------------")
      ? median(late) - median(early)
      : null
  return { values, duration: (values.length * hop) / pitchRate, end, span }
}
export const direction = (n: number | null) =>
  n == null ? "chưa rõ" : n > 1.3 ? "đi lên" : n < -1.3 ? "đi xuống" : "khá ngang"
export function pitchMessage(own: Pitch, example?: Pitch | null) {
  if (own.end === null)
    return "Chưa đủ phần có tiếng ở cuối câu để nhận xét. Thử đọc trọn hai âm tiết cuối."
  const you = direction(own.end)
  if (example?.end == null)
    return "Giọng bạn " + you + " ở cuối. Thử nói lại theo ý bạn muốn diễn đạt."
  const target = direction(example.end)
  const text = "Cuối câu, giọng bạn " + you + ", mẫu " + target + ". "
  if (you !== target) return text + "Nghe chậm hai tiếng cuối và thử bắt chước hướng giọng của mẫu."
  if (own.span !== null && example.span !== null && example.span - own.span > 3)
    return (
      text + "Giọng của bạn ít lên xuống hơn mẫu. Nghe lại chỗ cao nhất rồi nhấn nhẹ bằng cao độ."
    )
  if (own.span !== null && example.span !== null && own.span - example.span > 3)
    return (
      text + "Giọng của bạn lên xuống nhiều hơn mẫu. Thử thu hẹp khoảng lên xuống giữa các tiếng."
    )
  if (own.duration > example.duration * 1.4)
    return text + "Thử nói liền các từ trong một cụm để gần nhịp mẫu hơn."
  if (own.duration < example.duration * 0.7)
    return text + "Nói chậm lại một chút để nghe rõ từng cụm."
  return text + "Thử giữ nhịp này khi nói mà không nhìn chữ."
}
