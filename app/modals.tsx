"use client"
import { useState } from "react"
import {
  Check,
  CircleHelp,
  CloudCheck,
  CloudOff,
  Copy,
  Download,
  ExternalLink,
  Smartphone,
} from "lucide-react"
import { Sheet, Reveal, Friend, Tip } from "./bits"
import { useHaru } from "./store"
import { days, speakingPrompt } from "@/course/model"
import { streak } from "@/course/state"

function Settings() {
  const { log, update, open, status, stored, readSetting, speed, autoplay } = useHaru()
  const [err, showErr] = useState("")
  const [install, toggle] = useState(false)
  const looks = ["haru", "cards", "listen", "speak", "write", "crown"]
  const desc = ["Smiling", "Flashcards", "Headphones", "Microphone", "Pencil", "Celebration"]
  return (
    <Sheet title="Your settings" close={() => open(null)}>
      <div className="setting-row">
        <label htmlFor="name">What should Haru call you?</label>
        <input
          className="entry"
          id="name"
          value={String(log.name?.value ?? "")}
          placeholder="Your name · optional"
          autoComplete="given-name"
          maxLength={24}
          onChange={(e) => update({ name: e.target.value })}
        />
        <small>
          Use Hangul for a personalized introduction in lesson one. You can also use an example
          name.
        </small>
      </div>
      <div className="setting-row">
        Your Haru
        <div className="profile-pics">
          {looks.map((s, i) => (
            <button
              key={s}
              aria-label={desc[i] + " avatar"}
              aria-pressed={(log.avatar?.value ?? 0) === i}
              onClick={() => update({ avatar: i })}
            >
              <Friend size={56} kind={s} />
            </button>
          ))}
        </div>
      </div>
      <div className="setting-row settings-group">
        Romanization
        <div className="seg">
          {["auto", "on", "off"].map((s, i) => (
            <button key={s} aria-pressed={readSetting === s} onClick={() => update({ reading: s })}>
              {["First 14 days", "Always", "Never"][i]}
            </button>
          ))}
        </div>
        <small>
          Letter hints such as “annyeong” help you start reading. Follow the audio for
          pronunciation.
        </small>
      </div>
      <div className="setting-row">
        Listening speed
        <div className="seg">
          {[1, 0.8].map((s, i) => (
            <button key={s} aria-pressed={speed === s} onClick={() => update({ speed: s })}>
              {["Natural", "Gentle · 0.8×"][i]}
            </button>
          ))}
        </div>
      </div>
      <div className="option">
        <div className="option-name">
          Play conversation replies<small>Hear Haru’s next turn after you respond.</small>
        </div>
        <button
          className="toggle"
          role="switch"
          aria-checked={autoplay}
          aria-label="Play conversation replies"
          onClick={() => update({ say: !autoplay })}
        >
          <i />
        </button>
      </div>
      <div className="settings-group">
        <div className="sync-line">
          {status === "Synced" ? <CloudCheck /> : <CloudOff />}
          {status}
          {!stored ? " · Browser storage unavailable" : ""}
        </div>
        <small>
          {status === "Synced"
            ? "Progress, preferences and your notebook sync to your private site."
            : status === "On this device"
              ? "This preview saves in your browser. The private site also syncs progress when signed in."
              : "Haru saves locally first and retries sync when you return."}
        </small>
        <button
          className="dialog-link"
          onClick={() => {
            try {
              const url = URL.createObjectURL(
                new Blob(
                  [
                    JSON.stringify(
                      { app: "Haru", date: new Date().toISOString(), progress: log },
                      null,
                      2,
                    ),
                  ],
                  { type: "application/json" },
                ),
              )
              const a = document.createElement("a")
              a.href = url
              a.download = "haru-progress.json"
              a.click()
              setTimeout(() => URL.revokeObjectURL(url), 5000)
            } catch {
              showErr("Download unavailable in this browser.")
            }
          }}
        >
          <Download />
          Download my progress
        </button>
        {err && <p role="alert">{err}</p>}
        <button className="dialog-link" onClick={() => toggle(!install)} aria-expanded={install}>
          <Smartphone />
          Add Haru to your phone
        </button>
        {install && (
          <p>
            Open the private link in your phone’s browser. On iPhone, use Safari’s Share menu and
            choose Add to Home Screen. On Android, open Chrome’s menu and choose Add to Home screen.
          </p>
        )}
        <button className="dialog-link" onClick={() => open("about")}>
          <CircleHelp />
          Learning guide & privacy
        </button>
      </div>
      <button className="btn primary" onClick={() => open(null)}>
        Done
      </button>
    </Sheet>
  )
}
function Progress() {
  const { open, log, today, finished, due, go, day } = useHaru()
  const count = streak(log, today)
  const total = Object.keys(log).filter((k) => k.startsWith("active.") && log[k]?.value).length
  const hang = Object.keys(log).filter((k) => k.startsWith("hang.") && log[k]?.value).length
  const goals = Object.keys(log).filter((k) => k.startsWith("mission.") && log[k]?.value).length
  const achievements: [boolean, string, string][] = [
    [finished.length > 0, "haru", "First lesson"],
    [total >= 3, "listen", "3 study days"],
    [hang >= 6, "write", "6 sound sets"],
    [goals >= 1, "speak", "First mission"],
    [finished.length >= 30, "cards", "30 lessons"],
    [finished.length >= 180, "crown", "All 180"],
  ]
  return (
    <Sheet title="Your progress" close={() => open(null)}>
      <div className="mini-stats">
        <span>
          <b>{count}</b>Day streak
        </span>
        <span>
          <b>{total}</b>Active days
        </span>
        <span>
          <b>{goals}</b>Missions
        </span>
      </div>
      <div>
        <div className="stat-title">
          Korean course<span>{finished.length} / 180</span>
        </div>
        <div className="stat-track">
          <i style={{ width: finished.length / 1.8 + "%" }} />
        </div>
      </div>
      <div>
        <div className="stat-title">
          Hangul studio<span>{hang} / 30</span>
        </div>
        <div className="stat-track">
          <i style={{ width: (hang / 30) * 100 + "%" }} />
        </div>
      </div>
      <div>
        <h3>Stickers</h3>
        <div className="stamps">
          {achievements.map(([won, kind, name]) => (
            <span
              className={won ? "earned" : ""}
              key={kind}
              title={won ? "Collected" : "Keep practicing"}
            >
              <Friend kind={kind} size={67} alt={won ? "Collected" : "Locked"} />
              {name}
            </span>
          ))}
        </div>
      </div>
      <p>
        A finished lesson or practice round counts as an active day. A break resets your streak, but
        you keep your course progress and stickers.
      </p>
      {due.length > 0 && (
        <button className="btn primary" onClick={() => go("review", day, due.slice(0, 12))}>
          Review due phrases ({due.length})
        </button>
      )}
    </Sheet>
  )
}
function Handoff() {
  const { open, run, day } = useHaru()
  const scene = days[(run?.day || day) - 1]
  const prompt = speakingPrompt(scene)
  const [ok, set] = useState(false)
  const [manual, show] = useState(false)
  return (
    <Sheet title="Open-ended practice" close={() => open(null)}>
      <div>
        <h3>{scene.title}</h3>
        <p>
          Copy the scene prompt into a new ChatGPT conversation. You can use voice mode there for an
          improvised exchange.
        </p>
      </div>
      <Tip>
        Only the lesson and practice instructions are included. Your name, recordings, notes and
        chat history stay out of the prompt.
      </Tip>
      <button
        className="btn soft"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(prompt)
            set(true)
          } catch {
            show(true)
          }
        }}
      >
        {ok ? <Check /> : <Copy />}
        {ok ? "Prompt copied" : "Copy practice prompt"}
      </button>
      {manual ? (
        <>
          <p>Select the text and copy it.</p>
          <textarea
            readOnly
            aria-label="Practice prompt"
            onFocus={(e) => e.target.select()}
            value={prompt}
          />
        </>
      ) : (
        <Reveal label="Read the prompt">
          <p className="prompt-text">{prompt}</p>
        </Reveal>
      )}
      <a
        className="btn primary"
        style={{ textDecoration: "none" }}
        href="https://chatgpt.com/"
        target="_blank"
        rel="noreferrer"
      >
        Open ChatGPT <ExternalLink size={18} />
      </a>
      <small>
        ChatGPT opens separately. Paste the prompt there to start. You can keep practicing guided
        scenes here at any time.
      </small>
    </Sheet>
  )
}
function Guide() {
  const { open } = useHaru()
  return (
    <Sheet title="How to use Haru" close={() => open(null)} wide>
      <div className="about-copy">
        <h3>Ten minutes a day</h3>
        <p>
          Meet three useful lines. Listen for them in a short scene, sound out Hangul and write.
          Copy the rhythm, answer a question, then ask one back. Try once more with the hints
          hidden.
        </p>
        <p>
          Ten minutes across 180 days is 30 hours. Use that time to build confidence in specific
          situations. Advanced fluency takes sustained listening and real conversations beyond the
          lessons.
        </p>
      </div>
      <Reveal label="Hướng dẫn bằng tiếng Việt">
        <div className="about-copy" lang="vi">
          <p>
            <b>Ngày đầu.</b> Chọn Start lesson, nghe ba câu rồi nói theo. Chạm nút hình rùa để nghe
            chậm. Thay tên trong câu <span lang="ko">저는 민지예요</span> và hỏi lại{" "}
            <span lang="ko">이름이 어떻게 되세요?</span> (Bạn tên gì ạ?).
          </p>
          <p>
            <b>Đọc và viết.</b> Trong Hangul studio, chạm chữ để nghe, sau đó dùng ngón tay tô theo.
            Chọn Hangul keys để gõ mà không cần cài bàn phím. Gõ{" "}
            <span lang="ko">ㅇ ㅣ ㄹ ㅡ ㅁ</span> để viết <span lang="ko">이름</span> (tên).
          </p>
          <p>
            <b>Trò chuyện.</b> Chọn Conversation rồi Ask Haru để tự đặt câu hỏi ngay. Trong
            Role-play, hãy trả lời rồi hỏi lại. Get a hint hiện câu gợi ý. Switch roles giúp bạn chủ
            động mở lời. Muốn trò chuyện tự do hơn, chọn Open-ended practice in ChatGPT, sao chép
            lời dẫn và dán vào cuộc trò chuyện mới.
          </p>
          <p>
            <b>Ôn tập.</b> Thử nhớ trước khi mở đáp án. Chọn Again nếu quên, Got it nếu nhớ, Easy
            nếu rất dễ. Sau khoảng hai phút, Go to today’s lesson đưa bạn đến bài mới. Dùng Practice
            để ôn tiếp khi rảnh.
          </p>
          <p>
            <b>Duy trì mỗi ngày.</b> Bấm đồng hồ để nghỉ. Save and close lưu bước hiện tại. Để tập
            nói ngoài ứng dụng, thử mở một đoạn phim Hàn yêu thích và nghe xem có từ nào trong bài
            hôm nay không. Kiểm tra lại bằng phụ đề rồi đặt câu của riêng mình.
          </p>
        </div>
      </Reveal>
      <Reveal label="Take the lesson into real life">
        <p>
          Choose one phrase before watching a Korean show you enjoy. Listen for it without looking
          at subtitles, then check. Change one detail and say your version aloud. Once a week, try a
          checkpoint with a Korean speaker who wants to practice with you.
        </p>
      </Reveal>
      <Reveal label="How review works">
        <p>
          Use the memory cards honestly. Easy phrases wait longer. A phrase rated “Again” comes back
          at the end of your round and the next day. The first month starts with up to nine cards.
          After that you may see up to 15. Move on after about two minutes and come back to the rest
          in Practice.
        </p>
      </Reveal>
      <Reveal label="Voice, AI & privacy">
        <div className="about-copy">
          <p>
            Lesson voices are synthetic Korean speech from Supertonic 3. Shadowing records audio in
            this browser for playback. Haru does not upload these recordings. Leaving the activity
            discards them.
          </p>
          <p>
            Guided AI uses a small Korean text model on your device to match what you say to written
            examples. It can misunderstand. It doesn’t grade your accent or generate unrestricted
            answers.
          </p>
          <p>
            Voice typing in chat is optional. Your browser may send speech to its recognition
            service. You can use text or tap a reply instead. Chat messages remain in this session.
            Account progress, settings and notebook entries sync privately when connected.
          </p>
        </div>
      </Reveal>
      <Reveal label="Learning sources">
        <div className="about-copy">
          <p>
            Haru adapts the speak-first routine in the supplied workshop and{" "}
            <a href="https://everydaykorean.org/method/" target="_blank" rel="noreferrer">
              Everyday Korean
            </a>
            . The scenes and exercises are original.
          </p>
          <p>
            Explore the{" "}
            <a
              href="https://www.iksi.or.kr/lms/main/curriculum.do?locale=en"
              target="_blank"
              rel="noreferrer"
            >
              King Sejong Institute
            </a>
            , the{" "}
            <a href="https://krdict.korean.go.kr/m/eng" target="_blank" rel="noreferrer">
              Korean–English Learners’ Dictionary
            </a>{" "}
            and{" "}
            <a
              href="https://www.actfl.org/educator-resources/ncssfl-actfl-can-do-statements"
              target="_blank"
              rel="noreferrer"
            >
              ACTFL Can-Do Statements
            </a>{" "}
            for more practice and goals.
          </p>
          <p>
            <a
              href="https://onlinelibrary.wiley.com/doi/full/10.1111/lang.12479"
              target="_blank"
              rel="noreferrer"
            >
              Spacing
            </a>{" "}
            and{" "}
            <a href="https://pubmed.ncbi.nlm.nih.gov/18276894/" target="_blank" rel="noreferrer">
              retrieval research
            </a>{" "}
            inform the review cycle. Review dates depend on your ratings. You can revisit a phrase
            at any time.
          </p>
        </div>
      </Reveal>
      <Reveal label="Credits & licenses">
        <div className="about-copy">
          <p>
            Haru uses original illustrations made with ImageGen,{" "}
            <a
              href="https://huggingface.co/Supertone/supertonic-3"
              target="_blank"
              rel="noreferrer"
            >
              Supertonic 3
            </a>{" "}
            for Korean examples and a quantized version of{" "}
            <a
              href="https://huggingface.co/kekeappa/kor-static-embedding-128"
              target="_blank"
              rel="noreferrer"
            >
              kekeappa’s Korean text embeddings
            </a>{" "}
            under the{" "}
            <a href="/credits/apache-2.txt" target="_blank">
              Apache 2.0 license
            </a>
            .
          </p>
          <p>
            Fonts under the SIL Open Font License include{" "}
            <a href="/credits/nunito-OFL.txt" target="_blank">
              Nunito
            </a>
            ,{" "}
            <a href="/credits/fredoka-OFL.txt" target="_blank">
              Fredoka
            </a>{" "}
            and{" "}
            <a href="/credits/notosanskr-OFL.txt" target="_blank">
              Noto Sans KR
            </a>
            .{" "}
            <a href="/credits/lucide.txt" target="_blank">
              Lucide icons
            </a>
            .
          </p>
        </div>
      </Reveal>
      <button className="btn primary" onClick={() => open(null)}>
        Got it
      </button>
    </Sheet>
  )
}
export default function Modals() {
  const { modal } = useHaru()
  if (modal === "progress") return <Progress />
  if (modal === "settings") return <Settings />
  if (modal === "about") return <Guide />
  if (modal === "chatgpt") return <Handoff />
  return null
}
