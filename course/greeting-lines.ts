import { blockParts } from "./hangul"
import { byId, days, extra, mainIds, normalize, type Day, type Line } from "./model"
import type { Log } from "./state"

// Every example has its own sound. The text in a tile can differ from the
// dictionary entry (오다 → 왔어요), so recordings are keyed by the spoken form.
const parts = {
  be: ["이다", "to be", "ida"],
  ga: ["가", "subject marker", "ga"],
  eun: ["은", "topic marker", "eun"],
  polite: ["세요", "respectful ending", "seyo"],
  my: ["제", "my", "je"],
  daegu: ["대구", "Daegu", "daegu"],
  bank: ["은행", "bank", "eunhaeng"],
  i: ["저", "I · polite", "jeo"],
  topic: ["는", "topic marker", "neun"],
  asme: ["저는", "as for me", "jeoneun"],
  formal: ["입니다", "am, is, are · formal", "imnida"],
  vowel: ["예요", "am, is, are · after a vowel", "yeyo"],
  final: ["이에요", "am, is, are · after a consonant", "ieyo"],
  peace: ["안녕", "peace, well-being", "annyeong"],
  well: ["안녕하다", "to be well", "annyeonghada"],
  do: ["하다", "to do", "hada"],
  respectful: ["하세요", "do · respectful", "haseyo"],
  subject: ["이", "subject marker", "i"],
  named: ["이름이", "name + subject marker", "ireumi"],
  what: ["뭐", "what", "mwo"],
  whatis: ["뭐예요?", "What is it?", "mwoyeyo?"],
  how: ["어떻게", "how", "eotteoke"],
  become: ["되다", "to become", "doeda"],
  details: ["되세요", "respectful form of 되다", "doeseyo"],
  ask: ["어떻게 되세요?", "May I ask…?", "eotteoke doeseyo?"],
  title: ["성함", "name · honorific", "seongham"],
  titleq: ["성함이 어떻게 되세요?", "May I ask your name?", "seonghami eotteoke doeseyo?"],
  job: ["직업", "occupation", "jigeop"],
  jobq: ["직업이 어떻게 되세요?", "May I ask what you do?", "jigeobi eotteoke doeseyo?"],
  come: ["오다", "to come", "oda"],
  came: ["왔어요", "came", "wasseoyo"],
  visit: ["오셨어요", "came · respectful", "osyeosseoyo"],
  second: ["두 번째", "second time", "du beonjjae"],
  two: ["두", "two · before a counter", "du"],
  number: ["번째", "position in a series", "beonjjae"],
  here: ["여기", "here", "yeogi"],
  sit: ["앉다", "to sit", "antta"],
  ifsit: ["앉아도", "even if I sit", "anjado"],
  ok: ["돼요?", "Is it okay?", "dwaeyo?"],
  which: ["어느", "which", "eoneu"],
  from: ["에서", "from, at", "eseo"],
  hometown: ["고향", "hometown", "gohyang"],
  at: ["에", "in, at", "e"],
  live: ["살다", "to live", "salda"],
  reside: ["사세요", "live · respectful", "saseyo"],
  this: ["이", "this", "i"],
  near: ["근처", "vicinity", "geuncheo"],
  nearby: ["이 근처", "around here", "i geuncheo"],
  kind: ["무슨", "what kind of", "museun"],
  work: ["일하다", "to work", "ilhada"],
  working: ["일하세요", "work · respectful", "ilhaseyo"],
  atwork: ["일해요", "work", "ilhaeyo"],
  meet: ["반갑다", "to be glad to meet someone", "bangaptta"],
} satisfies Record<string, [string, string, string]>

type Part = keyof typeof parts
export const piece = (id: Part): Line => ["g-" + id, ...parts[id]]

export type Slot = "name" | "country" | "city" | "role" | "favorite"
export type Choice = { ko: string; en: string; hint: string; vi: string }
const choice = (ko: string, en: string, hint: string, vi = en): Choice => ({ ko, en, hint, vi })
export const choices: Record<Slot, Choice[]> = {
  name: [
    choice("꽝", "Quang", "kkwang"),
    choice("광", "Quang", "gwang"),
    choice("훈", "Hoon", "hun"),
    choice("민지", "Minji", "minji"),
    choice("지민", "Jimin", "jimin"),
    choice("하루", "Haru", "haru"),
    choice("유나", "Yuna", "yuna"),
  ],
  favorite: [
    choice("비티에스", "BTS", "bitieseu"),
    choice("바나나", "bananas", "banana", "chuối"),
    choice("음악", "music", "eumak", "âm nhạc"),
    choice("커피", "coffee", "keopi", "cà phê"),
    choice("영화", "movies", "yeonghwa", "phim"),
    choice("드라마", "TV dramas", "deurama", "phim truyền hình"),
    choice("축구", "soccer", "chukgu", "bóng đá"),
    choice("한국어", "Korean", "hangugeo", "tiếng Hàn"),
  ],
  country: [
    choice("베트남", "Vietnam", "beteunam", "Việt Nam"),
    choice("미국", "the US", "miguk", "Mỹ"),
    choice("한국", "Korea", "hanguk", "Hàn Quốc"),
    choice("일본", "Japan", "ilbon", "Nhật Bản"),
    choice("호주", "Australia", "hoju", "Úc"),
    choice("캐나다", "Canada", "kaenada"),
    choice("영국", "the UK", "yeongguk", "Anh"),
    choice("태국", "Thailand", "taeguk", "Thái Lan"),
  ],
  city: [
    choice("서울", "Seoul", "seoul"),
    choice("하노이", "Hanoi", "hanoi", "Hà Nội"),
    choice("호찌민", "Ho Chi Minh City", "hojjimin", "TP. Hồ Chí Minh"),
    choice("다낭", "Da Nang", "danang", "Đà Nẵng"),
    choice("인천", "Incheon", "incheon"),
    choice("부산", "Busan", "busan"),
    choice("뉴욕", "New York", "nyuyok"),
    choice("런던", "London", "reondeon"),
  ],
  role: [
    choice("학생", "a student", "haksaeng", "sinh viên"),
    choice("회사원", "an office worker", "hoesawon", "nhân viên văn phòng"),
    choice("개발자", "a developer", "gaebalja", "lập trình viên"),
    choice("디자이너", "a designer", "dijaineo", "nhà thiết kế"),
    choice("엔지니어", "an engineer", "enjinieo", "kỹ sư"),
    choice("프리랜서", "a freelancer", "peuriraenseo", "người làm tự do"),
    choice("교사", "a teacher", "gyosa", "giáo viên"),
    choice("의사", "a doctor", "uisa", "bác sĩ"),
  ],
}
export function koreanWord(input: string) {
  const word = input.normalize("NFC").trim().replace(/\s+/g, "")
  return /^[가-힣]{1,16}$/.test(word) ? word : ""
}
export function findChoice(slot: Slot, input: string): Choice | undefined {
  const plain = (s: string) =>
    s
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/\p{M}|\s/gu, "")
      .replace(/đ/g, "d")
  const name = plain(input)
  const word = koreanWord(input)
  const found = choices[slot].find(
    (c) => c.ko === word || [c.en, c.vi, c.hint].some((s) => plain(s) === name),
  )
  return found ?? (word ? choice(word, word, "") : undefined)
}
export function selected(slot: Slot, log: Log) {
  const saved = log["greeting." + slot]?.value ?? (slot === "name" ? log.name?.value : "")
  return findChoice(slot, String(saved || "")) ?? choices[slot][0]
}
export const finalSound = (s: string) => blockParts(s.slice(-1))[2] ?? ""
export const ending = (s: string) => (finalSound(s) ? "이에요" : "예요")
export const slotKey = (slot: Slot) => "greeting." + slot

export function wordLine(slot: Slot, value: Choice): Line {
  return [
    value.hint ? "g-" + slot + "-" + value.hint : "local-word",
    value.ko,
    value.en,
    value.hint,
  ]
}

// Card IDs are stable learning goals. Audio and grading IDs identify the exact
// sentence being spoken. Never assign a new meaning to a saved example ID.
export type Pattern = Slot | "formal" | "welcome"
export const slotFor = (pattern: Pattern): Slot =>
  pattern === "formal" || pattern === "welcome" ? "name" : pattern
export function statement(pattern: Pattern, value: Choice): Line {
  const { ko, en, hint } = value
  const id = hint ? "g-" + pattern + "-say-" + hint : "local-" + pattern
  if (pattern === "favorite")
    return [
      id,
      "저는 " + ko + " 좋아해요.",
      "I like " + en + ".",
      hint ? "jeoneun " + hint + " joahaeyo." : "",
    ]
  if (pattern === "country")
    return [id, ko + "에서 왔어요.", "I’m from " + en + ".", hint ? hint + "eseo wasseoyo." : ""]
  if (pattern === "city")
    return [id, ko + "에 살아요.", "I live in " + en + ".", hint ? hint + "e sarayo." : ""]
  const yes = pattern === "welcome"
  const end = pattern === "formal" ? "입니다" : ending(ko)
  const roman = pattern === "formal" ? "imnida" : finalSound(ko) ? "ieyo" : "yeyo"
  return [
    id,
    (yes ? "네, " : "") + "저는 " + ko + end + ".",
    (yes ? "Yes, " : "") + "I am " + en + ".",
    hint ? (yes ? "ne, " : "") + "jeoneun " + hint + "-" + roman + "." : "",
  ]
}

export const greetingAudio: Line[] = [
  ...Object.keys(parts).map((key) => piece(key as Part)),
  ...(["name", "country", "city", "role", "favorite"] as const).flatMap((slot) =>
    choices[slot].flatMap((c) => [
      wordLine(slot, c),
      statement(slot, c),
      ...(slot === "name" ? [statement("welcome", c), statement("formal", c)] : []),
    ]),
  ),
]
export const practiceSounds: Line[] = [extra.ime, extra.glad, extra.yes, extra.no]

const fragments = new Map(
  [
    ...greetingAudio,
    ...practiceSounds,
    ...["1-7", "2-7", "3-7", "4-7", "5-7", "6-7", "1-8"].map((id) => byId[id]),
  ].map((line) => [normalize(line[1]), line]),
)
export const fragment = (text: string): Line =>
  fragments.get(normalize(text)) ?? ["local-word", text, text, ""]

export function translation(line: Line, log: Log) {
  const translations: Record<string, string> = {
    "1-0": "Xin chào! Bạn tên gì?",
    "1-5": "Cho tôi hỏi bạn tên gì ạ?",
    "1-6": "Tôi là Haru.",
    "1-8": "Xin chào!",
    "2-0": "Đây là lần đầu bạn đến đây à?",
    "2-1": "Vâng, đây là lần đầu.",
    "2-2": "Không ạ, đây là lần thứ hai.",
    "2-5": "Tôi ngồi đây được không ạ?",
    "3-0": "Bạn đến từ nước nào?",
    "3-5": "Quê bạn ở đâu?",
    "3-6": "Quê tôi ở Daegu.",
    "4-0": "Bạn sống ở đâu?",
    "4-5": "Bạn sống gần đây à?",
    "5-0": "Bạn làm nghề gì?",
    "5-5": "Bạn làm việc ở đâu?",
    "5-6": "Tôi làm việc ở ngân hàng.",
    "6-0": "Xin chào! Lần đầu bạn đến đây à?",
    "6-5": "Bạn đến từ đâu ạ?",
    "6-6": "Tôi đến từ Busan.",
    "6-8": "Xin chào! Cho tôi hỏi tên bạn được không ạ?",
    "7-8": "Bạn thích gì?",
    "7-10": "Bạn còn thích gì nữa?",
    "8-0": "Bạn có thường nghe nhạc không?",
    "8-1": "Có, tôi nghe mỗi ngày.",
    "8-2": "Thỉnh thoảng tôi nghe.",
    "8-5": "Bạn thích kiểu bài hát nào?",
    "9-0": "Bạn có thích phim truyền hình không?",
    "9-1": "Có, tôi rất thích!",
    "9-2": "Tôi thích phim điện ảnh hơn.",
    "9-5": "Dạo này bạn xem gì?",
    "10-0": "Sở thích của bạn là gì?",
    "10-1": "Sở thích của tôi là chụp ảnh.",
    "10-2": "Tôi thích đọc sách.",
    "10-5": "Khi có thời gian, bạn làm gì?",
    "11-0": "Bạn ăn cay được không?",
    "11-1": "Có, tôi ăn được.",
    "11-2": "Không, tôi không ăn được cay lắm.",
    "11-5": "Bạn có thích đồ ngọt không?",
    "12-0": "Chào bạn! Bạn có thích thể thao không?",
    "12-1": "Có, tôi thích bóng đá.",
    "12-2": "Tôi thích âm nhạc hơn.",
    "12-5": "Cuối tuần bạn làm gì?",
    "g-titleq": "Cho tôi hỏi tên anh/chị là gì ạ?",
    "g-jobq": "Cho tôi hỏi anh/chị làm nghề gì ạ?",
    "g-title": "tên của người khác · kính ngữ",
    "g-job": "nghề nghiệp",
    "g-second": "lần thứ hai",
    "2-7": "lần đầu",
    ime: "Bạn tên gì?",
    glad: "Rất vui được gặp bạn!",
    yes: "Vâng.",
    no: "Không ạ.",
  }
  const id = line[0]
  if (translations[id]) return translations[id]
  for (const slot of Object.keys(choices) as Slot[]) {
    const choice = choices[slot].find((c) => wordLine(slot, c)[0] === id)
    if (choice) return choice.vi
  }
  const pattern = (id.match(/^g-([a-z]+)-say-/) ?? id.match(/^local-([a-z]+)$/))?.[1] as Pattern
  if (
    !pattern ||
    !["name", "welcome", "formal", "country", "role", "city", "favorite"].includes(pattern)
  )
    return line[2]
  const slot = slotFor(pattern)
  const value =
    choices[slot].find((option) => statement(pattern, option)[0] === id) ?? selected(slot, log)
  if (pattern === "favorite") return "Tôi thích " + value.vi + "."
  const start =
    pattern === "country"
      ? "Tôi đến từ "
      : pattern === "city"
        ? "Tôi sống ở "
        : pattern === "welcome"
          ? "Vâng, tôi là "
          : "Tôi là "
  return start + value.vi + "."
}

// The client may supply a single Hangul noun for custom practice. Reconstruct
// only the supported sentences on the server. Never put that noun in a URL.
export function customStatement(id: string, word: string): Line | undefined {
  const pattern = id.slice(6) as Pattern
  if (
    !/^local-(name|formal|welcome|country|city|role|favorite)$/.test(id) ||
    !word ||
    word !== koreanWord(word)
  )
    return
  return statement(pattern, choice(word, word, ""))
}
export function customWord(line: Line) {
  if (!line[0].startsWith("local-")) return
  const word = line[1]
    .replace(/^(네, )?저는 /, "")
    .replace(/(에서 왔어요|에 살아요| 좋아해요|입니다|이에요|예요)\.$/, "")
  if (customStatement(line[0], word)?.[1] === line[1]) return word
}

export function personalReply(day: number, log: Log): Line {
  if (day === 1) return statement("formal", selected("name", log))
  if (day === 7) return statement("favorite", selected("favorite", log))
  if (day > 7)
    return byId[day + (isGuided(day) && log["greeting.reply" + day]?.value === 2 ? "-2" : "-1")]
  if (day === 2) return byId[log["greeting.visit"]?.value === "second" ? "2-2" : "2-1"]
  const pattern: Pattern =
    day === 6 ? "welcome" : day === 5 ? "role" : day === 4 ? "city" : day === 3 ? "country" : "name"
  return statement(pattern, selected(slotFor(pattern), log))
}

export const isGreeting = (day: number) => day >= 1 && day <= 6
export const isGuided = (day: number) => Number.isInteger(day) && day >= 1 && day <= 12
export const isPersonal = (id: string) => /^[1-7]-9$/.test(id) || id === "1-10"
export const isCard = (id: string) => Object.hasOwn(byId, id) || isPersonal(id)
export function cardLine(id: string, log: Log) {
  // 1-9 is the everyday ending from the first version. Keep its reviews intact.
  if (id === "1-9") return statement("name", selected("name", log))
  return isPersonal(id) ? personalReply(Number(id[0]), log) : byId[id]
}

export function lessonIds(d: Day, log: Log, studying = false) {
  const ids = mainIds(d)
  if (!isGuided(d.n)) return ids
  // Importing an old completion must not change its notebook or review targets.
  if (!studying && log["done." + d.n]?.value && !log["guided." + d.n]?.value) {
    if (isGreeting(d.n) && log["greeting." + d.n]?.value) ids[1] = d.n + "-9"
    return ids
  }
  if (d.n === 1) return ["1-8", "1-10", "1-5"]
  if (d.n === 6) return ["6-8", "6-9", "6-5"]
  if (d.n === 7) return ["7-9", "7-8", "7-10"]
  ids[1] = isGreeting(d.n) ? d.n + "-9" : personalReply(d.n, log)[0]
  return ids
}

// One slot before each learner turn and one after the last. A silent slot
// passes the floor back to the learner, without an extra Korean prompt.
export type LessonCall = {
  partner: (Line | null)[]
  learner: number[]
}
export function lessonCall(day: number, log: Log = {}): LessonCall {
  if (!isGuided(day)) throw Error("Unsupported lesson")
  const [first, second, third] = lessonIds(days[day - 1], log, true).map((id) => cardLine(id, log))
  const haru = choices.name.find((c) => c.en === "Haru")!
  if (day === 1)
    return { partner: [first, third, null, statement("formal", haru)], learner: [0, 1, 2] }
  if (day === 7) return { partner: [second, null, first, null], learner: [0, 1, 2] }
  // In the second exchange the learner takes Haru’s role. The last
  // question is the learner’s, so there is no untaught fourth answer.
  const answer = day === 6 ? statement("welcome", haru) : second
  return { partner: [first, null, answer, null], learner: [1, 0, 2] }
}
