import { blockParts } from "./hangul"
import content from "./days.json"
import glossary from "./letters.json"
import short from "./support.json"
export { blockParts }
export type Line = [id: string, ko: string, en: string, roman: string]
export type Day = Omit<(typeof content)[number], "lines"> & { lines: Line[] }
export type Sound = [char: string, id: string, ko: string, guide: string]
export type Studio = [title: string, note: string, cards: Sound[]]
export const days = content as Day[]
export const studios = glossary as Studio[]
export const extra = short as unknown as Record<string, Line>
export const byId = Object.fromEntries(
  days.flatMap((day) => day.lines.map((l) => [l[0], l])),
) as Record<string, Line>
byId["1-8"] = ["1-8", ...extra.hello.slice(1)] as Line
byId["6-8"] = [
  "6-8",
  "안녕하세요! 이름이 어떻게 되세요?",
  "Hello! May I ask your name?",
  "annyeonghaseyo! ireumi eotteoke doeseyo?",
]
byId["7-8"] = ["7-8", "뭘 좋아해요?", "What do you like?", "mwol joahaeyo?"]
byId["7-10"] = ["7-10", "또 뭘 좋아해요?", "What else do you like?", "tto mwol joahaeyo?"]
export const path = [
  [
    "First steps",
    "Introduce yourself, ask about someone else and read your first Korean words.",
    "Greetings",
    "Things you like",
    "Friends & family",
    "Times & places",
    "Getting unstuck",
  ],
  [
    "Out and about",
    "Order something, find your way and ask for help in town.",
    "Café stops",
    "At the table",
    "At the shops",
    "Getting around",
    "A day trip",
  ],
  [
    "Everyday rhythms",
    "Share routines and arrange plans across the week.",
    "Daily life",
    "Work & study",
    "Making plans",
    "Weather & clothes",
    "Past and future",
  ],
  [
    "Telling stories",
    "Tell someone what happened and what it felt like.",
    "First experiences",
    "Travel surprises",
    "Feeling well",
    "Celebrations",
    "Leisure & culture",
  ],
  [
    "Making connections",
    "Respond with empathy and work through a misunderstanding.",
    "Friendship",
    "Comparing options",
    "Calls & texts",
    "Sorting things out",
    "Deciding together",
  ],
  [
    "Beyond small talk",
    "Use connected speech to explain, disagree kindly and ask a follow-up.",
    "Dreams & choices",
    "Culture & etiquette",
    "Life with technology",
    "Our neighborhood",
    "Your own voice",
  ],
]
export const monthOf = (d: number) => Math.floor((d - 1) / 30)
export const unitOf = (d: number) => path[monthOf(d)][2 + Math.floor(((d - 1) % 30) / 6)]
export const isCheckpoint = (n: number) => n % 6 === 0
export const lineDay = (id: string) => Number(id.split("-")[0]) || 1
export function normalize(s: string) {
  return s
    .normalize("NFC")
    .replace(/[\s.,!?…。？！“”'"]/g, "")
    .toLowerCase()
}
export function shuffled<T>(a: T[], seed: number) {
  const b = a.slice()
  for (let i = b.length - 1; i > 0; i--) {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    const j = (seed >>> 0) % (i + 1)
    ;[b[i], b[j]] = [b[j], b[i]]
  }
  return b
}
export function asName(name: string) {
  const v = name.trim().replace(/\s/g, "").slice(0, 16)
  return /^[가-힣]{1,16}$/.test(v)
    ? "저는 " + v + (blockParts(v.slice(-1)).length === 3 ? "이에요." : "예요.")
    : ""
}
export const learnedLines = (d: Day) => [d.lines[0], d.lines[1], d.lines[5]]
export const mainIds = (d: Day) => learnedLines(d).map((a) => a[0])
export const speakingPrompt = (d: Day) =>
  [
    "Please be my friendly Korean conversation partner. Start the role-play immediately, in Korean.",
    "My practice scene is “" + d.title + "”. " + d.scene,
    "I am studying day " +
      d.n +
      " of an everyday course, starting from zero. Give just ONE short turn, then wait for my answer. Keep it at the difficulty of the lines below. Use natural polite Korean (해요체).",
    "Open with “" +
      d.lines[0][1] +
      "” and let me answer in my own words. React to what I actually say, give me room to ask a follow-up and then switch roles. Vary one detail when we retry.",
    "My examples are “" +
      d.lines[1][1] +
      "” and “" +
      d.lines[5][1] +
      "”. Let me try before giving a model. If I say help, give a short English hint and a Korean example. If I ask to slow down, speak slowly. After six turns, give me one concrete correction in English and one thing to try again. Do not score my accent from a transcript.",
  ].join("\n")
