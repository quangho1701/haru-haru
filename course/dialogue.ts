import { days, extra, asName, normalize, type Day, type Line } from "./model"

/* A small on-device retrieval model. The vocabulary uses KLUE WordPiece.
   The stored weights are per-token int8 rows plus their float32 scales.
   No user utterance is sent to a text generation endpoint. */
export type Vectors = { ids: Map<string, number>; scales: Float32Array; weights: Int8Array }
let brain: Vectors | undefined
let request: Promise<boolean> | undefined
const width = 128
const memo = new Map<string, Float32Array>()
export function useWeights(tokens: string[], bin: ArrayBuffer) {
  if (tokens.length !== 32000 || bin.byteLength !== tokens.length * (4 + width))
    throw Error("Invalid vocabulary")
  brain = {
    ids: new Map(tokens.map((word, i) => [word, i])),
    scales: new Float32Array(bin, 0, tokens.length),
    weights: new Int8Array(bin, 4 * tokens.length),
  }
  memo.clear()
}
export async function loadModel(): Promise<boolean> {
  if (brain) return true
  if (!request)
    request = Promise.all(
      ["/brain/tokens.json", "/brain/ko-128.bin"].map((p) => fetch(p, { cache: "force-cache" })),
    )
      .then(async ([t, b]) => {
        if (!t.ok || !b.ok) throw Error("Model unavailable")
        useWeights(await t.json(), await b.arrayBuffer())
        return true
      })
      .catch(() => {
        request = undefined
        return false
      })
  return request
}
function vector(text: string): Float32Array | undefined {
  if (!brain) return
  if (memo.has(text)) return memo.get(text)
  const { ids, weights, scales } = brain
  const out = new Float32Array(width)
  const words = text.normalize("NFC").match(/[가-힣a-zA-Z0-9]+/g) ?? []
  for (const word of words) {
    let start = 0
    while (start < word.length) {
      let end = Math.min(start + 18, word.length)
      let token: number | undefined
      while (end > start) {
        token = ids.get((start ? "##" : "") + word.slice(start, end))
        if (token !== undefined) break
        end--
      }
      if (token === undefined) {
        start++
        continue
      }
      for (let j = 0; j < width; j++) out[j] += weights[token * width + j] * scales[token]
      start = end
    }
  }
  const n = Math.sqrt(out.reduce((a, b) => a + b * b, 0))
  if (n === 0) return
  for (let j = 0; j < width; j++) out[j] /= n
  if (memo.size < 2400) memo.set(text, out)
  return out
}
export function similarity(a: string, b: string) {
  const x = vector(a),
    y = vector(b)
  if (!x || !y) return 0
  let sum = 0
  for (let j = 0; j < width; j++) sum += x[j] * y[j]
  return Math.max(0, sum)
}
function overlap(a: string, b: string, n: number) {
  if (!a || !b || Math.min(a.length, b.length) < n) return 0
  const tokens = new Map<string, number>()
  for (let i = 0; i <= a.length - n; i++) {
    const v = a.slice(i, i + n)
    tokens.set(v, 1 + (tokens.get(v) || 0))
  }
  let same = 0
  for (let i = 0; i <= b.length - n; i++) {
    const v = b.slice(i, i + n)
    if (tokens.get(v)) {
      same++
      tokens.set(v, tokens.get(v)! - 1)
    }
  }
  return (2 * same) / (a.length + b.length + 2 - 2 * n)
}
const plain = (s: string) =>
  normalize(s)
    .replace(/^(안녕하세요|저는|제가|저도)/, "")
    .replace(
      /(인가요|할까요|이에요|예요|해요|세요|[ㄹ을]까요|있어요|입니다|어요|아요|이요|요)$/,
      "",
    )
function score(a: string, b: string) {
  const x = normalize(a),
    y = normalize(b)
  if (x === y) return 1
  const f = plain(a),
    g = plain(b)
  const literal = 0.35 * overlap(x, y, 1) + 0.65 * overlap(x, y, 2)
  const stems = f === g && f?.length >= 2 ? 0.95 : 0.4 * overlap(f, g, 1) + 0.6 * overlap(f, g, 2)
  const lexical = Math.max(literal, stems)
  const sem = similarity(a, b)
  return Math.max(lexical * 0.95, 0.67 * sem + 0.33 * lexical)
}
type Pair = { ask: string; reply: Line }
const simple: Record<string, string[]> = {
  you: [
    "안녕하세요! 이름이 뭐예요?",
    "이름이 뭐예요?",
    "이름이 어떻게 되세요?",
    "성함이 어떻게 되세요?",
    "이름은요?",
    "하루 씨 맞아요?",
    "이름을 알려 주세요",
    "반가워요. 저는 민주예요. 그쪽은요?",
    "이름이 뭐에요?",
    "이름이 뭔가요?",
    "이름을 가르쳐 주세요",
    "누구세요?",
    "제 이름은 서연이에요. 이름이 뭐예요?",
  ],
  coffee: [
    "커피 좋아해요?",
    "커피를 자주 마셔요?",
    "커피 좋아하세요?",
    "카페에서 주로 뭘 마셔요?",
    "아침에 뭘 마셔요?",
  ],
  tea: ["커피랑 차 중에 뭐가 좋아요?", "차 좋아하세요?", "차를 좋아해요?", "뭐 마실래요?"],
  lunch: [
    "밥 먹었어요?",
    "점심 먹었어요?",
    "뭐 먹었어요?",
    "점심으로 뭐 드셨어요?",
    "오늘 점심 뭐 먹었어요?",
    "식사하셨어요?",
  ],
  dinner: ["저녁에는 뭐 먹었어요?", "오늘 저녁 뭐 드셨어요?", "저녁은 먹었어요?"],
  breakfast: ["아침에 뭐 먹었어요?", "아침 식사 하셨어요?", "아침밥 먹었어요?"],
  birth: ["어디에서 태어났어요?", "한국에서 태어났어요?", "태어난 곳이 어디예요?"],
  whereLive: [
    "어디 사세요?",
    "어디에 살고 있어요?",
    "서울에 사세요?",
    "지금 어디 살아요?",
    "어디 살아요?",
  ],
  whereKorea: [
    "한국에서 어디 가고 싶어요?",
    "한국에 가면 어디에 가고 싶어요?",
    "한국 어디에 가 보고 싶어요?",
  ],
  travel: ["여행 좋아해요?", "여행 좋아하세요?", "여행하는 거 좋아해요?"],
  future: ["내일 뭐 해요?", "내일 뭐 할 거예요?", "내일 계획 있어요?", "내일 무슨 일을 하세요?"],
  past: ["어제 뭐 했어요?", "어제는 뭐 했어요?", "어제 어떻게 보냈어요?"],
  weekend: [
    "이번 주말에 뭐 할 거예요?",
    "이번 주말에 뭐 하세요?",
    "주말 계획이 뭐예요?",
    "주말에 뭐 할 거예요?",
  ],
  weekendpast: ["주말에 뭐 했어요?", "지난 주말에 뭐 했어요?", "지난 주말 어땠어요?"],
  language: [
    "한국말 할 수 있어요?",
    "한국말을 잘해요?",
    "한국어를 잘하세요?",
    "한국어 할 줄 알아요?",
    "한국어 할 수 있어요?",
    "한국어로 할까요?",
  ],
  another: [
    "영어 할 줄 알아요?",
    "영어도 하세요?",
    "다른 언어도 할 수 있어요?",
    "영어 할 수 있어요?",
  ],
  teacher: [
    "한국어 좀 가르쳐 주세요",
    "한국어를 가르쳐 줄 수 있어요?",
    "한국어를 같이 연습해요",
    "제가 한국어를 배우는 걸 도와주세요",
  ],
  howlong: [
    "한국어 공부한 지 얼마나 됐어요?",
    "한국어 얼마나 배웠어요?",
    "언제부터 한국어를 배웠어요?",
  ],
  whyKo: ["왜 한국어를 배워요?", "한국어를 왜 공부해요?", "한국어 공부를 시작한 이유가 뭐예요?"],
  hard: ["한국어가 어려워요?", "한국어 공부가 어려워요?", "한국말이 어려워요?"],
  picture: ["사진 찍는 걸 좋아해요?", "사진 좋아해요?"],
  animals: ["어떤 동물을 좋아해요?", "제일 좋아하는 동물이 뭐예요?", "토끼를 좋아해요?"],
  color: [
    "무슨 색을 좋아하세요?",
    "가장 좋아하는 색이 뭐예요?",
    "어떤 색을 좋아해요?",
    "무슨 색 좋아해요?",
  ],
  foodK: ["한식 좋아해요?", "한국 음식 좋아해요?", "비빔밥 좋아해요?", "어떤 한식을 자주 먹어요?"],
  kimchi: ["김치 먹어요?", "김치 좋아해요?", "김치도 좋아하세요?"],
  fruit: ["과일 좋아해요?", "과일을 좋아하세요?"],
  music: ["음악 좋아하세요?", "음악을 좋아해요?", "노래 자주 들어요?"],
  sport: [
    "무슨 운동 좋아하세요?",
    "어떤 운동을 좋아해요?",
    "운동 중에 뭐가 제일 좋아요?",
    "수영 좋아해요?",
  ],
  drama: ["드라마 자주 봐요?", "한국 드라마 좋아해요?", "한국 드라마 봐요?", "요즘 드라마 보세요?"],
  cinema: ["어떤 영화를 좋아해요?", "영화 좋아해요?", "무슨 영화 좋아하세요?", "코미디 좋아해요?"],
  season: [
    "제일 좋아하는 계절이 뭐예요?",
    "어느 계절을 좋아해요?",
    "봄 좋아해요?",
    "무슨 계절을 좋아하세요?",
  ],
  day: ["오늘 하루 어땠어요?", "오늘 어떻게 지냈어요?", "오늘은 어땠어요?", "오늘 어땠어요?"],
  sleep: ["몇 시에 자요?", "보통 언제 자요?", "언제 잠을 자요?"],
  friend: [
    "친구가 될까요?",
    "저랑 친구 할래요?",
    "우리 친구 해요",
    "같이 이야기해요",
    "자주 이야기할까요?",
  ],
  age: ["몇 살이에요?", "나이가 어떻게 되세요?", "몇 살이세요?"],
  work: ["어디에서 공부해요?", "학교에 다녀요?", "학생이세요?", "어느 학교에 다녀요?"],
  family: ["가족은 누구누구 있어요?", "가족은 어떻게 돼요?", "가족 구성이 어떻게 돼요?"],
  well: ["잘 들려요?", "제 목소리가 들리세요?", "제 말 들려요?"],
  fine: ["잘 지내요?", "잘 지냈어요?", "어떻게 지내세요?", "요즘 잘 지내세요?", "어떻게 지내요?"],
  happy: ["기분이 어때요?", "오늘 기분 어때요?", "행복해요?"],
  weather2: ["날씨가 어때요?", "오늘 날씨 어때요?", "밖에 추워요?"],
  rice: ["배고파요?", "점심에 뭐 먹고 싶어요?", "뭐 먹을래요?", "뭐 드실래요?"],
  peach: ["어떤 과일 좋아해요?", "좋아하는 과일은 뭐예요?"],
  noodle: [
    "무슨 음식 좋아해요?",
    "제일 좋아하는 음식이 뭐예요?",
    "어떤 음식이 좋아요?",
    "맛있는 음식 추천해 주세요",
  ],
  movie: [
    "취미가 뭔가요?",
    "취미가 뭐예요?",
    "취미는 뭐예요?",
    "뭐 하는 걸 좋아해요?",
    "주말마다 뭐 해요?",
  ],
  song: ["어떤 음악을 자주 들어요?", "한국 음악 좋아해요?", "좋아하는 노래 있어요?"],
  country: [
    "어느 나라에서 왔어요?",
    "어느 나라에서 오셨어요?",
    "어느 나라 사람이에요?",
    "어느 나라 분이세요?",
  ],
  seoul: ["어디서 왔어요?", "어디에서 오셨어요?", "고향이 어디예요?", "어디 출신이세요?"],
  school: ["직업이 뭐예요?", "무슨 일 하세요?", "혹시 학생이세요?"],
  home: ["지금 어디예요?", "어디에 있어요?", "지금 어디에 계세요?"],
  book: ["지금 뭐해요?", "뭐 하고 있어요?", "지금 뭐 하세요?"],
  learn: ["한국어 할 줄 알아요?", "한국어 할 수 있어요?", "같이 연습할까요?"],
  time: ["언제 일어나요?", "몇 시에 일어나요?", "보통 몇 시에 일어나세요?"],
  enjoy: ["재미있어요?", "한국어가 재미있어요?"],
}
const questions: Pair[] = [
  ...Object.entries(simple).flatMap(([k, qs]) => qs.map((ask) => ({ ask, reply: extra[k] }))),
  ...days.flatMap((d) => [
    { ask: d.lines[0][1], reply: d.lines[1] },
    { ask: d.lines[5][1], reply: d.lines[6] },
  ]),
]
export function retrieve(text: string, d: Day) {
  let top = { value: 0, line: extra.idk, source: "" }
  const candidates = [
    { ask: d.lines[5][1], reply: d.lines[6] },
    { ask: d.lines[0][1], reply: d.lines[1] },
    ...questions,
  ]
  for (const [i, q] of candidates.entries()) {
    const rank = score(text, q.ask)
    const value = rank + (i < 2 && rank > 0.37 ? 0.1 : 0)
    if (value > top.value) {
      top = { value, line: q.reply, source: q.ask }
      if (rank === 1) break
    }
  }
  return top
}
export type Phase = "answer" | "ask" | "done" | "switch" | "react" | "respond" | "free"
export type Match = {
  reply: Line
  phase: Phase
  tip?: string
  again?: boolean
  slow?: boolean
  echo?: Line
}
type Options = { last?: Line; alternate?: boolean; own?: Line }
// In a role swap the learner opens, reacts, and finally answers the follow-up.
export function expectedTurns(d: Day, phase: Phase, alternate = false) {
  const [q, a, b, r, s, ask, back] = d.lines
  return phase === "answer"
    ? [a, b]
    : phase === "switch"
      ? [q]
      : phase === "react"
        ? [alternate ? s : r]
        : phase === "respond"
          ? [back]
          : [ask]
}
const question = (s: string) =>
  /(\?|？)\s*$/.test(s) ||
  /(나요|까요|가요|뭐예요|어디예요|세요|신가요|습니까|지요|어때요|할래요|예요|줘요|주실래요)$/.test(
    normalize(s),
  ) ||
  /(누구|얼마|어떤|무슨|언제|몇시|어떻게|왜|어느|뭐|어디)/.test(normalize(s))
const negative = (s: string) =>
  /아니[요오]|싫|못[가하해먹들봐]|안[돼되먹가해좋]|없[어는]|아직|힘들|어려[워우]/.test(normalize(s))
function introduction(text: string, phase: Phase, own?: Line): Match | undefined {
  if (/[?？]/.test(text)) return
  const raw = normalize(text)
  const name = raw
    .replace(/^(안녕하세요|안녕하십니까)/, "")
    .replace(/^(제이름은|제이름이|저는|제가|전)/, "")
  const full = name.match(
    /^([가-힣]{1,16}?)(이예요|이에요|예요|에요|입니다|이라고해요|라고해요|이라고합니다|라고합니다|이요)$/,
  )
  const warm = phase === "answer"
  const nameOnly =
    !full &&
    (/^[가-힣]{2,5}$/.test(name) ||
      (!!own && (asName(name) === own[1] || "저는 " + name + "입니다." === own[1]))) &&
    !negative(name) &&
    !/(요|다|해|어|까|야|네요|한글|아니|안녕|이름|진짜|몰라|괜찮|좋아|먹어|공부|뭐|어디|누구|잘가)/.test(
      name,
    )
  if (!full && !nameOnly) return
  const value = full?.[1] ?? name
  if (/뭐|이름|누구|어디|언제|몇살|뭔가|몰라|아니|맞아/.test(value)) return
  const model = asName(value)
  const copula = full?.[2] || ""
  const needsEnding =
    !!full && /^(예요|에요|이예요|이에요)$/.test(copula) && normalize(model) !== "저는" + name
  const tip = nameOnly
    ? "Try the whole introduction next time. " + model
    : needsEnding
      ? "One small change. " + model + " Use 이에요 after a final consonant and 예요 after a vowel."
      : undefined
  return { reply: warm ? extra.glad : extra.meet, phase: warm ? "ask" : "done", tip }
}
export function respond(input: string, d: Day, phase: Phase, options: Options = {}): Match {
  const text = input.slice(0, 240).trim()
  const raw = normalize(text)
  const [q, a, b, r, s, ask, back] = d.lines
  const free = phase === "free" || phase === "done"
  const modelLine = expectedTurns(d, phase, options.alternate)[0]
  const peer = options.alternate ? b : a
  const current =
    options.last ??
    (phase === "answer"
      ? q
      : phase === "switch"
        ? extra.start
        : phase === "react"
          ? peer
          : phase === "respond"
            ? ask
            : extra.ask)
  const direct = (l: Line) => !!raw && (normalize(l[1]) === raw || normalize(l[3]) === raw)
  if (phase === "answer" && (direct(a) || direct(b)))
    return { reply: direct(a) ? r : s, phase: "ask", echo: direct(a) ? a : b }
  if (phase === "answer" && options.own && direct(options.own))
    return {
      reply: d.n === 1 || d.n === 6 ? extra.glad : extra.noted,
      phase: "ask",
      echo: options.own,
    }
  if (!free && phase !== "answer" && direct(modelLine)) {
    if (phase === "switch") return { reply: peer, phase: "react", echo: q }
    if (phase === "react") return { reply: ask, phase: "respond", echo: modelLine }
    if (phase === "respond") return { reply: extra.greatjob, phase: "done", echo: back }
    return { reply: back, phase: "done", echo: ask }
  }
  if (free && direct(ask)) return { reply: back, phase: "free", echo: ask }
  if (free && direct(q)) return { reply: d.n === 1 ? back : a, phase: "free", echo: q }
  if (/(천천히|느리게|더느리|slow)/.test(raw))
    return {
      reply: current,
      phase,
      again: true,
      slow: true,
      tip: "Here it is again, a little slower.",
    }
  if (/(다시말|다시한번|한번더|다시요|repeat|oncemore)/.test(raw))
    return { reply: current, phase, again: true, tip: "Listen again. Take your time." }
  if (/^(고마워(요)?|감사합니다|감사해요|땡큐|thanks)$/.test(raw) && phase !== "react")
    return { reply: extra.welcome, phase }
  if (
    /^(미안해요|미안합니다|죄송해요|죄송합니다|실례합니다|실례해요)$/.test(raw) &&
    phase !== "react"
  )
    return { reply: extra.sorry, phase }
  if (/^(진짜요|그래요|정말요)$/.test(raw) && free) return { reply: extra.reallyYes, phase }
  if (/^(잘자|안녕히주무)/.test(raw)) return { reply: extra.byeNight, phase }
  if (
    /^(안녕하세요|안녕|반가워요|안녕하십니까|하이|안뇽|만나서반가워요)$/.test(raw) &&
    phase !== "react"
  )
    return {
      reply:
        d.n === 1 && phase === "answer" ? extra.ime : /반가워/.test(raw) ? extra.meet : extra.greet,
      phase,
      tip:
        phase === "answer"
          ? "You’ve greeted each other. Now answer the opening question."
          : undefined,
    }
  if (/^(안녕히|잘가|또봐|내일봐|다음에봐|그만|bye)/.test(raw))
    return { reply: extra.bye, phase: free ? "free" : phase }
  if (!/[가-힣]/.test(text))
    return {
      reply: current,
      phase,
      tip: "Let’s try that in Korean. Tap a model below or use voice typing.",
    }
  if (/^(모르겠어요|잘모르겠어요|도와주세요|뭐라고요|몰라요)$/.test(raw))
    return {
      reply: modelLine,
      phase,
      again: true,
      tip: "Here’s one possible line. Listen, then try it yourself.",
    }
  if (phase === "react") {
    if (
      score(text, modelLine[1]) > 0.52 ||
      /그렇|그랬|반가|만나|네|좋|정말|괜찮|그래|고마|감사|진짜|저도|맞아|멋지|그럼/.test(raw)
    )
      return { reply: ask, phase: "respond" }
    return {
      reply: peer,
      phase,
      tip: "Respond to your partner’s last line. Get a hint if you need an example.",
    }
  }
  if (d.n === 1 && (phase === "answer" || phase === "respond")) {
    const intro = introduction(text, phase, options.own)
    if (intro) return intro
    if (!question(text))
      return {
        reply: current,
        phase,
        tip: "Put your name after 저는. Attach 이에요 after a consonant or 예요 after a vowel.",
      }
  }
  if (phase === "respond") {
    if (
      score(text, back[1]) > 0.45 ||
      /^(네|예|아니|저는|그럼|제가|보통|저도|그렇|맞아|아뇨|괜찮)/.test(raw) ||
      (raw.length >= 3 && !question(text))
    ) {
      return {
        reply: extra.greatjob,
        phase: "done",
        tip: "You took both roles. Compare your wording with the scene if you like.",
      }
    }
    return {
      reply: ask,
      phase,
      tip: "Try answering the last question. You can use a short detail or tap an example.",
    }
  }
  if (phase === "answer") {
    if (d.n === 1) {
      const hit = retrieve(text, d)
      return {
        reply: hit.value >= 0.7 ? (hit.line === a ? back : hit.line) : extra.ime,
        phase,
        tip: "Try introducing yourself with 저는 plus your name and 예요 or 이에요.",
      }
    }
    let a1 = score(text, a[1]),
      a2 = score(text, b[1])
    if (negative(a[1]) !== negative(b[1])) {
      if (negative(text) === negative(a[1])) a1 += 0.09
      else a2 += 0.09
    }
    const aBest = a1 >= a2
    if (Math.max(a1, a2) > 0.61 && Math.abs(a1 - a2) > 0.06) {
      const target = aBest ? a : b
      // Do not assume the same name, city, order, or other detail from a similar sentence frame.
      const specific =
        plain(text).length >= 2 &&
        (plain(text) === plain(target[1]) ||
          (normalize(text).includes(plain(target[1])) && plain(target[1]).length >= 2))
      return {
        reply: specific ? (aBest ? r : s) : extra.noted,
        phase: "ask",
        tip: specific
          ? undefined
          : "Now ask a related question. You can compare your reply to a model below.",
      }
    }
    if (/^(네|예|아뇨|아니요|맞아요|아닙니다)$/.test(raw)) {
      if (/어디|무슨|누구|몇|얼마|어떻|뭐|언제|어떤|왜|어느/.test(q[1]))
        return {
          reply: q,
          phase,
          tip: "This question asks for a detail. Try adding a name, place or example.",
        }
      return {
        reply: extra.noted,
        phase: "ask",
        tip: "Good start. Try adding a detail when you ask back.",
      }
    }
    if (question(text)) {
      const hit = retrieve(text, d)
      if (hit.value > 0.66)
        return {
          reply: hit.line,
          phase,
          tip: "You asked a question. Now answer the opening line in your own words.",
        }
    }
    const supports = [a, b].some((l) => {
      const seg = l[1].split(" ").filter((x) => normalize(x).length >= 2)
      return seg.some((x) => raw.includes(normalize(x)))
    })
    if ((supports || Math.max(a1, a2) > 0.46) && raw.length >= 2)
      return {
        reply: extra.noted,
        phase: "ask",
        tip: "Compare your words with the examples if you like. Now ask back.",
      }
    return {
      reply: extra.say,
      phase,
      tip: "I couldn’t match that reply to this scene. Try a short phrase or tap one of the examples.",
    }
  }
  if (
    /^(그쪽은요|하루씨는요|하루는요|하루씨요|하루님은요|너는|넌요|선생님은요|그럼요즘은요)$/.test(
      raw,
    )
  )
    return { reply: d.n === 1 ? back : a, phase: free ? "free" : "done" }
  if (free || question(text) || phase === "switch" || phase === "ask") {
    const match = retrieve(text, d)
    if (match.value >= (free && !question(text) ? 0.79 : 0.61)) {
      if (
        phase === "switch" &&
        (normalize(match.source) === normalize(q[1]) ||
          score(text, q[1]) > 0.65 ||
          (d.n === 1 && match.line === extra.you))
      )
        return { reply: peer, phase: "react" }
      const desired = phase === "switch" ? q : ask
      const near =
        normalize(match.source) === normalize(desired[1]) || score(text, desired[1]) >= 0.6
      return {
        reply: d.n === 1 && match.line === a ? back : match.line,
        phase: free ? "free" : "done",
        tip:
          !free && !near
            ? "Another natural way to keep going is the lesson’s follow-up. Try it next."
            : undefined,
      }
    }
  }
  if (free) {
    if (negative(text))
      return { reply: extra.okay, phase: "free", tip: "Try another question or change scenes." }
    if (/좋아|즐거|기뻐|재미있|맛있|행복/.test(raw) && !question(text))
      return { reply: extra.nice, phase: "free", tip: "Now ask me a question about it." }
    if (!question(text) && /[가-힣]{3,}/.test(raw)) return { reply: extra.more, phase: "free" }
  }
  return {
    reply: extra.say,
    phase,
    tip: free
      ? "I only know the course topics. Try one of the suggestions or take the scene into ChatGPT."
      : "I couldn’t match that to a question yet. Try the model question or use “How about you?”",
  }
}
