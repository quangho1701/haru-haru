# Haru · Everyday Korean

Haru is a phone-first Korean practice site for an absolute beginner. [Start Greetings, Day 1](https://haru-everyday-korean.vercel.app/#course/lesson/1) or choose **Today → Start lesson**. Tap the name to change your Korean spelling. Switch between English and **Tiếng Việt** inside the lesson. The clock pauses the session. **Save and close** keeps the current step. In the public Vercel version, use the same browser to resume.

**Days 1–12 teach three sentences each.** First, hear and learn one word at a time. Follow the matching colors in “I am Quang” and “I Quang am”. Put the Korean pieces in order and say your line before moving on. **Record myself → Stop** keeps the take on your device. Listen again or choose **Chấm phát âm** for a score. The next sentence never requires a paid check. **Review words** reopens the meanings. Writing and Hangul are separate options in **Practice**.

Day 1 teaches a polite hello, your name and how to ask the other person’s name. [Day 7](https://haru-everyday-korean.vercel.app/#course/lesson/7) reuses 저는 in “I like BTS”. Choose coffee, music or another favorite and put it before 좋아해요. The audio, sentence and scoring target change together. Each lesson ends with an optional three-turn call using that day’s sentences. Unrated sentences return in Review the following day.

For the standard Vietnamese name spelling 꽝, the final ㅇ sounds like *ng*. Use **저는 꽝이에요** in everyday polite speech and **저는 꽝입니다** for a formal introduction. The alternative spelling 광 takes the same ending. Contrast 민지, which ends in a vowel and takes 예요. See [the workshop analysis and comparison of nine courses](Greetings%20research.md) for the sources, twelve-day progression and checks for understanding.

**Quick practice → Conversation** lets you practice either side of a role-play or choose **Ask Haru** to begin with your own question. Each mode keeps its own messages while you stay in the practice session.

**Course** has 180 lessons across six 30-day sections. **Practice** lets you choose a topic and train one skill or revisit a Hangul set. **Notebook** keeps saved lines, completed lesson phrases and writing. A tap on the streak opens your progress. The profile button opens settings and the learning guide, including a Vietnamese quick start.

**[Review](https://haru-everyday-korean.vercel.app/#review)** offers spaced retrieval with FSRS-7. Begin with **Learn 3 words** or the due queue. Choose **Review settings → Tiếng Việt** for Vietnamese word prompts and example translations. Try saying or typing the Korean before revealing the answer. Use **Again** for a miss, **Hard** for an effortful success, **Got it** for a regular success and **Easy** for instant recall. **Try in sentences** offers an extra fill-in exercise after a word round.

See [Hướng dẫn và cơ sở thiết kế](Learning%20design.md) for the ten-minute routine and [Ôn cách quãng](Spaced%20repetition.md) for learning research, workload simulations, settings, upgrade behavior and measurement limits.

## Speaking practice

On a phone, scan the **private Haru QR** with the camera and open the page in Safari or Chrome. Look for **Đã mở luyện nói AI** under the topic selector. You can also open [Practice](https://haru-everyday-korean.vercel.app/#practice), select **Mở luyện nói AI trên máy này** and enter the code printed under the QR. Give the browser microphone permission when prompted. Use the same browser for your next session.

The QR and its fallback code grant access to billable features. Keep them private. A paired browser receives a secure, HTTP-only cookie valid for 30 days. Use **Profile → Khóa trên máy này** to remove it earlier. Pairing is separate from learning progress, which stays in the current browser on Vercel.

**Practice → Speak aloud** works within a lesson or on its own. Use **Record myself → Stop**. Pitch comparison and replay run in the browser. Choose **Chấm phát âm** to submit one take to [Lingolix v4](https://lingolix.com/en/api-portal/docs). Tap a syllable to replay that part. **Luyện riêng** opens a short sound exercise when an isolated example exists. Return to the phrase and record again to compare scores. **Tự nói** uses Just Talk mode without an expected sentence.

**Practice → My sounds** shows the last seven days, recent phrases and exercises selected from up to 200 attempts. Each attempt keeps a date, a course ID if applicable, rounded overall score, model version and up to six practice targets. The summary syncs with the normal progress log. Free speaking keeps no transcript or custom sentence. Use **Xóa lịch sử nói** to clear this history. Local recording, permission failure and rejected audio never create a grade.

**In-lesson Live practice** starts only after **Start OpenAI call**. The partner uses the lesson’s sentence patterns. The speaker’s name changes to Haru in introductions. A turn prompt tells you what to say, with the Korean hidden until you ask for a hint. The call ends after three learner turns or 90 seconds. Turn detection and transcripts can be inaccurate. Live audio is sent to OpenAI and incurs charges. Choose **Finish without a call** to skip it.

**Practice → Live conversation** starts a Korean role-play for the selected day only after **Bắt đầu gọi**. The browser negotiates [Realtime WebRTC](https://developers.openai.com/api/reference/resources/realtime/subresources/calls/methods/create) through the server. The app enables the microphone during learner turns and closes after four replies, 90 seconds, a long idle period, leaving, pausing or hiding the tab. After the call, coaching on the transcript and scoring individual takes are separate, optional requests. The existing guided conversation remains available.

For local use create a private, ignored `.dev.vars` in the project root, with one variable per line. Omit either key to disable its provider.

```dotenv
LINGOLIX_API_KEY=
OPENAI_API_KEY=
```

Run `npm run dev -- --host 127.0.0.1 --port 5184` and open [Speak aloud](http://127.0.0.1:5184/#practice/shadow/1). The built local Worker also loads this file via `npm start -- --port 5185`. Restart after changing keys. Never bundle the file with the static site, sync it or include it in archives.

The Cloudflare Worker accepts same-origin POSTs on loopback. Remote use defaults to off. Only enable on a private HTTPS Worker behind trusted identity middleware that strips client-supplied identity headers. Configure the two keys as Worker secrets and set `HARU_SPEECH_OWNER` to the permitted user ID. Both deployments have per-instance burst limits. Keep provider spending caps in place. The browser never receives long-lived provider keys. Clips go to Lingolix only on request. Live microphone audio streams directly to OpenAI. GPT feedback uses the Responses API with `store: false` and bounded text input. Provider data handling and charges still apply.

Lingolix supplies word verdicts, IPA estimates and syllable scores. Haru highlights missing or extra syllables, or the lowest-scoring syllable in a flagged word as a place to check. A specific sound substitution is suggested only for a single recognizable IPA difference. Local pitch uses a periodicity estimate and relative semitones. The graph compares normalized timelines, not aligned syllables. It does not measure airflow or certify a native accent. Timing from the service is approximate.

## Vercel build

The linked project is `haru-everyday-korean`. The browser entry and protected Node function live in `deploy/vercel`. Only the canonical HTTPS origin in `speech.ts` accepts device pairing or paid requests. Both speech providers share the validation and cost controls in `lib/speech-server.ts`.

For the existing linked workspace run `npm run build:vercel -- ../.work/haru-vercel` in this repository. From that linked directory, `vercel deploy --prebuilt --prod --skip-domain` stages just the build output. Check the new deployment and use `vercel promote <deployment-url>` to assign the production domain. A plain `npm run build:vercel` writes to the repository's own ignored `.vercel/output` on a new checkout.

Configure `LINGOLIX_API_KEY`, `OPENAI_API_KEY` and `HARU_DEVICE_SECRET` as production Secrets on Vercel. The last value is a random 32-byte key encoded as 64 lowercase hexadecimal characters. Generate and keep it outside the web root and Git. The private code is the first 24 hex characters of HMAC-SHA256 over `haru-v1/pair`, keyed by that 64-character string. The QR adds `#pair/` and the code to the site's root URL. To revoke all access, replace the device secret, redeploy and issue a new QR. Avoid logging codes, request contents or private links.

## What runs where

- The app uses Vinext, React, TypeScript, the Sites Cloudflare Worker integration and a private D1 binding named `DB`. The relational schema is in `db/schema.ts` and `drizzle`.
- Vercel stores progress in the browser. The schedule and typed feedback run locally. Reviews use the existing MP3s. The server function handles device access and the requested AI speaking features.
- `course/review.ts` uses the FSRS-7 model in `ts-fsrs` and reads old due dates. `course/deck.ts` handles priority, workload, the 7-day forecast and recall statistics. `course/vocabulary.vi.json` maps audio IDs to a Korean target, its Vietnamese meaning and a translation of the example. The 180 writing targets share 176 schedules. There are three phrase goals per lesson, with older example cards retained for existing learners.
- The browser keeps the active account’s progress locally and syncs fields with the same account when online. The private site supplies identity to `app/api/progress/route.ts`. Local preview can run without an account. Independent self-hosting would need a trusted identity provider and removal of any incoming spoofed identity headers.
- `course/days.json` contains 180 original five-turn conversations with two reply paths, notes, writing words and missions. Each day has eight lines in order. They are opening, responses A and B, reactions A and B, return question, final answer and writing target. Each line holds a stable audio ID, Hangul, English meaning and optional reading hint. From Day 13 the three regular review targets are the opening, response A and return question. `course/letters.json` holds the 30 tracing and listening sets.
- `course/greetings.ts` aligns words and meanings, selects the teaching order and supplies prompts in English and Vietnamese. `course/greeting-lines.ts` holds the editable words, grading references and live roles. The formal name card `1-10` is independent of `1-9` (everyday speech) and `1-1` (the original example). A changed noun resets the take for that target.
- The `g-*.mp3` files cover vocabulary, endings and preset sentences. For another Hangul name, city, country, role or favorite, audio depends on a Korean device voice. Custom sentences have no prerecorded pitch reference. Only an explicit score request sends the clip and the target for grading, which may include the chosen detail. Use a sample if preferred. The original workshop recording and screenshots are outside this repository.
- `course/dialogue.ts` combines curated response paths, Korean language patterns and on-device cosine similarity. The Korean token weights load only for conversation practice. If they cannot be downloaded, phrase matching still works. The model retrieves a finite response and can misunderstand novel statements. ChatGPT role-play is optional. It opens separately after the learner explicitly copies a lesson-only prompt.
- The guided voice examples in `public/voices` are synthetic Korean from [Supertonic 3](https://huggingface.co/Supertone/supertonic-3). No voice model is shipped with the app. Browser dictation may process speech online. Typed replies and example buttons remain available.
- The Apache-licensed [Korean static embedding](https://huggingface.co/kekeappa/kor-static-embedding-128) is stored in `public/brain` with its vocabulary. We converted each 128-dimensional vector to signed 8-bit values with a separate 32-bit float scale per token. The matching code normalizes pooled vectors. The model does not evaluate pronunciation.
- Original art was made with the built-in ImageGen tool. Font, icon and model licenses are in `public/credits`. Content and audio in this project are ready to serve. No external inference key, workshop recordings, model-generation setup or third-party music is required.

## Local development

Use Node.js 24 or later and the checked-in dependency lockfile. From this directory, install dependencies with `npm ci` on a fresh standalone checkout and run `npm run build`. Apply a migration only once to a fresh local database.

```shell
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_conscious_miracleman.sql
npm run dev -- --port 5184
```

For a local sign-in test, visit `/signin-with-chatgpt?return_to=/` on the development server. The local identity is simulated. Use `npm start -- --port 5185` for a built Worker preview. It runs on loopback and does not simulate a signed-in user. The private hosted site has a separate database.

## Checks

```shell
node node_modules/typescript/bin/tsc --noEmit
npm test
npm run simulate -- --compare
npm run build
```

With a local unsigned preview running on port 5184, run the browser checks below. Set `HARU_BASE` to a different loopback URL to test a local build. The suite uses temporary profiles and blocks external requests. It covers calendar changes, audio, rating, undo, migration, visual layout and automated accessibility checks.

```shell
npm ci --prefix e2e
node e2e/node_modules/playwright/cli.js install chromium webkit
npm --prefix e2e test
```

After a content edit, listen to the corresponding audio files. Keep saved item IDs stable so a learner’s notes and review history still refer to the intended material. Test a mobile lesson with a mistaken answer, a reload, a conversation, both sides of a role swap and the next day’s review. Test speech features with permission declined as well as with a device that supports them.


[Source code on GitHub](https://github.com/quangho1701/haru-haru)
