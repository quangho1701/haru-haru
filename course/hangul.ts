// Basic two-set Korean input. A final consonant moves to the next syllable when
// a following vowel needs an onset. Keep spaces and punctuation exactly as typed.
const first = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ"
const middle = "ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ"
const last = " ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ"
const pairs: Record<string, string> = {
  ㅗㅏ: "ㅘ",
  ㅗㅐ: "ㅙ",
  ㅗㅣ: "ㅚ",
  ㅜㅓ: "ㅝ",
  ㅜㅔ: "ㅞ",
  ㅜㅣ: "ㅟ",
  ㅡㅣ: "ㅢ",
  ㄱㅅ: "ㄳ",
  ㄴㅈ: "ㄵ",
  ㄴㅎ: "ㄶ",
  ㄹㄱ: "ㄺ",
  ㄹㅁ: "ㄻ",
  ㄹㅂ: "ㄼ",
  ㄹㅅ: "ㄽ",
  ㄹㅌ: "ㄾ",
  ㄹㅍ: "ㄿ",
  ㄹㅎ: "ㅀ",
  ㅂㅅ: "ㅄ",
}
const split = Object.fromEntries(Object.entries(pairs).map(([k, v]) => [v, k]))
export const keyboardRows = ["ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔ", "ㅁㄴㅇㄹㅎㅗㅓㅏㅣ", "ㅋㅌㅊㅍㅠㅜㅡ"]
export const shiftRow = "ㅃㅉㄸㄲㅆㅛㅕㅑㅒㅖ"
export function blockParts(value: string): string[] {
  const n = value.charCodeAt(0) - 44032
  if (!Number.isInteger(n) || n < 0 || n > 11171) return [value]
  return [first[Math.floor(n / 588)], middle[Math.floor(n / 28) % 21], last[n % 28]].filter(
    (c) => c !== " ",
  )
}
export const keysFor = (text: string) =>
  Array.from(text.normalize("NFC")).flatMap((x) =>
    blockParts(x).flatMap((c) => Array.from(split[c] || c)),
  )
export function compose(keys: string[]) {
  let result = "",
    a = "",
    v = "",
    f = ""
  const commit = () => {
    result +=
      a && v
        ? String.fromCharCode(
            44032 + (first.indexOf(a) * 21 + middle.indexOf(v)) * 28 + (f ? last.indexOf(f) : 0),
          )
        : a + v + f
    a = ""
    v = ""
    f = ""
  }
  for (const key of keys) {
    if (middle.includes(key)) {
      if (f) {
        const ending = split[f] || f
        f = ending.slice(0, -1)
        commit()
        a = ending.slice(-1)
        v = key
      } else if (!v) v = key
      else if (pairs[v + key]) v = pairs[v + key]
      else {
        commit()
        v = key
      }
    } else if (first.includes(key)) {
      if (a && v && !f && last.includes(key)) f = key
      else if (f && pairs[f + key]) f = pairs[f + key]
      else {
        commit()
        a = key
      }
    } else {
      commit()
      result += key
    }
  }
  commit()
  return result
}
export function inputHint(text: string) {
  return Array.from(text)
    .map((c) => (c === " " ? " / " : keysFor(c).join(" ")))
    .join("   ")
}
