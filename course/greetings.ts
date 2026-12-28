import { byId, extra, type Line } from "./model"
import type { Log } from "./state"
import {
  choices,
  ending,
  finalSound,
  fragment,
  personalReply,
  piece,
  selected,
  statement,
  wordLine,
  type Choice,
  type Slot,
} from "./greeting-lines"

export type Tone = "topic" | "detail" | "end"
type Prompt = { key: string; title: string; lead: string; pick?: Slot | "visit" }
export type Term = [line: Line, gloss: string, note?: string, tone?: Tone]
type Check = {
  question: string
  answer: string
  other: string
  why: string
  retry: string
}

export type Bridge = { words: [string, string, string]; order: [number, number, number] }
export type LessonNote = Prompt & {
  kind: "learn"
  terms: Term[]
  rule: string
  bridge?: Bridge
  check?: Check
  result?: Line
  compare?: [Choice, Choice]
  sounds?: Line[]
}
export type Assembly = Prompt & {
  kind: "build"
  goal: Line
  // Tiles can be bound morphemes. The final model always uses natural spacing.
  tiles: string[]
  cues: string[]
  wrong?: [tile: string, feedback: string]
  reason: string
  saveAs?: string
  swap?: { word: Line; explanation: string; answer: Line }
}
export type Exchange = Prompt & {
  kind: "speak"
  listen?: Line
  translation?: string
  hint: string
  goal: Line
  reply?: Line
  replyNote?: string
  listenFor?: Term[]
  meaningCheck?: { options: string[]; answer: number; clue: string }
  saveAs?: string
}
export type GreetingStep = LessonNote | Assembly | Exchange
export function vietnamese(log: Log) {
  return (log["greeting.language"]?.value ?? log.wordLanguage?.value) === "vi"
}

const languages = (vi: boolean) => (en: string, vn: string) => (vi ? vn : en)
type Translate = ReturnType<typeof languages>
const label = (t: Translate, value: Choice) => t(value.en, value.vi)

function dayOne(log: Log, t: Translate): GreetingStep[] {
  const me = selected("name", log)
  const name = wordLine("name", me)
  const formal = statement("formal", me)
  const everyday = personalReply(1, log)
  const [quang, , hoon, minji, , , yuna] = choices.name
  const other = finalSound(me.ko) ? minji : quang
  const test = finalSound(me.ko) ? yuna : hoon
  const testSound = finalSound(test.ko)
  const coda = finalSound(me.ko)
  const who = t("I", "Tôi")
  const verb = t("am", "là")
  const why = coda
    ? t(
        me.ko +
          " ends in " +
          coda +
          (coda === "ㅇ" ? " (ng)" : "") +
          ". Keep that final sound and add 이에요.",
        me.ko +
          " kết thúc bằng " +
          coda +
          (coda === "ㅇ" ? " (ng)" : "") +
          ". Giữ âm cuối rồi thêm 이에요.",
      )
    : t(
        me.ko + " ends in a vowel. Add 예요 directly to the name.",
        me.ko + " kết thúc bằng nguyên âm. Gắn 예요 ngay sau tên.",
      )
  return [
    {
      key: "topic",
      kind: "learn",
      pick: "name",
      title: t("How do I say “I”?", "Nói “tôi” thế nào?"),
      lead: t(
        "You meet a classmate. Let’s build “I’m " + me.en + "” one piece at a time.",
        "Bạn gặp một người bạn mới. Cùng ghép từng phần để nói “Tôi là " + me.en + "” nhé.",
      ),
      terms: [
        [
          piece("i"),
          t("I", "Tôi"),
          t("A polite way to talk about yourself.", "Cách lịch sự để xưng mình."),
          "topic",
        ],
        [
          piece("topic"),
          t("Marks the topic", "Đánh dấu chủ đề"),
          t(
            "Attach it to 저 to show you’re talking about yourself.",
            "Gắn với 저 để cho biết bạn đang nói về mình.",
          ),
          "end",
        ],
        [
          piece("asme"),
          t("As for me…", "Còn tôi thì…"),
          t(
            "저 + 는. In English, just “I” here.",
            "저 + 는. Khi giới thiệu, chỉ cần dịch là “tôi”.",
          ),
          "topic",
        ],
      ],
      sounds: [piece("eun")],
      rule: t(
        "Say 저는 as one word. 저 ends in a vowel, so we use 는. After a final consonant, the topic marker is 은.",
        "Đọc liền 저는. 저 kết thúc bằng nguyên âm nên dùng 는. Sau phụ âm cuối, trợ từ chủ đề là 은.",
      ),
      check: {
        question: t("Which part means “I” by itself?", "Phần nào tự nó có nghĩa là “tôi”?"),
        answer: "저",
        other: "는",
        why: t(
          "Yes. 는 makes 저 the topic. Together you have 저는.",
          "Đúng rồi. 는 đánh dấu 저 là chủ đề. Ghép lại thành 저는.",
        ),
        retry: t(
          "는 points to the topic. Which part names the speaker?",
          "는 chỉ đánh dấu chủ đề. Phần nào chỉ người đang nói?",
        ),
      },
    },
    {
      key: "order",
      kind: "learn",
      pick: "name",
      title: t("Where does my name go?", "Tên mình đứng ở đâu?"),
      lead: t(
        "Imagine introducing yourself to the whole class. Move “am” to the end.",
        "Lúc tự giới thiệu trước lớp, đưa phần “là” xuống cuối câu.",
      ),
      terms: [
        [
          name,
          me.en,
          me.ko === "꽝"
            ? t(
                "The usual spelling of Vietnamese Quang. ㅇ at the bottom sounds like ng.",
                "Cách viết tên Quang theo quy tắc phiên âm. ㅇ ở dưới đọc là ng.",
              )
            : t("Your name goes after 저는.", "Đặt tên sau 저는."),
          "detail",
        ],
        [
          piece("formal"),
          t("am · formal", "là · trang trọng"),
          t(
            "A form of 이다, “to be”. Here ㅂ sounds like m before ㄴ.",
            "Một dạng của 이다, nghĩa là “là”. ㅂ trước ㄴ nghe như m.",
          ),
          "end",
        ],
      ],
      sounds: [piece("be")],
      bridge: { words: [who, verb, me.en], order: [0, 2, 1] },
      rule: t(
        "Start with 저는. Put your name next, then attach 입니다 to it without a space. This ending works with every name.",
        "Bắt đầu bằng 저는, đặt tên ngay sau rồi viết liền 입니다 vào tên. Đuôi này dùng được với mọi tên.",
      ),
    },
    {
      key: "formal",
      kind: "build",
      pick: "name",
      title: t("Introduce yourself", "Tự giới thiệu"),
      lead: t(
        "It’s your turn in class. Say “I am " + me.en + "” formally.",
        "Đến lượt bạn trước lớp. Hãy nói “Tôi là " + me.en + "” một cách trang trọng.",
      ),
      goal: formal,
      tiles: ["저는", me.ko, "입니다"],
      cues: [who, me.en, verb],
      reason: t(
        "Leave a space after 저는. Say " + me.ko + "입니다 in one stretch.",
        "Cách một khoảng sau 저는. Đọc liền " + me.ko + "입니다.",
      ),
    },
    {
      key: "endings",
      kind: "learn",
      title: t("Why does the ending change?", "Vì sao đuôi câu thay đổi?"),
      lead: t(
        "With a classmate, you can use a less formal “am”. The last sound of the name decides which form fits.",
        "Khi trò chuyện với bạn mới, có thể nói bớt trang trọng hơn. Cả hai đuôi dưới đây đều lịch sự và có nghĩa là “là”.",
      ),
      terms: [
        [piece("vowel"), t("After a vowel", "Sau nguyên âm"), undefined, "end"],
        [piece("final"), t("After a consonant", "Sau phụ âm cuối"), undefined, "end"],
      ],
      compare: coda ? [other, me] : [me, other],
      rule: t(
        "Look at the last block. A consonant at the bottom is called 받침 (batchim). When you see one, use 이에요.",
        "Chỉ nhìn ô chữ cuối. Phụ âm nằm dưới gọi là 받침 (batchim). Dựa vào đó để chọn đuôi câu.",
      ),
      check: {
        question: t(
          test.en +
            " (" +
            test.ko +
            ") ends in the sound “" +
            (testSound ? "n" : "a") +
            "”. Which ending fits?",
          "Tên " +
            test.en +
            " (" +
            test.ko +
            ") kết thúc bằng âm " +
            (testSound ? "n" : "a") +
            ". Chọn đuôi nào?",
        ),
        answer: ending(test.ko),
        other: testSound ? "예요" : "이에요",
        why: t(
          test.ko + ending(test.ko) + " works. Now try your name.",
          "Đúng rồi, " + test.ko + ending(test.ko) + ". Giờ thử với tên bạn.",
        ),
        retry: testSound
          ? t(
              "The ㄴ at the bottom is a consonant. Try the longer ending.",
              "ㄴ ở dưới là phụ âm cuối. Thử đuôi dài hơn.",
            )
          : t(
              "The last block ends in a vowel. Try the shorter ending.",
              "Ô chữ cuối kết thúc bằng nguyên âm. Thử đuôi ngắn hơn.",
            ),
      },
      result: statement("name", test),
    },
    {
      key: "informal",
      kind: "build",
      pick: "name",
      title: t("Now meet a classmate", "Làm quen với bạn cùng lớp"),
      lead: t(
        "Keep “I” and your name. Choose the everyday polite ending for " + me.en + ".",
        "Giữ “tôi” và tên. Chọn đuôi lịch sự thường ngày cho " + me.en + ".",
      ),
      goal: everyday,
      tiles: ["저는", me.ko, ending(me.ko)],
      cues: [who, me.en, verb],
      wrong: [coda ? "예요" : "이에요", why],
      reason: why,
      saveAs: "1-9",
      swap: {
        word: wordLine("name", other),
        explanation: t(
          "Try introducing " + other.en + " as if that were your name. Which ending changes?",
          "Thử đóng vai " + other.en + ". Đuôi câu đổi thế nào?",
        ),
        answer: statement("name", other),
      },
    },
    {
      key: "hello",
      kind: "learn",
      title: t("Start with hello", "Mở lời chào"),
      lead: t(
        "A polite Korean greeting comes from asking if someone is well.",
        "Lời chào lịch sự này bắt nguồn từ việc hỏi thăm người kia có bình an không.",
      ),
      terms: [
        [
          piece("peace"),
          t("peace, well-being", "bình an"),
          t("On its own it can be a casual “hi”.", "Dùng riêng có thể là lời chào thân mật."),
          "topic",
        ],
        [
          piece("well"),
          t("to be well", "bình an, khỏe mạnh"),
          t(
            "This is the form you’ll see in a dictionary.",
            "Đây là dạng bạn sẽ thấy trong từ điển.",
          ),
        ],
        [
          piece("respectful"),
          t("respectful form of 하다", "dạng kính ngữ của 하다"),
          t("Keep 하 and replace 다 with 세요.", "Giữ 하, thay 다 bằng 세요."),
          "end",
        ],
      ],
      sounds: [piece("do"), piece("polite")],
      rule: t(
        "Join 안녕 and 하세요. Use the whole greeting with someone you’ve just met. A hello back is enough.",
        "Ghép 안녕 với 하세요 để chào người mới gặp. Người kia chỉ cần chào lại.",
      ),
      check: {
        question: t(
          "Which part makes the greeting respectful?",
          "Phần nào làm lời chào lịch sự hơn?",
        ),
        answer: "하세요",
        other: "안녕",
        why: t(
          "That 세요 ending will come back in polite questions.",
          "Bạn sẽ gặp lại đuôi 세요 khi hỏi lịch sự.",
        ),
        retry: t(
          "안녕 alone is for someone close. Which part adds respect?",
          "안녕 đứng một mình dùng với người thân. Phần nào thêm sự kính trọng?",
        ),
      },
      result: byId["1-8"],
    },
    {
      key: "name-question",
      kind: "learn",
      title: t("What’s your name?", "Bạn tên gì?"),
      lead: t(
        "First, learn what your classmate is asking about. Korean can leave out “your” when it’s clear.",
        "Trước hết, hiểu bạn cùng lớp đang hỏi gì. Khi đã rõ ngữ cảnh, tiếng Hàn có thể lược bỏ “của bạn”.",
      ),
      terms: [
        [byId["1-7"], t("name", "tên"), undefined, "topic"],
        [
          piece("subject"),
          t("subject marker", "trợ từ chủ ngữ"),
          t(
            "It marks the thing we want to identify. Use 이 after a consonant like ㅁ, 가 after a vowel.",
            "Đánh dấu điều cần xác định. Dùng 이 sau phụ âm cuối như ㅁ, 가 sau nguyên âm.",
          ),
          "topic",
        ],
        [
          piece("what"),
          t("what", "gì"),
          t(
            "It ends in a vowel, so “what is” becomes 뭐예요.",
            "Kết thúc bằng nguyên âm nên “là gì” thành 뭐예요.",
          ),
          "detail",
        ],
      ],
      sounds: [piece("ga"), piece("named"), piece("whatis")],
      rule: t(
        "이름 + 이 gives 이름이. Listen for i-reu-mi. The thing you’re asking about goes first, then 뭐 + 예요. Lift your voice at the end.",
        "이름 + 이 thành 이름이, đọc nối i-reu-mi. Đặt điều cần hỏi trước, sau đó là 뭐 + 예요. Lên giọng nhẹ ở cuối.",
      ),
      check: {
        question: t("Which part means “name”?", "Phần nào có nghĩa là “tên”?"),
        answer: "이름",
        other: "뭐",
        why: t("Yes. The order is “name • what • is?”", "Đúng rồi. Thứ tự là “tên • gì • là?”"),
        retry: t(
          "뭐 asks “what”. What are you asking about?",
          "뭐 có nghĩa là “gì”. Bạn đang hỏi về điều gì?",
        ),
      },
      result: extra.ime,
    },
    {
      key: "respect",
      kind: "learn",
      title: t("How do I ask politely?", "Hỏi tên sao cho lịch sự?"),
      lead: t(
        "Keep 이름이. For a more indirect question, replace 뭐예요 with two new words.",
        "Giữ 이름이. Để hỏi khéo hơn, thay 뭐예요 bằng hai từ mới.",
      ),
      terms: [
        [
          piece("named"),
          t("name + subject marker", "tên + trợ từ chủ ngữ"),
          t("This tells us which detail you want.", "Nêu điều bạn muốn biết."),
          "topic",
        ],
        [
          piece("how"),
          t("how", "thế nào"),
          t("Here it introduces an indirect question.", "Ở đây dùng để hỏi gián tiếp."),
          "detail",
        ],
        [
          piece("become"),
          t("to become, turn out", "trở thành, thành ra"),
          t("Remove the dictionary ending 다 to get 되.", "Bỏ đuôi từ điển 다, còn lại 되."),
        ],
        [
          piece("details"),
          t("되 + 세요", "되 + 세요"),
          t(
            "A respectful form of 되다. You heard 세요 in the greeting.",
            "Dạng kính ngữ của 되다. Bạn đã nghe 세요 trong lời chào.",
          ),
          "end",
        ],
      ],
      sounds: [piece("ask")],
      rule: t(
        "Together, 어떻게 되세요? politely asks for a detail. Think “May I ask…?” Translating “become” literally here would sound odd.",
        "Cả cụm 어떻게 되세요? dùng để hỏi thông tin một cách lịch sự, giống “Cho tôi hỏi … ạ?”. Ở đây không dịch từng chữ là “trở thành”.",
      ),
      check: {
        question: t("Which word means “how”?", "Từ nào nghĩa là “thế nào”?"),
        answer: "어떻게",
        other: "되세요",
        why: t(
          "Exactly. Finish the question with 되세요.",
          "Đúng rồi. Kết thúc câu hỏi bằng 되세요.",
        ),
        retry: t(
          "되세요 carries the respectful ending. Look for the question word.",
          "되세요 mang đuôi kính ngữ. Hãy tìm từ để hỏi.",
        ),
      },
    },
    {
      key: "ask-back",
      kind: "build",
      title: t("Ask their name", "Hỏi tên người đối diện"),
      lead: t(
        "You’ve just met. Build the more respectful version of “What’s your name?”",
        "Bạn vừa gặp người này. Hãy ghép câu hỏi tên lịch sự hơn.",
      ),
      goal: byId["1-5"],
      tiles: ["이름", "이", "어떻게", "되세요"],
      cues: [
        t("name", "tên"),
        t("subject marker", "trợ từ chủ ngữ"),
        t("how", "thế nào"),
        t("respectful form of 되다", "kính ngữ của 되다"),
      ],
      reason: t(
        "이 sticks to 이름. The pair 어떻게 되세요 asks for that detail politely.",
        "이 gắn liền với 이름. Cặp 어떻게 되세요 hỏi thông tin đó một cách lịch sự.",
      ),
      saveAs: "1-5",
      swap: {
        word: piece("title"),
        explanation: t(
          "성함 is the honorific word for someone else’s name. Try it with an older guest. Keep the rest.",
          "성함 là cách gọi kính trọng cho tên của người khác. Thử hỏi người lớn tuổi, giữ nguyên phần còn lại.",
        ),
        answer: piece("titleq"),
      },
    },
    {
      key: "say-name",
      kind: "speak",
      pick: "name",
      title: t("A classmate says hello", "Bạn cùng lớp chào bạn"),
      lead: t(
        "Listen, then introduce yourself in everyday polite Korean.",
        "Nghe rồi tự giới thiệu bằng lời nói lịch sự thường ngày.",
      ),
      listen: byId["1-0"],
      translation: t("Hello! What’s your name?", "Xin chào! Bạn tên gì?"),
      goal: everyday,
      saveAs: "1-9",
      hint: t(
        "Begin with 저는. Does your name end with a consonant?",
        "Mở đầu bằng 저는. Tên bạn có phụ âm cuối không?",
      ),
    },
    {
      key: "their-name",
      kind: "speak",
      title: t("Now ask me", "Giờ đến lượt bạn hỏi"),
      lead: t(
        "You know how to give your name. Ask mine using the more respectful question.",
        "Bạn đã tự giới thiệu. Hãy hỏi tên mình bằng cách nói lịch sự hơn.",
      ),
      goal: byId["1-5"],
      hint: t(
        "Start with “name” and its marker. Then ask “how” and finish respectfully.",
        "Bắt đầu bằng “tên” với trợ từ. Sau đó là “thế nào” và động từ kính ngữ.",
      ),
      saveAs: "1-5",
      reply: byId["1-6"],
      replyNote: t(
        "하루 is Haru. The last sound is a vowel, so you heard 예요.",
        "하루 là Haru. Âm cuối là nguyên âm nên bạn nghe thấy 예요.",
      ),
    },
  ]
}

function dayTwo(log: Log, t: Translate): GreetingStep[] {
  const second = log["greeting.visit"]?.value === "second"
  const reply = personalReply(2, log)
  return [
    {
      key: "visit",
      kind: "learn",
      title: t("Is this your first visit?", "Lần đầu bạn đến đây à?"),
      lead: t(
        "You walk into a café. Listen for the word that tells you whether the owner is asking about a first visit.",
        "Bạn vào quán cà phê. Hãy nghe từ cho biết chủ quán đang hỏi bạn có phải đến lần đầu không.",
      ),
      terms: [
        [byId["2-7"], t("first time", "lần đầu"), undefined, "detail"],
        [
          piece("come"),
          t("to come", "đến"),
          t(
            "Drop 다 to find the part that carries the meaning, 오.",
            "Bỏ 다 để lấy gốc mang nghĩa là 오.",
          ),
        ],
        [
          piece("visit"),
          t("came · respectful", "đã đến · kính ngữ"),
          t(
            "오 + 시 + 었어요 shortens to 오셨어요. 시 shows respect and 었 marks the past.",
            "오 + 시 + 었어요 rút gọn thành 오셨어요. 시 thể hiện kính trọng, 었 chỉ quá khứ.",
          ),
          "end",
        ],
      ],
      rule: t(
        "The owner puts “first time” before “came” and asks with a rising voice. “You” is clear from the situation.",
        "Chủ quán đặt “lần đầu” trước “đã đến” và lên giọng để hỏi. Không cần nói “bạn” vì ngữ cảnh đã rõ.",
      ),
      check: {
        question: t("What tells you it’s about a first time?", "Từ nào chỉ lần đầu?"),
        answer: "처음",
        other: "오셨어요",
        why: t("Listen for 처음 at the start of the question.", "Nghe 처음 ở đầu câu hỏi."),
        retry: t(
          "오셨어요 is about coming. Which word counts the visit?",
          "오셨어요 chỉ việc đến. Từ nào cho biết lần thứ mấy?",
        ),
      },
      result: byId["2-0"],
    },
    {
      key: "answer-visit",
      kind: "learn",
      title: t("First time or second?", "Lần đầu hay lần thứ hai?"),
      lead: t(
        "Start with a short answer, then put the visit number where your name went yesterday.",
        "Trả lời ngắn trước, rồi đặt số lần vào chỗ của tên trong câu hôm qua.",
      ),
      terms: [
        [
          extra.yes,
          t("yes", "vâng"),
          t("Use this if it’s your first visit.", "Dùng khi đây là lần đầu."),
          "topic",
        ],
        [
          extra.no,
          t("no", "không ạ"),
          t("Use this if you’ve been before.", "Dùng khi bạn đã đến trước đó."),
          "topic",
        ],
        [
          piece("second"),
          t("second time", "lần thứ hai"),
          t(
            "두 means two before a counter. 번째 marks a position in a sequence.",
            "두 là hai khi đi với đơn vị đếm. 번째 chỉ thứ tự.",
          ),
          "detail",
        ],
      ],
      sounds: [piece("two"), piece("number")],
      rule: t(
        "Use the same “is” endings. 처음 ends in ㅁ (m), so add 이에요. 두 번째 ends in a vowel, so add 예요.",
        "Dùng lại hai đuôi nghĩa là “là”. 처음 có ㅁ cuối nên thêm 이에요. 두 번째 kết thúc bằng nguyên âm nên thêm 예요.",
      ),
      check: {
        question: t("Which ending fits 두 번째?", "Đuôi nào đi với 두 번째?"),
        answer: "예요",
        other: "이에요",
        why: t("Right. Look only at the last block, 째.", "Đúng rồi. Chỉ xét ô cuối là 째."),
        retry: t(
          "째 has no consonant at the bottom. Try the vowel ending.",
          "째 không có phụ âm cuối. Thử đuôi đi với nguyên âm.",
        ),
      },
    },
    {
      key: "my-visit",
      kind: "build",
      pick: "visit",
      title: t("Answer the owner", "Trả lời chủ quán"),
      lead: second
        ? t("Say “No, it’s my second time.”", "Hãy nói “Không ạ, đây là lần thứ hai.”")
        : t("Say “Yes, it’s my first time.”", "Hãy nói “Vâng, đây là lần đầu.”"),
      goal: reply,
      saveAs: "2-9",
      tiles: second ? ["아니요", "두 번째", "예요"] : ["네", "처음", "이에요"],
      cues: [
        second ? t("no", "không") : t("yes", "vâng"),
        second ? t("second time", "lần thứ hai") : t("first time", "lần đầu"),
        t("is", "là"),
      ],
      wrong: second
        ? [
            "이에요",
            t(
              "째 ends in a vowel. Choose the shorter ending.",
              "째 kết thúc bằng nguyên âm. Chọn đuôi ngắn hơn.",
            ),
          ]
        : [
            "예요",
            t(
              "처음 ends with ㅁ. Use the ending for a final consonant.",
              "처음 tận cùng bằng ㅁ. Chọn đuôi cho phụ âm cuối.",
            ),
          ],
      reason: t(
        "Pause after yes or no. Join the visit number to its ending.",
        "Ngắt nhẹ sau câu trả lời có hoặc không. Nói liền số lần với đuôi câu.",
      ),
      swap: {
        word: second ? byId["2-7"] : piece("second"),
        explanation: t(
          "Switch visits. Change both your yes or no and the ending.",
          "Đổi số lần. Thay cả phần có hay không lẫn đuôi câu.",
        ),
        answer: byId[second ? "2-1" : "2-2"],
      },
    },
    {
      key: "seat",
      kind: "learn",
      title: t("Ask before sitting", "Hỏi trước khi ngồi"),
      lead: t(
        "You spot an empty chair. To ask permission, put the action before “is it okay?”",
        "Bạn thấy một ghế trống. Để xin phép, đặt hành động trước “có được không?”.",
      ),
      terms: [
        [piece("here"), t("here", "ở đây"), undefined, "topic"],
        [
          piece("sit"),
          t("to sit", "ngồi"),
          t(
            "The stem is 앉. Listen for the n sound at the end.",
            "Gốc từ là 앉. Nghe âm n ở cuối.",
          ),
        ],
        [
          piece("ifsit"),
          t("even if I sit", "dù tôi ngồi"),
          t(
            "Add 아도 to 앉. You can hear the ㅈ before 아.",
            "Gắn 아도 vào 앉. Bạn sẽ nghe âm ㅈ nối sang 아.",
          ),
          "detail",
        ],
        [
          piece("ok"),
          t("Is it okay?", "Có được không?"),
          t(
            "되다 again, this time meaning “be allowed”.",
            "Lại là 되다, lần này mang nghĩa “được phép”.",
          ),
          "end",
        ],
      ],
      rule: t(
        "The pattern for permission is verb + 아도/어도 돼요? Here, “even if I sit, is it okay?” means “May I sit?”",
        "Mẫu xin phép là gốc động từ + 아도/어도 돼요? Trong câu này, nghĩa tự nhiên là “Tôi ngồi được không ạ?”.",
      ),
      check: {
        question: t("Which part tells us where?", "Phần nào chỉ nơi chốn?"),
        answer: "여기",
        other: "앉아도",
        why: t("여기 points to the seat you mean.", "여기 chỉ chỗ bạn muốn ngồi."),
        retry: t(
          "앉아도 carries the action. Find the place word.",
          "앉아도 chứa hành động. Hãy tìm từ chỉ nơi chốn.",
        ),
      },
    },
    {
      key: "sit",
      kind: "build",
      title: t("May I sit here?", "Tôi ngồi đây được không ạ?"),
      lead: t(
        "Point to the seat. Start with the place, then ask permission.",
        "Chỉ vào ghế. Bắt đầu với địa điểm rồi xin phép.",
      ),
      goal: byId["2-5"],
      saveAs: "2-5",
      tiles: ["여기", "앉아도", "돼요"],
      cues: [t("here", "ở đây"), t("if I sit", "nếu ngồi"), t("okay?", "được không?")],
      reason: t(
        "Keep 앉아도 and 돼요 together in your voice. The question asks for permission.",
        "Đọc liền mạch 앉아도 돼요. Đây là câu xin phép.",
      ),
    },
    {
      key: "owner",
      kind: "speak",
      pick: "visit",
      title: t("At the café", "Trong quán cà phê"),
      lead: t(
        "Listen to the owner. Tell them which visit this is.",
        "Nghe chủ quán hỏi. Nói đây là lần thứ mấy bạn đến.",
      ),
      listen: byId["2-0"],
      translation: t("Is it your first visit?", "Lần đầu bạn đến đây à?"),
      hint: t(
        "Answer yes or no first. Which ending follows the last sound?",
        "Bắt đầu bằng vâng hoặc không. Âm cuối cần đuôi nào?",
      ),
      goal: reply,
      saveAs: "2-9",
    },
    {
      key: "seat-request",
      kind: "speak",
      title: t("There’s a free seat", "Có một ghế trống"),
      lead: t(
        "Ask if you can sit here without looking at the sentence.",
        "Hỏi xem bạn có thể ngồi đây không, không nhìn câu mẫu.",
      ),
      hint: t("Here → if I sit → is that okay?", "Ở đây → nếu ngồi → được không?"),
      goal: byId["2-5"],
      saveAs: "2-5",
      reply: extra.yes,
      replyNote: t("You heard 네, so go ahead.", "Chủ quán nói 네, vậy bạn ngồi được rồi."),
    },
  ]
}

function dayThree(log: Log, t: Translate): GreetingStep[] {
  const country = selected("country", log)
  const from = personalReply(3, log)
  const place = label(t, country)
  const alt = choices.country[country.ko === "베트남" ? 1 : 0]
  return [
    {
      key: "origin",
      kind: "learn",
      pick: "country",
      title: t("Where are you from?", "Bạn đến từ đâu?"),
      lead: t(
        "Choose your country or try a sample. Korean often leaves out “I” when you’re answering a question.",
        "Chọn đất nước của bạn hoặc dùng ví dụ. Khi trả lời, tiếng Hàn thường lược bỏ “tôi”.",
      ),
      terms: [
        [wordLine("country", country), place, undefined, "detail"],
        [
          piece("from"),
          t("from", "từ"),
          t("Attach it to the place you came from.", "Gắn vào nơi xuất phát."),
          "detail",
        ],
        [
          piece("came"),
          t("came", "đã đến"),
          t(
            "오다 becomes 왔어요. 오 + 았어요 contracts to 왔어요.",
            "오다 đổi thành 왔어요. 오 + 았어요 rút gọn thành 왔어요.",
          ),
          "end",
        ],
      ],
      rule: t(
        "English says “from " +
          place +
          "”. In Korean say the place first and put 에서 right after it. End with “came”.",
        "Tiếng Việt nói “từ " +
          place +
          "”. Tiếng Hàn đặt địa điểm trước, gắn 에서 vào sau rồi kết thúc bằng “đã đến”.",
      ),
      check: {
        question: t("Which word means “from” here?", "Từ nào nghĩa là “từ” trong câu này?"),
        answer: "에서",
        other: "왔어요",
        why: t("Exactly. It belongs to the place.", "Đúng. Nó đi với địa điểm."),
        retry: t(
          "왔어요 means “came”. Which part goes on the place?",
          "왔어요 là “đã đến”. Phần nào gắn vào địa điểm?",
        ),
      },
    },
    {
      key: "my-country",
      kind: "build",
      pick: "country",
      title: t("Tell me where you’re from", "Nói bạn đến từ đâu"),
      lead: t(
        "Say “I’m from " + place + ".” Leave out “I” this time.",
        "Hãy nói “Tôi đến từ " + place + "”. Lần này lược bỏ “tôi”.",
      ),
      tiles: [country.ko, "에서", "왔어요"],
      cues: [place, t("from", "từ"), t("came", "đã đến")],
      goal: from,
      saveAs: "3-9",
      wrong: [
        "오셨어요",
        t(
          "오셨어요 shows respect to someone else. Use 왔어요 when you’re talking about yourself.",
          "오셨어요 thể hiện kính trọng người khác. Nói về mình thì dùng 왔어요.",
        ),
      ],
      reason: t(
        "The place and 에서 make one word. The past verb stands at the end.",
        "Địa điểm và 에서 viết liền nhau. Động từ ở quá khứ đứng cuối.",
      ),
      swap: {
        word: wordLine("country", alt),
        explanation: t(
          "Imagine a different starting place. Keep 에서 and the verb.",
          "Đổi nơi xuất phát. Giữ nguyên 에서 và động từ.",
        ),
        answer: statement("country", alt),
      },
    },
    {
      key: "which",
      kind: "learn",
      title: t("Turn it into a question", "Đổi thành câu hỏi"),
      lead: t(
        "To ask which country, replace just the place in the sentence you made.",
        "Để hỏi đất nước nào, chỉ thay địa điểm trong câu bạn vừa ghép.",
      ),
      terms: [
        [
          piece("which"),
          t("which", "nào"),
          t("It goes before the noun you’re choosing from.", "Đứng trước danh từ được hỏi."),
          "topic",
        ],
        [
          byId["3-7"],
          t("country", "đất nước"),
          t("어느 + 나라 means “which country”.", "어느 + 나라 nghĩa là “nước nào”."),
          "detail",
        ],
        [
          piece("from"),
          t("from", "từ"),
          t("It still attaches to the place, here 나라.", "Vẫn gắn vào địa điểm, ở đây là 나라."),
          "detail",
        ],
      ],
      rule: t(
        "Keep 왔어요 at the end. The question word and your voice tell your listener it’s a question.",
        "Giữ 왔어요 ở cuối. Từ để hỏi và ngữ điệu cho biết đây là câu hỏi.",
      ),
      check: {
        question: t("Which part should come before 나라?", "Phần nào đứng trước 나라?"),
        answer: "어느",
        other: "에서",
        why: t(
          "어느 goes before a noun. Listen for the whole question.",
          "어느 đứng trước danh từ. Hãy nghe cả câu hỏi.",
        ),
        retry: t(
          "에서 follows the place. Which word describes it?",
          "에서 đứng sau địa điểm. Từ nào bổ nghĩa cho danh từ?",
        ),
      },
      result: byId["3-0"],
    },
    {
      key: "hometown",
      kind: "learn",
      title: t("Ask about a hometown", "Hỏi về quê quán"),
      lead: t(
        "A hometown can be a city or village. Use the same pattern you used for a name.",
        "Quê có thể là thành phố hoặc làng. Dùng lại mẫu câu hỏi tên.",
      ),
      terms: [
        [
          piece("hometown"),
          t("hometown", "quê hương"),
          t(
            "The last sound is ㅇ, so add the subject marker 이.",
            "Âm cuối là ㅇ, nên gắn trợ từ chủ ngữ 이.",
          ),
          "topic",
        ],
        [
          byId["6-7"],
          t("where", "ở đâu"),
          t(
            "It ends in a vowel, so the “is” ending is 예요.",
            "Kết thúc bằng nguyên âm nên dùng đuôi 예요.",
          ),
          "detail",
        ],
      ],
      rule: t(
        "In the name question, you asked “what”. For a hometown, change the subject to 고향 and the question word to “where”.",
        "Khi hỏi tên, bạn dùng “gì”. Hỏi quê thì đổi chủ ngữ thành 고향 và dùng “ở đâu”.",
      ),
      check: {
        question: t(
          "You want a place. Which word do you need?",
          "Bạn muốn biết địa điểm. Dùng từ nào?",
        ),
        answer: "어디",
        other: "뭐",
        why: t("어디 asks where.", "어디 dùng để hỏi ở đâu."),
        retry: t(
          "뭐 means “what”. Try the word for “where”.",
          "뭐 nghĩa là “gì”. Tìm từ chỉ “ở đâu”.",
        ),
      },
    },
    {
      key: "ask-home",
      kind: "build",
      title: t("Where’s your hometown?", "Quê bạn ở đâu?"),
      lead: t(
        "Put the topic of your question first and attach the subject marker.",
        "Bắt đầu bằng điều muốn hỏi và gắn trợ từ chủ ngữ.",
      ),
      tiles: ["고향", "이", "어디", "예요"],
      cues: [
        t("hometown", "quê"),
        t("subject marker", "trợ từ chủ ngữ"),
        t("where", "đâu"),
        t("is?", "là?"),
      ],
      goal: byId["3-5"],
      saveAs: "3-5",
      wrong: [
        "이에요",
        t(
          "The ending goes on 어디. 디 ends in a vowel.",
          "Đuôi này gắn vào 어디. 디 kết thúc bằng nguyên âm.",
        ),
      ],
      reason: t(
        "Two written words. 이 attaches to 고향 and 예요 attaches to 어디.",
        "Viết thành hai cụm. 이 gắn với 고향, 예요 gắn với 어디.",
      ),
    },
    {
      key: "country-turn",
      kind: "speak",
      pick: "country",
      title: t("At a language exchange", "Ở buổi trao đổi ngôn ngữ"),
      lead: t(
        "A new friend has a question. Reply with your country.",
        "Một người bạn mới hỏi chuyện. Trả lời bằng tên nước của bạn.",
      ),
      listen: byId["3-0"],
      translation: t("Which country are you from?", "Bạn đến từ nước nào?"),
      goal: from,
      saveAs: "3-9",
      hint: t("Place → from → came.", "Địa điểm → từ → đã đến."),
    },
    {
      key: "hometown-turn",
      kind: "speak",
      title: t("Keep the conversation going", "Tiếp tục trò chuyện"),
      lead: t("Ask about your new friend’s hometown.", "Hỏi quê người bạn mới."),
      goal: byId["3-5"],
      saveAs: "3-5",
      hint: t(
        "Use “where”, then the ending that follows a vowel.",
        "Dùng từ “ở đâu”, rồi chọn đuôi sau nguyên âm.",
      ),
      listenFor: [
        [
          piece("my"),
          t("my", "của tôi"),
          t("This comes before the thing that belongs to you.", "Đặt trước thứ thuộc về mình."),
        ],
        [piece("daegu"), t("Daegu", "Daegu"), t("A city in Korea.", "Một thành phố ở Hàn Quốc.")],
      ],
      reply: byId["3-6"],
      replyNote: t(
        "제 means “my”. 고향은 marks the hometown as the topic. 대구 is Daegu and 예요 means “is”.",
        "제 là “của tôi”. 은 đánh dấu 고향 là chủ đề. 대구 là Daegu, 예요 nghĩa là “là”.",
      ),
    },
  ]
}

function dayFour(log: Log, t: Translate): GreetingStep[] {
  const city = selected("city", log)
  const place = label(t, city)
  const reply = personalReply(4, log)
  const alt = choices.city[city.ko === "서울" ? 1 : 0]
  return [
    {
      key: "residence",
      kind: "learn",
      pick: "city",
      title: t("Where do you live?", "Bạn sống ở đâu?"),
      lead: t(
        "Choose a city. Compare living in a place with coming from a place.",
        "Chọn một thành phố. Phân biệt sống ở đâu với đến từ đâu.",
      ),
      terms: [
        [wordLine("city", city), place, undefined, "detail"],
        [
          piece("at"),
          t("in, at", "ở, tại"),
          t("It sticks to the place where you live.", "Gắn với nơi bạn đang sống."),
          "detail",
        ],
        [piece("live"), t("to live", "sống"), t("Remove 다 to get 살.", "Bỏ 다, còn lại 살.")],
        [
          byId["4-7"],
          t("live · polite", "sống · lịch sự"),
          t(
            "살 + 아요. The ㄹ links to the next vowel. Listen for sa-ra-yo.",
            "살 + 아요. ㄹ nối sang nguyên âm sau, nghe như sa-ra-yo.",
          ),
          "end",
        ],
      ],
      rule: t(
        "You used 에서 for where you came from. With 살아요, use 에 for where you live.",
        "Bạn đã dùng 에서 cho nơi xuất phát. Với 살아요, dùng 에 cho nơi ở.",
      ),
      check: {
        question: t(
          "Which marker fits your home city before 살아요?",
          "Trước 살아요, gắn trợ từ nào vào thành phố bạn ở?",
        ),
        answer: "에",
        other: "에서",
        why: t(
          "Right. 에 goes straight after " + place + ".",
          "Đúng. 에 gắn ngay sau " + place + ".",
        ),
        retry: t(
          "Think of your home as a location. Try the shorter marker.",
          "Hãy nghĩ đến nhà như một vị trí. Thử trợ từ ngắn hơn.",
        ),
      },
    },
    {
      key: "my-city",
      kind: "build",
      pick: "city",
      title: t("Tell me your city", "Nói nơi bạn sống"),
      lead: t(
        "Say “I live in " + place + ".” You can leave out “I”.",
        "Nói “Tôi sống ở " + place + "”. Có thể lược bỏ “tôi”.",
      ),
      tiles: [city.ko, "에", "살아요"],
      cues: [place, t("in", "ở"), t("live", "sống")],
      goal: reply,
      saveAs: "4-9",
      wrong: [
        "에서",
        t("With 살아요 use 에 for the place you live.", "Với 살아요, dùng 에 cho nơi mình sống."),
      ],
      reason: t(
        "Keep the city and 에 together. Let 살아요 finish the sentence.",
        "Đọc thành phố liền với 에. Đặt 살아요 ở cuối câu.",
      ),
      swap: {
        word: wordLine("city", alt),
        explanation: t(
          "Move to a different city. What stays the same?",
          "Chuyển sang thành phố khác. Phần nào giữ nguyên?",
        ),
        answer: statement("city", alt),
      },
    },
    {
      key: "where",
      kind: "learn",
      title: t("Swap the city for “where”", "Thay thành phố bằng “ở đâu”"),
      lead: t(
        "Keep the marker in place. Now you can ask the same question back.",
        "Giữ nguyên trợ từ. Giờ bạn có thể hỏi lại người kia.",
      ),
      terms: [
        [
          byId["6-7"],
          t("where", "đâu"),
          t(
            "Put this in the spot occupied by " + place + ".",
            "Đặt từ này vào vị trí của " + place + ".",
          ),
          "detail",
        ],
        [
          piece("at"),
          t("in, at", "ở, tại"),
          t("어디 + 에 becomes 어디에.", "어디 + 에 thành 어디에."),
          "detail",
        ],
        [
          byId["4-7"],
          t("live", "sống"),
          t(
            "The verb stays the same in a polite question.",
            "Giữ nguyên động từ khi đặt câu hỏi lịch sự.",
          ),
          "end",
        ],
      ],
      rule: t(
        "Place words can change without moving the verb. Try saying the question before you check.",
        "Có thể thay từ chỉ nơi chốn mà không đổi vị trí động từ. Thử nói câu hỏi trước khi kiểm tra.",
      ),
      check: {
        question: t("What replaces the city?", "Thay thành phố bằng từ nào?"),
        answer: "어디",
        other: "어느",
        why: t("Listen for 어디에 at the start.", "Nghe 어디에 ở đầu câu."),
        retry: t(
          "어느 means “which” and needs a noun. Look for “where”.",
          "어느 nghĩa là “nào” và cần danh từ theo sau. Tìm từ “đâu”.",
        ),
      },
      result: byId["4-0"],
    },
    {
      key: "nearby",
      kind: "learn",
      title: t("Do you live nearby?", "Bạn sống gần đây à?"),
      lead: t(
        "This time, ask respectfully about the other person.",
        "Lần này, hãy thể hiện sự kính trọng với người được hỏi.",
      ),
      terms: [
        [
          piece("this"),
          t("this", "này"),
          t("Before a noun, this 이 means “this”.", "Đứng trước danh từ, 이 ở đây nghĩa là “này”."),
          "topic",
        ],
        [
          piece("near"),
          t("vicinity", "vùng gần"),
          t(
            "이 근처 means “around here”. Add 에 for the location.",
            "이 근처 là “gần đây”. Thêm 에 để chỉ vị trí.",
          ),
          "detail",
        ],
        [
          piece("reside"),
          t("live · respectful", "sống · kính ngữ"),
          t("살 loses ㄹ before 세요, giving 사세요.", "살 bỏ ㄹ trước 세요, thành 사세요."),
          "end",
        ],
      ],
      sounds: [piece("nearby")],
      rule: t(
        "Use 살아요 for yourself. When asking about the person you’re speaking to, 사세요 adds respect.",
        "Nói về mình dùng 살아요. Khi hỏi người đối diện, dùng 사세요 để thể hiện sự kính trọng.",
      ),
      check: {
        question: t(
          "Which form shows extra respect to your neighbor?",
          "Cách nào thể hiện thêm sự kính trọng với hàng xóm?",
        ),
        answer: "사세요",
        other: "살아요",
        why: t("You’ve met 세요 before in 되세요.", "Bạn đã gặp đuôi 세요 trong 되세요."),
        retry: t(
          "살아요 is polite. Look for the form with the honorific 세요.",
          "살아요 đã lịch sự. Hãy tìm dạng có kính ngữ 세요.",
        ),
      },
    },
    {
      key: "neighbor",
      kind: "build",
      title: t("Ask a neighbor", "Hỏi người hàng xóm"),
      lead: t(
        "Ask respectfully if they live near here.",
        "Hỏi xem người đó có sống gần đây không. Dùng kính ngữ.",
      ),
      tiles: ["이", "근처", "에", "사세요"],
      cues: [t("this", "này"), t("area", "khu vực"), t("in", "ở"), t("live?", "sống?")],
      goal: byId["4-5"],
      saveAs: "4-5",
      reason: t(
        "이 comes before 근처. 에 sticks to 근처. You finish with the respectful verb.",
        "이 đứng trước 근처. 에 gắn với 근처. Kết thúc bằng động từ kính ngữ.",
      ),
    },
    {
      key: "city-turn",
      kind: "speak",
      pick: "city",
      title: t("A walk in the park", "Đi dạo trong công viên"),
      lead: t(
        "You meet a neighbor. Listen and answer with your chosen city.",
        "Gặp một người hàng xóm. Nghe và trả lời bằng thành phố bạn đã chọn.",
      ),
      listen: byId["4-0"],
      translation: t("Where do you live?", "Bạn sống ở đâu?"),
      goal: reply,
      saveAs: "4-9",
      hint: t(
        "City → in → live. Use the regular polite verb for yourself.",
        "Thành phố → ở → sống. Dùng dạng lịch sự thông thường cho mình.",
      ),
    },
    {
      key: "near-turn",
      kind: "speak",
      title: t("Ask about the neighborhood", "Hỏi về khu này"),
      lead: t(
        "Find out whether your neighbor lives nearby.",
        "Hỏi người hàng xóm có sống gần đây không.",
      ),
      goal: byId["4-5"],
      saveAs: "4-5",
      hint: t("This area → in → live? Use 세요.", "Khu này → ở → sống? Dùng 세요."),
      reply: extra.yes,
      replyNote: t(
        "네 means yes. You live near each other.",
        "네 là vâng. Hai người sống gần nhau.",
      ),
    },
  ]
}

function dayFive(log: Log, t: Translate): GreetingStep[] {
  const role = selected("role", log)
  const job = label(t, role)
  const reply = personalReply(5, log)
  const final = finalSound(role.ko)
  const alt = choices.role[final ? 2 : 0]
  const rule = final
    ? t(
        role.ko + " ends in " + final + ". Use 이에요.",
        role.ko + " có phụ âm cuối " + final + ". Dùng 이에요.",
      )
    : t(role.ko + " ends in a vowel. Use 예요.", role.ko + " kết thúc bằng nguyên âm. Dùng 예요.")
  return [
    {
      key: "job",
      kind: "learn",
      pick: "role",
      title: t("From a name to a job", "Từ tên đến nghề nghiệp"),
      lead: t(
        "Choose a role that fits you or use an example. Your Day 1 introduction already gives you the grammar.",
        "Chọn nghề phù hợp hoặc dùng ví dụ. Bạn đã biết ngữ pháp này từ ngày đầu tiên.",
      ),
      terms: [
        [
          piece("asme"),
          t("as for me", "còn tôi thì"),
          t("Start as you did with your name.", "Mở đầu giống khi giới thiệu tên."),
          "topic",
        ],
        [
          wordLine("role", role),
          job,
          t(
            "This goes where your name was. Korean doesn’t need “a” here.",
            "Đặt vào chỗ của tên. Tiếng Hàn không cần thêm “một” ở đây.",
          ),
          "detail",
        ],
        [piece(final ? "final" : "vowel"), t("am · polite", "là · lịch sự"), rule, "end"],
      ],
      bridge: { words: [t("I", "Tôi"), t("am", "là"), job], order: [0, 2, 1] },
      rule: t(
        "The last sound of the job now decides the ending. Your name has no effect on it.",
        "Âm cuối của nghề nghiệp quyết định đuôi câu. Tên của bạn không ảnh hưởng đến đuôi này.",
      ),
    },
    {
      key: "my-job",
      kind: "build",
      pick: "role",
      title: t("What do you do?", "Bạn làm nghề gì?"),
      lead: t(
        "Say “I’m " + job + ".” Use the everyday polite form.",
        "Hãy nói “Tôi là " + job + "” theo cách lịch sự thường ngày.",
      ),
      tiles: ["저는", role.ko, ending(role.ko)],
      cues: [t("I", "tôi"), job, t("am", "là")],
      goal: reply,
      saveAs: "5-9",
      wrong: [final ? "예요" : "이에요", rule],
      reason: rule,
      swap: {
        word: wordLine("role", alt),
        explanation: t(
          "Try this role. Decide what needs to change at the end.",
          "Thử nghề này. Xem cần đổi gì ở cuối câu.",
        ),
        answer: statement("role", alt),
      },
    },
    {
      key: "kind-of-work",
      kind: "learn",
      title: t("Understand the question", "Hiểu câu hỏi"),
      lead: t(
        "A classmate asks what kind of work you do.",
        "Một người bạn hỏi bạn làm công việc gì.",
      ),
      terms: [
        [
          piece("kind"),
          t("what kind of", "loại gì"),
          t("It goes before the thing you’re asking about.", "Đứng trước danh từ bạn muốn hỏi."),
          "topic",
        ],
        [
          byId["5-7"],
          t("work, job", "việc, công việc"),
          t("무슨 일 means “what kind of work”.", "무슨 일 có nghĩa là “công việc gì”."),
          "detail",
        ],
        [piece("do"), t("to do", "làm"), undefined],
        [
          piece("respectful"),
          t("do · respectful", "làm · kính ngữ"),
          t(
            "Keep 하 and add 세요 to ask about the other person.",
            "Giữ 하 và thêm 세요 để hỏi người kia.",
          ),
          "end",
        ],
      ],
      rule: t(
        "The order is “what kind of • work • do?” The person is clear. A separate word for “you” is unnecessary.",
        "Thứ tự là “loại gì • công việc • làm?”. Đã rõ đang hỏi ai nên không cần từ “bạn”.",
      ),
      check: {
        question: t("Which word means “work”?", "Từ nào nghĩa là “công việc”?"),
        answer: "일",
        other: "하세요",
        why: t(
          "Listen for 일 between the question word and the verb.",
          "Nghe 일 nằm giữa từ để hỏi và động từ.",
        ),
        retry: t(
          "하세요 is the action “do”. Which word names the activity?",
          "하세요 là động từ “làm”. Từ nào chỉ công việc?",
        ),
      },
      result: byId["5-0"],
    },
    {
      key: "workplace",
      kind: "learn",
      title: t("Ask where someone works", "Hỏi nơi làm việc"),
      lead: t(
        "The question changes from a kind of work to a place.",
        "Lần này bạn hỏi địa điểm thay vì loại công việc.",
      ),
      terms: [
        [byId["6-7"], t("where", "đâu"), undefined, "topic"],
        [
          piece("from"),
          t("at · place of an action", "ở · nơi diễn ra hành động"),
          t(
            "With work, 에서 marks the place where it happens.",
            "Với động từ làm việc, 에서 đánh dấu nơi diễn ra hành động.",
          ),
          "detail",
        ],
        [
          piece("work"),
          t("to work", "làm việc"),
          t("일 and 하다 make a single verb.", "일 và 하다 ghép thành một động từ."),
        ],
        [
          piece("working"),
          t("work · respectful", "làm việc · kính ngữ"),
          t(
            "일하 + 세요. Ask this about the other person.",
            "일하 + 세요. Dùng để hỏi người khác.",
          ),
          "end",
        ],
      ],
      rule: t(
        "에서 with 왔어요 meant “from”. With an activity such as working it means “at”. Compare 에 with 살아요 for your home.",
        "에서 đi với 왔어요 nghĩa là “từ”. Với hành động như làm việc, nó nghĩa là “ở”. So sánh với 에 trong câu nói nơi ở với 살아요.",
      ),
      check: {
        question: t(
          "Which marker goes with the place you work?",
          "Trợ từ nào đi với nơi làm việc?",
        ),
        answer: "에서",
        other: "에",
        why: t(
          "Right. Attach 에서 to 어디 to ask where.",
          "Đúng. Gắn 에서 vào 어디 để hỏi nơi chốn.",
        ),
        retry: t(
          "You used 에 for where you live. Work is an action, so choose the longer marker.",
          "Bạn dùng 에 cho nơi ở. Làm việc là hành động, hãy chọn trợ từ dài hơn.",
        ),
      },
    },
    {
      key: "work-ask",
      kind: "build",
      title: t("Where do you work?", "Bạn làm việc ở đâu?"),
      lead: t(
        "Ask politely about the place where your classmate works.",
        "Hỏi lịch sự về nơi người bạn mới làm việc.",
      ),
      tiles: ["어디", "에서", "일하세요"],
      cues: [t("where", "đâu"), t("at", "ở"), t("work?", "làm việc?")],
      wrong: [
        "에",
        t("For the place of an action, choose 에서.", "Nơi diễn ra hành động dùng 에서."),
      ],
      swap: {
        word: piece("job"),
        explanation: t(
          "직업 means occupation. Ask what someone does with the respectful pattern from Day 1. Replace 이름 with 직업.",
          "직업 nghĩa là nghề nghiệp. Dùng mẫu câu lịch sự của ngày 1 để hỏi nghề. Thay 이름 bằng 직업.",
        ),
        answer: piece("jobq"),
      },
      goal: byId["5-5"],
      saveAs: "5-5",
      reason: t(
        "어디에서 is one written word. Put the action last.",
        "Viết liền 어디에서. Đặt hành động ở cuối.",
      ),
    },
    {
      key: "role-turn",
      kind: "speak",
      pick: "role",
      title: t("Chat during a break", "Trò chuyện lúc giải lao"),
      lead: t("Answer with your chosen role.", "Trả lời bằng nghề bạn đã chọn."),
      listen: byId["5-0"],
      translation: t("What do you do for work?", "Bạn làm nghề gì?"),
      goal: reply,
      saveAs: "5-9",
      hint: t(
        "Reuse your introduction. Replace your name with the job.",
        "Dùng lại mẫu tự giới thiệu. Thay tên bằng nghề nghiệp.",
      ),
    },
    {
      key: "job-turn",
      kind: "speak",
      title: t("Find out where they work", "Hỏi nơi làm việc"),
      lead: t(
        "Your classmate has a job too. Ask where.",
        "Bạn cùng lớp cũng đi làm. Hỏi bạn ấy làm ở đâu.",
      ),
      goal: byId["5-5"],
      saveAs: "5-5",
      hint: t(
        "Where → at → work? End respectfully.",
        "Đâu → ở → làm việc? Kết thúc bằng kính ngữ.",
      ),
      listenFor: [
        [piece("bank"), t("a bank", "ngân hàng")],
        [
          piece("atwork"),
          t("work · polite", "làm việc"),
          t(
            "일하다 becomes 일해요 when you talk about yourself.",
            "일하다 thành 일해요 khi nói về mình.",
          ),
        ],
      ],
      reply: byId["5-6"],
      replyNote: t(
        "은행 is a bank. 에서 marks where the action happens. 일해요 means “I work” here.",
        "은행 là ngân hàng. 에서 chỉ nơi làm việc. 일해요 ở đây là “tôi làm việc”.",
      ),
    },
  ]
}

function daySix(log: Log, t: Translate): GreetingStep[] {
  const me = selected("name", log)
  const welcome = personalReply(6, log)
  const coda = finalSound(me.ko)
  return [
    {
      key: "club",
      kind: "learn",
      pick: "name",
      title: t("A new face in class", "Lần đầu đến câu lạc bộ"),
      lead: t(
        "It’s your first visit to a Korean club. Bring together two things you already know.",
        "Lần đầu bạn đến câu lạc bộ tiếng Hàn. Hãy kết hợp hai điều đã học.",
      ),
      terms: [
        [
          byId["1-8"],
          t("hello", "xin chào"),
          t("A respectful greeting.", "Lời chào lịch sự."),
          "topic",
        ],
        [byId["2-7"], t("first time", "lần đầu"), undefined, "detail"],
        [
          piece("visit"),
          t("came · respectful", "đã đến · kính ngữ"),
          t(
            "The host uses this form to ask about you.",
            "Người đón bạn dùng dạng này để hỏi về bạn.",
          ),
          "end",
        ],
      ],
      rule: t(
        "After hello, listen for the question you heard at the café. This time, give your name after answering yes.",
        "Sau lời chào, nghe câu hỏi bạn đã gặp ở quán cà phê. Sau khi trả lời có, hãy nói tên mình.",
      ),
      check: {
        question: t(
          "How do you start your answer on your first visit?",
          "Lần đầu đến, bạn mở đầu câu trả lời thế nào?",
        ),
        answer: "네",
        other: "아니요",
        why: t(
          "네 answers the question. Your introduction can follow.",
          "네 trả lời câu hỏi. Tiếp theo là phần giới thiệu.",
        ),
        retry: t(
          "아니요 means no. It’s your first time, so answer yes.",
          "아니요 nghĩa là không. Đây là lần đầu nên hãy nói vâng.",
        ),
      },
      result: byId["6-0"],
    },
    {
      key: "club-intro",
      kind: "build",
      pick: "name",
      title: t("Answer and introduce yourself", "Trả lời và tự giới thiệu"),
      lead: t(
        "Say “Yes, I’m " + me.en + ".” Use the everyday ending.",
        "Hãy nói “Vâng, tôi là " + me.en + "”. Dùng đuôi lịch sự thường ngày.",
      ),
      goal: welcome,
      saveAs: "6-9",
      tiles: ["네", "저는", me.ko, ending(me.ko)],
      cues: [t("yes", "vâng"), t("I", "tôi"), me.en, t("am", "là")],
      wrong: [
        coda ? "예요" : "이에요",
        coda
          ? t(
              "Your name ends in " + coda + ". Use 이에요.",
              "Tên bạn có phụ âm cuối " + coda + ". Dùng 이에요.",
            )
          : t(
              "Your name ends in a vowel. Use 예요.",
              "Tên bạn kết thúc bằng nguyên âm. Dùng 예요.",
            ),
      ],
      reason: t(
        "A short pause after 네 separates your answer from your name.",
        "Ngắt nhẹ sau 네 để tách câu trả lời khỏi phần giới thiệu.",
      ),
    },
    {
      key: "host",
      kind: "learn",
      title: t("A question for the host", "Đặt câu hỏi cho người đón bạn"),
      lead: t(
        "This time the answer could be a city or a country.",
        "Lần này có thể trả lời bằng tên một thành phố hoặc một quốc gia.",
      ),
      terms: [
        [byId["6-7"], t("where", "đâu"), undefined, "topic"],
        [
          piece("from"),
          t("from", "từ"),
          t("어디 + 에서 asks “from where”.", "어디 + 에서 hỏi “từ đâu”."),
          "detail",
        ],
        [
          piece("visit"),
          t("came · respectful", "đã đến · kính ngữ"),
          t("You heard it in the café question.", "Bạn đã nghe từ này ở quán cà phê."),
          "end",
        ],
      ],
      rule: t(
        "Replace “first time” with “from where”. Keep the respectful verb because you’re asking about your host.",
        "Thay “lần đầu” bằng “từ đâu”. Giữ động từ kính ngữ để hỏi người đón bạn.",
      ),
      check: {
        question: t(
          "When you answer about yourself, which form means “came”?",
          "Khi nói về mình, bạn dùng dạng nào của “đã đến”?",
        ),
        answer: "왔어요",
        other: "오셨어요",
        why: t(
          "Use 왔어요 for yourself. Use 오셨어요 to show respect to the host.",
          "Nói về mình dùng 왔어요, hỏi người đón bạn dùng 오셨어요.",
        ),
        retry: t(
          "The 시 inside 오셨어요 honors the other person. Choose the other form for yourself.",
          "시 trong 오셨어요 nâng người kia lên. Hãy chọn dạng còn lại khi nói về mình.",
        ),
      },
    },
    {
      key: "ask-origin",
      kind: "build",
      title: t("Where are you from?", "Bạn đến từ đâu?"),
      lead: t(
        "Ask the host respectfully. Leave the choice of city or country open.",
        "Hỏi người đón bạn một cách kính trọng. Họ có thể nói tên thành phố hoặc đất nước.",
      ),
      tiles: ["어디", "에서", "오셨어요"],
      cues: [t("where", "đâu"), t("from", "từ"), t("came?", "đã đến?")],
      goal: byId["6-5"],
      saveAs: "6-5",
      wrong: [
        "왔어요",
        t(
          "That’s polite too. For this turn, show extra respect with 셨어요.",
          "Cách đó cũng lịch sự. Lần này, dùng 셨어요 để thêm kính trọng.",
        ),
      ],
      reason: t(
        "You can ask this without saying “you”. The listener knows you mean them.",
        "Không cần nói “bạn”. Người nghe hiểu bạn đang hỏi họ.",
      ),
    },
    {
      key: "meet-host",
      kind: "speak",
      pick: "name",
      title: t("Meet the host", "Gặp người đón bạn"),
      lead: t(
        "Listen first. Confirm it’s your first time and introduce yourself.",
        "Nghe trước. Xác nhận đây là lần đầu và tự giới thiệu.",
      ),
      listen: byId["6-0"],
      translation: t("Hello! Is this your first visit?", "Chào bạn! Lần đầu bạn tới đây à?"),
      goal: welcome,
      saveAs: "6-9",
      hint: t(
        "Answer yes, then use the pattern you built on Day 1.",
        "Trả lời vâng rồi dùng mẫu câu ngày đầu tiên.",
      ),
    },
    ...(["country", "city", "role"] as const).map((slot, i): Exchange => ({
      key: "club-" + slot,
      kind: "speak",
      pick: slot,
      title: t("A follow-up question", "Một câu hỏi tiếp theo"),
      lead: t(
        "Listen for the detail they want. Respond from memory.",
        "Nghe xem người kia muốn biết điều gì. Thử trả lời theo trí nhớ.",
      ),
      listen: byId[i + 3 + "-0"],
      translation: [
        t("Which country are you from?", "Bạn đến từ nước nào?"),
        t("Where do you live?", "Bạn sống ở đâu?"),
        t("What do you do?", "Bạn làm nghề gì?"),
      ][i],
      goal: personalReply(i + 3, log),
      saveAs: i + 3 + "-9",
      meaningCheck: {
        options: [
          t("Country of origin", "Đất nước bạn đến từ"),
          t("Where I live", "Nơi tôi sống"),
          t("What I do", "Nghề của tôi"),
        ],
        answer: i,
        clue: [
          t(
            "Listen for 나라, “country”. 에서 here signals where you came from.",
            "Nghe từ 나라, “đất nước”. Ở đây 에서 chỉ nơi bạn đến từ.",
          ),
          t(
            "Listen for 살아요, “live”. It asks where you live now.",
            "Nghe từ 살아요, “sống”. Người kia hỏi nơi bạn đang sống.",
          ),
          t(
            "Listen for 일, “work”. The speaker wants to know your role.",
            "Nghe từ 일, “công việc”. Người kia muốn biết nghề của bạn.",
          ),
        ][i],
      },
      hint: [
        t("Country → from → came.", "Nước → từ → đã đến."),
        t(
          "Your city takes 에 before the verb for living.",
          "Gắn 에 vào thành phố rồi thêm động từ sống.",
        ),
        t(
          "Use your introduction with a job in place of your name.",
          "Dùng mẫu tự giới thiệu, thay tên bằng nghề.",
        ),
      ][i],
    })),
    {
      key: "switch",
      kind: "speak",
      title: t("Your turn to ask", "Đến lượt bạn hỏi"),
      lead: t(
        "Ask the host where they’re from. Use the respectful form.",
        "Hỏi người đón bạn đến từ đâu. Dùng kính ngữ.",
      ),
      listenFor: [
        [
          wordLine("city", choices.city[5]),
          "Busan",
          t("A coastal city in Korea.", "Một thành phố ven biển ở Hàn Quốc."),
        ],
      ],
      hint: t(
        "Where → from → came? Use the respectful verb from the café.",
        "Đâu → từ → đã đến? Dùng động từ kính ngữ đã nghe ở quán cà phê.",
      ),
      goal: byId["6-5"],
      saveAs: "6-5",
      reply: byId["6-6"],
      replyNote: t(
        "부산 is Busan. You heard the same “from + came” pattern you used with your country.",
        "부산 là Busan. Bạn vừa nghe lại mẫu “từ + đã đến” đã dùng với đất nước của bạn.",
      ),
    },
  ]
}

// Reopen the lesson's explanation from a listening prompt, an answer or a
// memory card. Use the recorded surface form, not a word-for-word translation
// of the whole sentence. An unmatched older card keeps its original text.
export function explainGreeting(
  line: Line,
  log: Log,
  assembly?: Assembly,
): { terms: Term[]; rule: string } | undefined {
  const t = languages(vietnamese(log))
  const id = line[0]
  if (id === "1-0" || id === "ime") {
    const terms: Term[] = []
    if (id === "1-0")
      terms.push([
        byId["1-8"],
        t("hello", "xin chào"),
        t("안녕 + 하세요 is a polite greeting.", "안녕 + 하세요 là lời chào lịch sự."),
      ])
    terms.push(
      [byId["1-7"], t("name", "tên"), undefined, "topic"],
      [
        piece("subject"),
        t("marks the subject", "đánh dấu chủ ngữ"),
        t("It links to 이름. Listen for i-reu-mi.", "Gắn sau 이름, đọc nối i-reu-mi."),
        "topic",
      ],
      [piece("what"), t("what", "gì"), undefined, "detail"],
      [
        piece("vowel"),
        t("is", "là"),
        t("뭐 ends in a vowel.", "뭐 kết thúc bằng nguyên âm."),
        "end",
      ],
    )
    return {
      terms,
      rule: t(
        "Name → what → is? The context tells you whose name.",
        "Tên → gì → là? Ngữ cảnh cho biết đang hỏi tên ai.",
      ),
    }
  }
  if (id === "1-8")
    return {
      terms: [
        [piece("peace"), t("well-being", "bình an")],
        [piece("respectful"), t("respectful form of 하다", "dạng kính ngữ của 하다")],
      ],
      rule: t(
        "안녕하다 means to be well. Use the polite greeting when you meet someone.",
        "안녕하다 nghĩa là bình an. Dùng lời chào lịch sự khi mới gặp.",
      ),
    }
  const pattern = id.match(/^(?:local-|g-)(name|formal|welcome|country|role|city)(?:-say-|$)/)?.[1]
  const day =
    ({ name: 1, formal: 1, welcome: 6, country: 3, city: 4, role: 5 } as Record<string, number>)[
      pattern ?? ""
    ] ?? Number(id[0])
  if (!day || day > 6) return
  const steps = assembly ? [] : greetingLesson(day, log)
  const built =
    assembly ?? steps.find((s): s is Assembly => s.kind === "build" && s.goal[1] === line[1])
  if (built) {
    const terms: Term[] = built.tiles.flatMap((tile, i): Term[] => {
      if (tile === "저는" && (i === 0 || (day === 6 && i === 1)))
        return [
          [piece("i"), t("I", "tôi"), t("polite", "lịch sự"), "topic"],
          [
            piece("topic"),
            t("marks the topic", "đánh dấu chủ đề"),
            t("저 + 는 gives 저는.", "저 + 는 thành 저는."),
            "topic",
          ],
        ]
      const subject = tile === "이" && i === 1 && ["이름", "고향"].includes(built.tiles[0])
      const word = subject ? piece("subject") : fragment(tile)
      const note =
        tile === "되세요"
          ? t(
              "되다 means “to become”. 되 + 세요 makes it respectful.",
              "되다 nghĩa là “trở thành”. 되 + 세요 là dạng kính ngữ.",
            )
          : tile === "입니다"
            ? t("formal", "trang trọng")
            : undefined
      return [[word, built.cues[i], note, tileTone(built.tiles, i)]]
    })
    return { terms, rule: built.reason }
  }
  const shown = steps.find((s): s is LessonNote => s.kind === "learn" && s.result?.[1] === line[1])
  if (!shown) return
  // Keep only the words actually heard in the question, in spoken order.
  const terms = shown.terms.filter(([word]) => line[1].includes(word[1].replace(/[!.?]/g, "")))
  if (id === "3-0")
    terms.push([piece("came"), t("came", "đã đến"), t("from 오다, to come", "từ 오다, đến"), "end"])
  return { terms, rule: shown.rule }
}

export function swapCheck(swap: NonNullable<Assembly["swap"]>, vi: boolean): Check {
  const t = languages(vi)
  const noun = swap.word[1]
  const answer = swap.answer[1]
  if (answer.includes("어떻게 되세요"))
    return {
      question: t("Which marker goes on " + noun + "?", "Gắn trợ từ nào vào " + noun + "?"),
      answer: "이",
      other: "가",
      why: t("Right. Keep 어떻게 되세요 after it.", "Đúng rồi. Giữ 어떻게 되세요 ở sau."),
      retry: t(
        "The last block ends in a consonant. Use the marker that followed 이름.",
        "Ô chữ cuối có phụ âm cuối. Dùng trợ từ như sau 이름.",
      ),
    }
  if (answer.endsWith("왔어요.") || answer.endsWith("살아요.")) {
    const from = answer.endsWith("왔어요.")
    const why = from
      ? t("For where you came from, attach 에서.", "Để nói nơi bạn đến từ, thêm 에서.")
      : t("Use 에 with 살아요 for where you live.", "Dùng 에 với 살아요 để nói nơi bạn sống.")
    return {
      question: t("Which part attaches to " + noun + "?", "Gắn phần nào vào " + noun + "?"),
      answer: from ? "에서" : "에",
      other: from ? "에" : "에서",
      why,
      retry: why,
    }
  }
  const last = finalSound(noun)
  const why = last
    ? t(
        noun + " ends in " + last + ". Attach 이에요.",
        noun + " có phụ âm cuối " + last + ". Gắn 이에요.",
      )
    : t(noun + " ends in a vowel. Attach 예요.", noun + " kết thúc bằng nguyên âm. Gắn 예요.")
  return {
    question: t("Which ending fits " + noun + "?", "Đuôi nào hợp với " + noun + "?"),
    answer: ending(noun),
    other: last ? "예요" : "이에요",
    why,
    retry: why,
  }
}

export function tileTone(tiles: string[], i: number): Tone {
  if (i === tiles.length - 1) return "end"
  if (
    (tiles[i] === "이" && i === 1 && ["이름", "고향"].includes(tiles[0])) ||
    (tiles[i] === "저는" && (i === 0 || (tiles[0] === "네" && i === 1))) ||
    (i === 0 && !["에", "에서"].includes(tiles[1]))
  )
    return "topic"
  return "detail"
}

const workshops = [dayOne, dayTwo, dayThree, dayFour, dayFive, daySix]
export function greetingLesson(day: number, log: Log): GreetingStep[] {
  return workshops[day - 1]?.(log, languages(vietnamese(log))) ?? []
}

export const goals = [
  "Introduce yourself and ask a name",
  "Answer a café owner and ask for a seat",
  "Say where you’re from and ask back",
  "Talk about where you live",
  "Use the same pattern for your job",
  "Meet someone without a script",
]
