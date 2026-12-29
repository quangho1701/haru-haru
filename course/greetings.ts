import { days, normalize, type Line } from "./model"
import {
  cardLine,
  ending,
  fragment,
  isGuided,
  lessonIds,
  selected,
  wordLine,
  type Slot,
} from "./greeting-lines"
import type { Log } from "./state"

export const vietnamese = (log: Log) =>
  (log["greeting.language"]?.value ?? log.wordLanguage?.value) === "vi"
export const goals = [
  "Say hello, introduce yourself and ask a name",
  "Answer a café owner and ask for a seat",
  "Say where you’re from and ask back",
  "Talk about where you live",
  "Introduce yourself by your job",
  "Meet someone in class",
  "Say what you like",
  "Talk about music",
  "Compare shows and movies",
  "Share a hobby",
  "Talk about spicy and sweet food",
  "Find a shared interest",
]

// A color belongs to a meaning, not to a position in a string. Several words
// may share it when a whole expression has a single natural translation.
export type Ink = 0 | 1 | 2 | 3 | 4
type Segment = [ink: Ink, text: string]
type Pair = [en: string, vi: string]
export type Part = { ink: Ink; sound: Line; gloss: Pair }
export type CoursePhrase = {
  id: string
  line: Line
  prompt: Pair
  parts: Part[]
  meaning: [Segment[], Segment[]]
  pick?: Slot | "visit" | "reply"
  tip?: Pair
  teach: number[]
}

function w(ink: Ink, ko: string, roman: string, en: string, vi: string): Part {
  const known = fragment(ko)
  const id = known[0] === "local-word" ? "g-bit-" + roman.replace(/[^a-z]/g, "") : known[0]
  return { ink, sound: [id, ko, en, roman], gloss: [en, vi] }
}
const i = w(0, "저는", "jeoneun", "I", "Tôi")
const yes = w(3, "네", "ne", "yes", "vâng")
const no = w(3, "아니요", "aniyo", "no", "không")
const like = w(2, "좋아해요", "joahaeyo", "like", "thích")
const hello = w(0, "안녕하세요", "annyeonghaseyo", "hello (polite)", "xin chào (lịch sự)")
const question = [
  w(0, "이름이", "ireumi", "name · 이 marks the subject", "tên · 이 chỉ chủ ngữ"),
  w(2, "어떻게", "eotteoke", "how", "thế nào"),
  w(2, "되세요", "doeseyo", "be / become (respectful)", "là / trở thành (kính ngữ)"),
]
const askTip: Pair = [
  "Start with “name”. 어떻게 되세요 asks politely.",
  "어떻게 되세요 dùng để hỏi lịch sự. Đặt “tên” lên đầu.",
]
const first = w(1, "처음", "cheoeum", "first time", "lần đầu")
const arrived = w(2, "왔어요", "wasseoyo", "came", "đã đến")
const from = w(3, "에서", "eseo", "from", "từ")
const at = w(3, "에", "e", "in", "ở")
const what = w(1, "뭐", "mwo", "what", "gì")
const mwol = w(1, "뭘", "mwol", "what", "gì")
const listen = w(2, "들어요", "deureoyo", "listen", "nghe")
const food = w(1, "음식", "eumsik", "food", "đồ ăn")
const well = w(4, "잘", "jal", "well", "tốt")
const eat = w(2, "먹어요", "meogeoyo", "eat", "ăn")
const more = w(3, "더", "deo", "more", "hơn")
const copula = (long: boolean) =>
  long ? w(2, "이에요", "ieyo", "am / is", "là") : w(2, "예요", "yeyo", "am / is", "là")

function describe(id: string, line: Line, log: Log): CoursePhrase | undefined {
  const s = (
    prompt: Pair,
    parts: Part[],
    en: Segment[],
    vi: Segment[],
    pick?: CoursePhrase["pick"],
    tip?: Pair,
    teach?: number[],
  ): CoursePhrase => ({
    id,
    line,
    prompt,
    parts,
    meaning: [en, vi],
    pick,
    tip,
    teach: teach ?? parts.map((_, n) => n),
  })
  function noun(slot: Slot): Part {
    const c = selected(slot, log)
    return { ink: 1, sound: wordLine(slot, c), gloss: [c.en, c.vi] }
  }
  switch (id) {
    case "1-8":
      return s(
        ["Say hello", "Chào hỏi"],
        [hello],
        [[0, "Hello! (polite)"]],
        [[0, "Xin chào! (lịch sự)"]],
      )
    case "1-10":
    case "1-9":
    case "5-9":
    case "6-9": {
      const slot = id === "5-9" ? "role" : "name"
      const c = selected(slot, log)
      const intro = id === "6-9"
      const end =
        id === "1-10"
          ? w(2, "입니다", "imnida", "am (formal)", "là (trang trọng)")
          : copula(ending(c.ko) === "이에요")
      const en: Segment[] = [
        [0, "I"],
        [2, "am"],
        [1, c.en + "."],
      ]
      const vi: Segment[] = [
        [0, intro ? "tôi" : "Tôi"],
        [2, "là"],
        [1, c.vi + "."],
      ]
      if (intro) {
        en.unshift([3, "Yes,"])
        vi.unshift([3, "Vâng,"])
      }
      return s(
        slot === "role"
          ? ["Say what you do", "Nói nghề của bạn"]
          : ["Introduce yourself", "Giới thiệu tên bạn"],
        [...(intro ? [yes] : []), i, noun(slot), end],
        en,
        vi,
        slot,
        slot === "role"
          ? ["Put your job in the middle.", "Đặt nghề nghiệp vào giữa."]
          : ["Put your name in the middle.", "Đặt tên bạn vào giữa."],
        intro ? [0, 1, 3, 2] : [0, 2, 1],
      )
    }
    case "1-5":
      return s(
        ["Ask their name", "Hỏi tên người đối diện"],
        question,
        [
          [2, "May I ask"],
          [0, "your name?"],
        ],
        [
          [2, "Cho tôi hỏi"],
          [0, "tên bạn"],
          [2, "được không ạ?"],
        ],
        undefined,
        askTip,
      )
    case "2-0":
      return s(
        ["Ask if it’s their first visit", "Hỏi xem đây có phải lần đầu"],
        [first, w(2, "오셨어요", "osyeosseoyo", "came (respectful)", "đã đến (kính ngữ)")],
        [
          [2, "Is this"],
          [1, "your first"],
          [2, "visit?"],
        ],
        [
          [1, "Lần đầu"],
          [2, "bạn đến đây à?"],
        ],
      )
    case "2-1":
    case "2-2":
    case "2-9": {
      const again = line[0] === "2-2"
      return s(
        ["Say how many times you’ve been", "Cho biết bạn đến lần thứ mấy"],
        again
          ? [no, w(1, "두 번째", "du beonjjae", "second time", "lần thứ hai"), copula(false)]
          : [yes, first, copula(true)],
        [
          [3, again ? "No," : "Yes,"],
          [2, "it’s"],
          [1, again ? "my second time." : "my first time."],
        ],
        [
          [3, again ? "Không," : "Vâng,"],
          [2, "đây là"],
          [1, again ? "lần thứ hai." : "lần đầu."],
        ],
        "visit",
      )
    }
    case "2-5":
      return s(
        ["Ask for a seat", "Xin phép ngồi"],
        [
          w(0, "여기", "yeogi", "here", "ở đây"),
          w(1, "앉아도", "anjado", "if I sit", "nếu tôi ngồi"),
          w(2, "돼요", "dwaeyo", "is it OK?", "được không?"),
        ],
        [
          [2, "May I"],
          [1, "sit"],
          [0, "here?"],
        ],
        [
          [1, "Tôi ngồi"],
          [0, "ở đây"],
          [2, "được không ạ?"],
        ],
        undefined,
        ["Put the place first.", "Đặt địa điểm lên đầu."],
      )
    case "3-0":
      return s(
        ["Ask which country", "Hỏi người kia đến từ nước nào"],
        [
          w(0, "어느", "eoneu", "which", "nào"),
          w(1, "나라", "nara", "country", "nước"),
          from,
          arrived,
        ],
        [
          [0, "Which"],
          [1, "country"],
          [2, "are you"],
          [3, "from?"],
        ],
        [
          [2, "Bạn đến"],
          [3, "từ"],
          [1, "nước"],
          [0, "nào?"],
        ],
        undefined,
        ["Attach 에서 to the country.", "Gắn 에서 sau tên nước."],
      )
    case "3-9": {
      const c = selected("country", log)
      return s(
        ["Say where you’re from", "Nói bạn đến từ đâu"],
        [noun("country"), from, arrived],
        [
          [2, "I come"],
          [3, "from"],
          [1, c.en + "."],
        ],
        [
          [2, "Tôi đến"],
          [3, "từ"],
          [1, c.vi + "."],
        ],
        "country",
        ["Country first, then 에서.", "Đặt tên nước trước 에서."],
      )
    }
    case "3-5":
      return s(
        ["Ask about their hometown", "Hỏi quê quán"],
        [
          w(0, "고향이", "gohyangi", "hometown + 이", "quê + 이"),
          w(1, "어디", "eodi", "where", "ở đâu"),
          copula(false),
        ],
        [
          [1, "Where"],
          [2, "is"],
          [0, "your hometown?"],
        ],
        [
          [0, "Quê bạn"],
          [2, "là"],
          [1, "ở đâu?"],
        ],
      )
    case "4-0":
      return s(
        ["Ask where they live", "Hỏi nơi ở"],
        [
          w(0, "어디에", "eodie", "where · 에 marks a place", "ở đâu · 에 chỉ nơi chốn"),
          w(2, "살아요", "sarayo", "live", "sống"),
        ],
        [
          [0, "Where"],
          [2, "do you live?"],
        ],
        [
          [2, "Bạn sống"],
          [0, "ở đâu?"],
        ],
      )
    case "4-9": {
      const c = selected("city", log)
      return s(
        ["Say where you live", "Nói nơi bạn sống"],
        [noun("city"), at, w(2, "살아요", "sarayo", "live", "sống")],
        [
          [2, "I live"],
          [3, "in"],
          [1, c.en + "."],
        ],
        [
          [2, "Tôi sống"],
          [3, "ở"],
          [1, c.vi + "."],
        ],
        "city",
        ["Place + 에, then “live”.", "Địa điểm + 에, rồi đến “sống”."],
      )
    }
    case "4-5":
      return s(
        ["Ask if they live nearby", "Hỏi xem họ sống gần đây không"],
        [
          w(0, "이", "i", "this", "này"),
          w(1, "근처에", "geuncheoe", "near", "gần"),
          w(2, "사세요", "saseyo", "live (respectful)", "sống (kính ngữ)"),
        ],
        [
          [2, "Do you live"],
          [1, "near"],
          [0, "here?"],
        ],
        [
          [2, "Bạn sống"],
          [1, "gần"],
          [0, "đây"],
          [2, "à?"],
        ],
      )
    case "5-0":
      return s(
        ["Ask about work", "Hỏi nghề nghiệp"],
        [
          w(0, "무슨", "museun", "what kind of", "loại gì"),
          w(1, "일", "il", "work", "việc"),
          w(2, "하세요", "haseyo", "do (respectful)", "làm (kính ngữ)"),
        ],
        [
          [0, "What"],
          [1, "work"],
          [2, "do you do?"],
        ],
        [
          [2, "Bạn làm"],
          [1, "việc"],
          [0, "gì?"],
        ],
      )
    case "5-5":
      return s(
        ["Ask where they work", "Hỏi nơi làm việc"],
        [
          w(0, "어디", "eodi", "where", "đâu"),
          w(0, "에서", "eseo", "at (a place)", "ở (nơi làm việc)"),
          w(2, "일하세요", "ilhaseyo", "work (respectful)", "làm việc (kính ngữ)"),
        ],
        [
          [0, "Where"],
          [2, "do you work?"],
        ],
        [
          [2, "Bạn làm việc"],
          [0, "ở đâu?"],
        ],
        undefined,
        ["어디 + 에서 is “where” for an action.", "어디 + 에서 hỏi nơi diễn ra hành động."],
      )
    case "6-8":
      return s(
        ["Greet them and ask their name", "Chào và hỏi tên"],
        [{ ...hello, ink: 3 }, ...question],
        [
          [3, "Hello!"],
          [2, "May I ask"],
          [0, "your name?"],
        ],
        [
          [3, "Xin chào!"],
          [2, "Cho tôi hỏi"],
          [0, "tên bạn"],
          [2, "được không ạ?"],
        ],
      )
    case "6-5":
      return s(
        ["Ask where they’re from", "Hỏi họ đến từ đâu"],
        [
          w(0, "어디", "eodi", "where", "đâu"),
          from,
          w(2, "오셨어요", "osyeosseoyo", "came (respectful)", "đã đến (kính ngữ)"),
        ],
        [
          [0, "Where"],
          [2, "are you"],
          [3, "from?"],
        ],
        [
          [2, "Bạn đến"],
          [3, "từ"],
          [0, "đâu ạ?"],
        ],
      )
    case "7-9": {
      const c = selected("favorite", log)
      return s(
        ["Say what you like", "Nói điều bạn thích"],
        [i, noun("favorite"), like],
        [
          [0, "I"],
          [2, "like"],
          [1, c.en + "."],
        ],
        [
          [0, "Tôi"],
          [2, "thích"],
          [1, c.vi + "."],
        ],
        "favorite",
        ["Put what you like in the middle.", "Đặt thứ bạn thích vào giữa."],
        [0, 2, 1],
      )
    }
    case "7-8":
      return s(
        ["Ask what they like", "Hỏi họ thích gì"],
        [mwol, like],
        [
          [1, "What"],
          [2, "do you like?"],
        ],
        [
          [2, "Bạn thích"],
          [1, "gì?"],
        ],
      )
    case "7-10":
      return s(
        ["Ask for one more favorite", "Hỏi họ còn thích gì"],
        [w(3, "또", "tto", "also / else", "còn / nữa"), mwol, like],
        [
          [1, "What"],
          [3, "else"],
          [2, "do you like?"],
        ],
        [
          [2, "Bạn"],
          [3, "còn"],
          [2, "thích"],
          [1, "gì"],
          [3, "nữa?"],
        ],
        undefined,
        ["Start with 또 to ask for more.", "Thêm 또 vào đầu để hỏi thêm."],
      )
    case "8-0":
      return s(
        ["Ask about music", "Hỏi về nghe nhạc"],
        [
          w(1, "음악을", "eumageul", "music · 을 marks the object", "nhạc · 을 chỉ tân ngữ"),
          w(3, "자주", "jaju", "often", "thường xuyên"),
          listen,
        ],
        [
          [2, "Do you listen to"],
          [1, "music"],
          [3, "often?"],
        ],
        [
          [2, "Bạn có"],
          [3, "thường"],
          [2, "nghe"],
          [1, "nhạc"],
          [2, "không?"],
        ],
      )
    case "8-1":
      return s(
        ["Say how often you listen", "Nói bạn nghe thường xuyên thế nào"],
        [yes, w(1, "매일", "maeil", "every day", "mỗi ngày"), listen],
        [
          [3, "Yes,"],
          [2, "I listen"],
          [1, "every day."],
        ],
        [
          [3, "Có,"],
          [2, "tôi nghe"],
          [1, "mỗi ngày."],
        ],
        "reply",
      )
    case "8-2":
      return s(
        ["Say how often you listen", "Nói bạn nghe thường xuyên thế nào"],
        [w(1, "가끔", "gakkeum", "sometimes", "thỉnh thoảng"), listen],
        [
          [2, "I listen"],
          [1, "sometimes."],
        ],
        [
          [1, "Thỉnh thoảng"],
          [2, "tôi nghe."],
        ],
        "reply",
      )
    case "8-5":
      return s(
        ["Ask which songs they like", "Hỏi họ thích bài hát kiểu nào"],
        [
          w(0, "어떤", "eotteon", "what kind of", "kiểu nào"),
          w(1, "노래를", "noraereul", "song + 를", "bài hát + 를"),
          like,
        ],
        [
          [0, "What kind of"],
          [1, "songs"],
          [2, "do you like?"],
        ],
        [
          [2, "Bạn thích"],
          [1, "bài hát"],
          [0, "kiểu nào?"],
        ],
      )
    case "9-0":
      return s(
        ["Ask about TV dramas", "Hỏi về phim truyền hình"],
        [w(1, "드라마", "deurama", "TV dramas", "phim truyền hình"), like],
        [
          [2, "Do you like"],
          [1, "TV dramas?"],
        ],
        [
          [2, "Bạn thích"],
          [1, "phim truyền hình"],
          [2, "không?"],
        ],
      )
    case "9-1":
      return s(
        ["Say what you prefer", "Nói bạn thích gì"],
        [yes, w(1, "정말", "jeongmal", "really", "rất"), like],
        [
          [3, "Yes,"],
          [2, "I"],
          [1, "really"],
          [2, "like them!"],
        ],
        [
          [3, "Có,"],
          [2, "tôi"],
          [1, "rất"],
          [2, "thích!"],
        ],
        "reply",
      )
    case "9-2":
      return s(
        ["Say what you prefer", "Nói bạn thích gì"],
        [w(1, "영화를", "yeonghwareul", "movies + 를", "phim điện ảnh + 를"), more, like],
        [
          [2, "I like"],
          [1, "movies"],
          [3, "more."],
        ],
        [
          [2, "Tôi thích"],
          [1, "phim điện ảnh"],
          [3, "hơn."],
        ],
        "reply",
      )
    case "9-5":
      return s(
        ["Ask what they’re watching", "Hỏi dạo này họ xem gì"],
        [
          w(3, "요즘", "yojeum", "these days", "dạo này"),
          what,
          w(2, "봐요", "bwayo", "watch", "xem"),
        ],
        [
          [1, "What"],
          [2, "are you watching"],
          [3, "these days?"],
        ],
        [
          [3, "Dạo này"],
          [2, "bạn xem"],
          [1, "gì?"],
        ],
      )
    case "10-0":
      return s(
        ["Ask about a hobby", "Hỏi sở thích"],
        [w(0, "취미가", "chwimiga", "hobby + 가", "sở thích + 가"), what, copula(false)],
        [
          [1, "What"],
          [2, "is"],
          [0, "your hobby?"],
        ],
        [
          [0, "Sở thích của bạn"],
          [2, "là"],
          [1, "gì?"],
        ],
      )
    case "10-1":
      return s(
        ["Share a hobby", "Kể về sở thích"],
        [
          w(0, "제", "je", "my", "của tôi"),
          w(3, "취미는", "chwimineun", "hobby + 는", "sở thích + 는"),
          w(1, "사진", "sajin", "photos", "ảnh"),
          w(4, "찍기", "jjikgi", "taking (a photo)", "chụp"),
          copula(false),
        ],
        [
          [0, "My"],
          [3, "hobby"],
          [2, "is"],
          [4, "taking"],
          [1, "photos."],
        ],
        [
          [3, "Sở thích"],
          [0, "của tôi"],
          [2, "là"],
          [4, "chụp"],
          [1, "ảnh."],
        ],
        "reply",
        ["사진 goes before 찍기.", "Đặt 사진 trước 찍기."],
      )
    case "10-2":
      return s(
        ["Share a hobby", "Kể về sở thích"],
        [
          i,
          w(1, "책", "chaek", "books", "sách"),
          w(3, "읽는 걸", "ingneun geol", "reading (as an activity)", "việc đọc"),
          like,
        ],
        [
          [0, "I"],
          [2, "like"],
          [3, "reading"],
          [1, "books."],
        ],
        [
          [0, "Tôi"],
          [2, "thích"],
          [3, "đọc"],
          [1, "sách."],
        ],
        "reply",
      )
    case "10-5":
      return s(
        ["Ask about free time", "Hỏi về thời gian rảnh"],
        [
          w(0, "시간이", "sigani", "time + 이", "thời gian + 이"),
          w(3, "나면", "namyeon", "when available", "khi có"),
          what,
          w(2, "해요", "haeyo", "do", "làm"),
        ],
        [
          [1, "What"],
          [2, "do you do"],
          [3, "when you have"],
          [0, "time?"],
        ],
        [
          [3, "Khi có"],
          [0, "thời gian,"],
          [2, "bạn làm"],
          [1, "gì?"],
        ],
      )
    case "11-0":
      return s(
        ["Ask about spicy food", "Hỏi xem họ ăn cay được không"],
        [w(0, "매운", "maeun", "spicy", "cay"), food, well, eat],
        [
          [4, "Can"],
          [2, "you handle"],
          [0, "spicy"],
          [1, "food?"],
        ],
        [
          [2, "Bạn ăn"],
          [1, "đồ"],
          [0, "cay"],
          [4, "được không?"],
        ],
        undefined,
        ["Put “spicy” before “food”.", "Đặt “cay” trước “đồ ăn”."],
      )
    case "11-1":
      return s(
        ["Say if you can handle it", "Nói bạn ăn cay được không"],
        [yes, well, eat],
        [
          [3, "Yes,"],
          [4, "I can"],
          [2, "handle it."],
        ],
        [
          [3, "Có,"],
          [2, "tôi ăn"],
          [4, "được."],
        ],
        "reply",
      )
    case "11-2":
      return s(
        ["Say if you can handle it", "Nói bạn ăn cay được không"],
        [no, well, w(0, "못", "mot", "cannot", "không thể"), eat],
        [
          [3, "No,"],
          [0, "I can’t"],
          [2, "handle it"],
          [4, "very well."],
        ],
        [
          [3, "Không,"],
          [0, "tôi không"],
          [2, "ăn cay"],
          [4, "giỏi lắm."],
        ],
        "reply",
      )
    case "11-5":
      return s(
        ["Ask about sweet food", "Hỏi về đồ ngọt"],
        [
          w(0, "단", "dan", "sweet", "ngọt"),
          w(1, "음식은", "eumsigeun", "food + 은", "đồ ăn + 은"),
          like,
        ],
        [
          [2, "Do you like"],
          [0, "sweet"],
          [1, "food?"],
        ],
        [
          [2, "Bạn thích"],
          [1, "đồ"],
          [0, "ngọt"],
          [2, "không?"],
        ],
      )
    case "12-0":
      return s(
        ["Greet them and ask about sports", "Chào và hỏi về thể thao"],
        [
          hello,
          w(1, "운동", "undong", "sports / exercise", "thể thao"),
          w(2, "좋아하세요", "joahaseyo", "like (respectful)", "thích (kính ngữ)"),
        ],
        [
          [0, "Hello!"],
          [2, "Do you like"],
          [1, "sports?"],
        ],
        [
          [0, "Xin chào!"],
          [2, "Bạn thích"],
          [1, "thể thao"],
          [2, "không?"],
        ],
      )
    case "12-1":
      return s(
        ["Share your preference", "Nói bạn thích gì"],
        [yes, w(1, "축구를", "chukgureul", "soccer + 를", "bóng đá + 를"), like],
        [
          [3, "Yes,"],
          [2, "I like"],
          [1, "soccer."],
        ],
        [
          [3, "Có,"],
          [2, "tôi thích"],
          [1, "bóng đá."],
        ],
        "reply",
      )
    case "12-2":
      return s(
        ["Share your preference", "Nói bạn thích gì"],
        [i, w(1, "음악을", "eumageul", "music + 을", "âm nhạc + 을"), more, like],
        [
          [0, "I"],
          [2, "like"],
          [1, "music"],
          [3, "more."],
        ],
        [
          [0, "Tôi"],
          [2, "thích"],
          [1, "âm nhạc"],
          [3, "hơn."],
        ],
        "reply",
      )
    case "12-5":
      return s(
        ["Ask about weekends", "Hỏi về cuối tuần"],
        [
          w(0, "주말에는", "jumareneun", "on weekends", "vào cuối tuần"),
          what,
          w(2, "하세요", "haseyo", "do (respectful)", "làm (kính ngữ)"),
        ],
        [
          [1, "What"],
          [2, "do you do"],
          [0, "on weekends?"],
        ],
        [
          [0, "Cuối tuần"],
          [2, "bạn làm"],
          [1, "gì?"],
        ],
      )
  }
}

export function greetingLesson(day: number, log: Log): CoursePhrase[] {
  if (!isGuided(day)) return []
  return lessonIds(days[day - 1], log, true).map((id) => describe(id, cardLine(id, log), log)!)
}

// Reuse the same alignments on review and in the speaking studio. A saved
// example can have a different ID from its sound.
export function explainGreeting(line: Line, log: Log, id = line[0]) {
  if (isGuided(Number(id.split("-")[0]))) {
    const direct = describe(id, line, log)
    if (direct) return direct
  }
  if (!line[0].startsWith("g-") && !line[0].startsWith("local-")) return
  for (const id of ["1-9", "1-10", "3-9", "4-9", "5-9", "6-9", "7-9"]) {
    if (normalize(cardLine(id, log)[1]) === normalize(line[1])) return describe(id, line, log)
  }
}
