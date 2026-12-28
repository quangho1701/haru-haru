import { byId, days, learnedLines, studios, blockParts, type Line } from "./model"
import { greetingAudio, practiceSounds } from "./greeting-lines"
import { ymd, type Log, type Patch } from "./state"

export type Syllable = {
  text: string
  expected_ipa: string
  detected_ipa: string
  accuracy: number
  start_ms: number
  end_ms: number
  is_missing: boolean
  is_extra: boolean
  is_scored: boolean
}
export type SpeechWord = {
  text: string
  accuracy: number
  is_error: boolean | null
  is_scored: boolean
  hesitation_ms: number | null
  syllables: Syllable[]
}
export type Assessment = {
  overall: number
  accuracy: number
  fluency: number | null
  completeness: number
  speaking_rate: number
  target_speaking_rate: number | null
  transcript: string | null
  text: string
  words: SpeechWord[]
  model_version: string | null
  remaining: number | null
}
export const percent = (fraction: number) => Math.round(fraction * 100)
const sounds = studios.flatMap(([, , cards]) =>
  cards.map(([letter, id, ko, guide]) => ({ letter, line: [id, ko, guide, ""] as Line })),
)
const references = new Map(
  [...Object.values(byId), ...sounds.map((s) => s.line), ...greetingAudio, ...practiceSounds].map(
    (l) => [l[0], l],
  ),
)
export const reference = (id: string) => references.get(id)
export const contrast = [
  "ㄱㅋㄲ",
  "ㄷㅌㄸ",
  "ㅂㅍㅃ",
  "ㅈㅊㅉ",
  "ㅅㅆ",
  "ㅓㅗ",
  "ㅡㅜ",
  "ㅏㅓ",
  "ㅣㅡ",
  "ㄴㄹ",
  "ㅁㄴ",
]
const finals: Record<string, string> = {
  ㄱ: "목",
  ㄷ: "옷",
  ㅂ: "밥",
  ㄴ: "안",
  ㄹ: "말",
  ㅁ: "밤",
  ㅇ: "방",
}
export function isolatedSound(focus: string) {
  const target = focus.startsWith("받침 ") ? finals[focus.slice(-1)] : focus
  return sounds.find((s) => s.letter === target)?.line
}
export const comparisons = (letter: string) => {
  if (letter.startsWith("받침 ")) {
    const example = finals[letter.slice(-1)]
    return sounds.filter((s) => s.letter === example).map((s) => s.line)
  }
  const group = contrast.find((g) => g.includes(letter)) ?? letter
  return [...group].flatMap((k) => {
    const sound = sounds.find((s) => s.letter === k)
    return sound ? [sound.line] : []
  })
}

// Only name a specific sound when its expected IPA differs at an identifiable
// place. Spelling alone cannot tell us which consonant was heard after liaison.
const onsets: Record<string, string> = {
  kʰ: "ㅋ",
  tʰ: "ㅌ",
  pʰ: "ㅍ",
  tɕʰ: "ㅊ",
  tʃʰ: "ㅊ",
  k͈: "ㄲ",
  p͈: "ㅃ",
  t͈: "ㄸ",
  s͈: "ㅆ",
  ɕ͈: "ㅆ",
  tɕ͈: "ㅉ",
  tɕ: "ㅈ",
  dʑ: "ㅈ",
  tʃ: "ㅈ",
  k: "ㄱ",
  ɡ: "ㄱ",
  g: "ㄱ",
  p: "ㅂ",
  b: "ㅂ",
  t: "ㄷ",
  d: "ㄷ",
  s: "ㅅ",
  ɕ: "ㅅ",
  h: "ㅎ",
  ɦ: "ㅎ",
  m: "ㅁ",
  n: "ㄴ",
  ɾ: "ㄹ",
  l: "ㄹ",
}
const vowels: Record<string, string> = {
  a: "ㅏ",
  ɑ: "ㅏ",
  ʌ: "ㅓ",
  ɔ: "ㅓ",
  o: "ㅗ",
  u: "ㅜ",
  ɯ: "ㅡ",
  i: "ㅣ",
  e: "ㅔ",
  ɛ: "ㅐ",
  ja: "ㅑ",
  jʌ: "ㅕ",
  jo: "ㅛ",
  ju: "ㅠ",
  wa: "ㅘ",
  wʌ: "ㅝ",
  wi: "ㅟ",
}
const endings: Record<string, string> = {
  k̚: "ㄱ",
  p̚: "ㅂ",
  t̚: "ㄷ",
  k: "ㄱ",
  p: "ㅂ",
  t: "ㄷ",
  n: "ㄴ",
  m: "ㅁ",
  ŋ: "ㅇ",
  l: "ㄹ",
}
const ordered = (table: Record<string, string>) =>
  Object.keys(table).sort((a, b) => b.length - a.length)
const starts = ordered(onsets),
  nuclei = ordered(vowels)
function parts(raw: string) {
  const ipa = raw.replace(/[ˈˌ.ː\s͡]/gu, "")
  const first = starts.find((k) => ipa.startsWith(k)) ?? ""
  const rest = ipa.slice(first.length)
  const middle = nuclei.find((k) => rest.startsWith(k))
  if (!middle) return null
  const end = rest.slice(middle.length)
  if (end && !endings[end]) return null
  return [onsets[first] || "", vowels[middle], endings[end] || ""]
}
export function soundFocus(s: Syllable) {
  if (s.is_extra || s.is_missing || !s.is_scored) return ""
  const a = parts(s.expected_ipa),
    b = parts(s.detected_ipa)
  if (!a || !b) return ""
  const differences = a.map((v, i) => (v !== b[i] ? i : -1)).filter((i) => i >= 0)
  if (differences.length !== 1) return ""
  const i = differences[0]
  return a[i] ? (i === 2 ? "받침 " : "") + a[i] : ""
}
export function heardAs(s: Syllable) {
  const target = soundFocus(s)
  const a = parts(s.expected_ipa),
    b = parts(s.detected_ipa)
  if (!target || !a || !b) return ""
  const heard = b[a.findIndex((v, i) => v !== b[i])]
  return heard ? "Máy nghe gần với " + heard + ". " : ""
}
export type Point = { word: SpeechWord; s: Syllable; focus: string; flagged: boolean }
export function points(result: Assessment): Point[] {
  return result.words.flatMap((word) => {
    const candidates = word.syllables.filter((s) => s.is_scored || s.is_extra || s.is_missing)
    const weakest = candidates.reduce<Syllable | null>(
      (a, b) => (!a || b.accuracy < a.accuracy ? b : a),
      null,
    )
    return word.syllables.map((s) => {
      const flagged =
        word.is_scored &&
        word.is_error === true &&
        (s.is_extra ||
          s.is_missing ||
          (s.is_scored && weakest === s && !candidates.some((v) => v.is_extra || v.is_missing)))
      const focus =
        flagged && !s.is_extra && !s.is_missing
          ? soundFocus(s) || s.text.match(/[가-힣]/u)?.[0] || ""
          : ""
      return { word, s, focus, flagged }
    })
  })
}

const tips: Record<string, string> = {
  ㅏ: "Mở hàm, để lưỡi thấp và môi thư giãn. Thử 아 rồi ghép lại với phụ âm đầu.",
  ㅓ: "Thả lỏng hàm, mở miệng hơn khi đọc 오 và giữ môi bớt tròn. Thử 어 – 오 – 어.",
  ㅗ: "Tròn môi, giữ lưỡi ở phía sau. So sánh 오 với 어 khi thả lỏng môi.",
  ㅜ: "Đưa môi tròn về trước, nâng phần sau lưỡi. Thử 우 – 으 – 우.",
  ㅡ: "Giữ môi ngang, nâng phần sau lưỡi. Thử 으 – 우, chỉ làm tròn môi khi sang 우.",
  ㅣ: "Kéo nhẹ hai khóe môi, nâng phần trước lưỡi. Thử 이 – 으 – 이.",
  ㄹ: "Ở giữa hai nguyên âm, chạm nhanh đầu lưỡi vào gờ sau răng trên một lần. Thử 아라.",
  ㄴ: "Chạm đầu lưỡi vào lợi trên, để hơi ra mũi. Thử 나 – 라 – 나.",
  ㅁ: "Khép nhẹ môi, cho tiếng vang qua mũi rồi mở sang nguyên âm. Thử 마 – 나.",
  ㅎ: "Để một làn hơi nhẹ đi trước nguyên âm. Thử 하 – 아, rồi nghe lại cả từ khi nối âm.",
  ㅅ: "Đưa lưỡi gần lợi trên, để hơi đi qua khe hẹp. So sánh 사 với 싸.",
  "받침 ㄱ": "Chặn luồng hơi ở phía sau lưỡi. Khi đọc 목 riêng, dừng gọn, đừng bật thêm âm sau ㄱ.",
  "받침 ㄷ":
    "Đặt đầu lưỡi sau răng trên rồi dừng. Khi đọc 옷 riêng, tránh thêm một nguyên âm cuối.",
  "받침 ㅂ": "Khép môi khi kết thúc 밥. Giữ môi khép một nhịp, đừng bật thành âm mới.",
  "받침 ㄹ": "Giữ đầu lưỡi chạm gờ lợi trên ở cuối 말. So sánh với cú chạm ngắn trong 라.",
  "받침 ㅇ": "Nâng phần sau lưỡi và để tiếng vang qua mũi ở cuối 방. Thử 밤 – 방.",
  "받침 ㄴ": "Giữ đầu lưỡi chạm lợi trên, cho âm vang qua mũi. Thử 안 – 앙.",
  "받침 ㅁ": "Khép môi cho âm vang qua mũi ở cuối 밤. So sánh 밤 với 방.",
}
export function tipFor(focus: string) {
  if (tips[focus]) return tips[focus]
  const family = contrast.slice(0, 5).find((g) => g.includes(focus) && focus.length === 1)
  if (!family)
    return "Nghe chậm cả từ, nói riêng âm tiết này rồi ghép lại. Chú ý vị trí nối âm với tiếng bên cạnh."
  const setup = [
    "Nâng phần sau lưỡi lên ngạc mềm.",
    "Đặt đầu lưỡi sát lợi trên.",
    "Khép hai môi.",
    "Đặt phần trước lưỡi gần ngạc cứng.",
    "Để hơi qua khe hẹp gần lợi trên.",
  ][contrast.indexOf(family)]
  if ("ㅋㅌㅍㅊ".includes(focus))
    return setup + " Thả ra với một luồng hơi rõ. Đặt tay trước miệng để so với âm thường."
  if ("ㄲㄸㅃㅉㅆ".includes(focus))
    return setup + " Giữ căng trước khi nhả âm thật gọn, hạn chế luồng hơi bật mạnh."
  return setup + " Thả lỏng khi chuyển sang nguyên âm. So với âm căng và âm bật hơi ở cùng vị trí."
}
export function advice(p: Point) {
  if (p.s.is_extra)
    return "Có thể bạn đã thêm một âm. Nghe lại chỗ nối hai tiếng và thử nói liền mạch hơn."
  if (p.s.is_missing)
    return "Chưa nghe rõ âm tiết này. Hãy đọc chậm cả từ rồi thử lại ở tốc độ tự nhiên."
  if (!p.s.is_scored || !p.word.is_scored || p.word.is_error === null)
    return "Chưa đủ dữ liệu để nhận xét âm này. Bạn có thể nghe lại đoạn thu."
  if (p.flagged) return heardAs(p.s) + tipFor(p.focus)
  if (p.word.is_error)
    return "Từ này cần nghe lại. Hãy kiểm tra âm được gợi ý và chỗ nối giữa các tiếng."
  return "Không có lỗi được đánh dấu ở đây. Nghe lại cả cụm để giữ nhịp khi nói liền câu."
}

export type Attempt = {
  date: string
  id: string
  score: number
  version: string
  focus: string[]
  at: number
  clean: boolean
}
const slots = 200
export function attempts(log: Log): Attempt[] {
  const rows: Attempt[] = []
  for (let i = 0; i < slots; i++) {
    const entry = log["voice." + i]
    if (typeof entry?.value !== "string") continue
    try {
      const a = JSON.parse(entry.value)
      if (
        typeof a.id === "string" &&
        (!a.id || reference(a.id)) &&
        typeof a.date === "string" &&
        /^\d{4}-\d\d-\d\d$/.test(a.date) &&
        typeof a.version === "string" &&
        Number.isInteger(a.score) &&
        a.score >= 0 &&
        a.score <= 100 &&
        Array.isArray(a.focus) &&
        a.focus.every((v: unknown) => typeof v === "string" && /^(받침 )?[ㄱ-ㅣ가-힣]$/.test(v))
      )
        rows.push({ ...a, at: entry.at })
    } catch {
      /* Skip one damaged summary without losing progress. */
    }
  }
  return rows.sort((a, b) => b.at - a.at)
}
export function saveAttempt(log: Log, result: Assessment, id = ""): Patch {
  const focus = [
    ...new Set(
      points(result)
        .map((p) => p.focus)
        .filter(Boolean),
    ),
  ]
    .filter((k) => id || !/[가-힣]$/.test(k))
    .slice(0, 6)
  let slot = 0
  for (let i = 1; i < slots; i++)
    if ((log["voice." + i]?.at ?? 0) < (log["voice." + slot]?.at ?? 0)) slot = i
  // Store no user audio, free-speech text, IPA, conversation or provider response.
  const clean =
    result.words.length > 0 && result.words.every((w) => w.is_scored && w.is_error === false)
  return {
    ["voice." + slot]: JSON.stringify({
      date: ymd(),
      id,
      score: percent(result.overall),
      clean,
      version: result.model_version ?? "",
      focus,
    }),
  }
}
export function weakSounds(rows: Attempt[]) {
  const hits = new Map<string, { focus: string; count: number; ids: Set<string> }>()
  const recovered = new Set<string>()
  for (const row of rows) {
    if (row.id && recovered.has(row.id)) continue
    for (const focus of row.focus) {
      const hit = hits.get(focus) ?? { focus, count: 0, ids: new Set<string>() }
      hit.count++
      if (row.id) hit.ids.add(row.id)
      hits.set(focus, hit)
    }
    // A clean retry retires earlier flags for that exercise.
    if (row.id && row.clean === true && !row.focus.length && row.score >= 85) recovered.add(row.id)
  }
  return [...hits.values()].sort((a, b) => b.count - a.count).slice(0, 6)
}
export function drill(focus: string, ids: Set<string>, day: number) {
  const final = focus.startsWith("받침 ")
  const letter = focus.slice(-1)
  const matches = (line: Line) =>
    [...line[1]].some((c) => {
      if (/[가-힣]/.test(letter)) return c === letter
      const [initial, vowel, end] = blockParts(c)
      return final ? end === letter : initial === letter || vowel === letter
    })
  const starter = isolatedSound(focus)
  const pool = days.flatMap((d) => learnedLines(d)).filter(matches)
  const word = days
    .map((d) => d.lines[7])
    .filter(matches)
    .sort((a, b) => a[1].length - b[1].length)[0]
  const previous = [...ids].map(reference).filter((l): l is Line => !!l && l[0] !== starter?.[0])
  const choices = [
    starter,
    word,
    ...previous,
    ...pool.filter((l) => Number(l[0].split("-")[0]) <= day).reverse(),
    ...pool,
  ]
  const seen = new Set<string>()
  return choices
    .filter((l): l is Line => {
      if (!l || seen.has(l[1])) return false
      seen.add(l[1])
      return true
    })
    .slice(0, 3)
}
