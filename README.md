# Haru · Everyday Korean

Haru is a phone-first Korean practice site for an absolute beginner. Start from **Today**. Tap **Start lesson** and press **Play all three**. The clock pauses the session. **Save and close** keeps the current lesson step. Use the same signed-in account to resume on another device when sync has completed.

**Quick practice → Conversation** lets you practice either side of a role-play or choose **Ask Haru** to begin with your own question. Each mode keeps its own messages while you stay in the practice session.

**Course** has 180 lessons across six 30-day sections. **Practice** lets you choose a topic and train one skill or revisit a Hangul set. **Notebook** keeps saved lines, completed lesson phrases and writing. A tap on the streak opens your progress. The profile button opens settings and the learning guide, including a Vietnamese quick start.

See [Hướng dẫn và cơ sở thiết kế](Learning%20design.md) for a ten-minute routine, individual workshop references, the research behind the activities and realistic milestones.

## What runs where

- The app uses Vinext, React, TypeScript, the Sites Cloudflare Worker integration and a private D1 binding named `DB`. The relational schema is in `db/schema.ts` and `drizzle`.
- The browser keeps the active account’s progress locally and syncs fields with the same account when online. The private site supplies identity to `app/api/progress/route.ts`. Local preview can run without an account. Independent self-hosting would need a trusted identity provider and removal of any incoming spoofed identity headers.
- `course/days.json` contains 180 original five-turn conversations with two reply paths, notes, writing words and missions. Each day has eight lines in order. They are opening, responses A and B, reactions A and B, return question, final answer and writing target. Each line holds a stable audio ID, Hangul, English meaning and optional reading hint. The three regular review targets are the opening, response A and return question. `course/letters.json` holds the 30 tracing and listening sets.
- `course/dialogue.ts` combines curated response paths, Korean language patterns and on-device cosine similarity. The Korean token weights load only for conversation practice. If they cannot be downloaded, phrase matching still works. The model retrieves a finite response and can misunderstand novel statements. ChatGPT role-play is optional. It opens separately after the learner explicitly copies a lesson-only prompt.
- The guided voice examples in `public/voices` are synthetic Korean from [Supertonic 3](https://huggingface.co/Supertone/supertonic-3). No voice model is shipped with the app. The app uses browser audio playback, temporary local self-recording and optional browser speech recognition. A browser can process dictated speech online. Typed replies and example buttons remain available.
- The Apache-licensed [Korean static embedding](https://huggingface.co/kekeappa/kor-static-embedding-128) is stored in `public/brain` with its vocabulary. We converted each 128-dimensional vector to signed 8-bit values with a separate 32-bit float scale per token. The matching code normalizes pooled vectors. The model does not evaluate pronunciation.
- Original art was made with the built-in ImageGen tool. Font, icon and model licenses are in `public/credits`. Content and audio in this project are ready to serve. No external inference key, workshop recordings, model-generation setup or third-party music is required.

## Local development

Use Node.js 22.13 or later and the checked-in dependency lockfile. From this directory, install dependencies with `npm ci` on a fresh standalone checkout and run `npm run build`. Apply a migration only once to a fresh local database.

```shell
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_conscious_miracleman.sql
npm run dev -- --port 5184
```

For a local sign-in test, visit `/signin-with-chatgpt?return_to=/` on the development server. The local identity is simulated. Use `npm start -- --port 5185` for a built Worker preview. It runs on loopback and does not simulate a signed-in user. The private hosted site has a separate database.

## Checks

```shell
node node_modules/typescript/bin/tsc --noEmit
node scripts/check-course.mjs
npm run build
```

After a content edit, listen to the corresponding audio files. Keep saved item IDs stable so a learner’s notes and review history still refer to the intended material. Test a mobile lesson with a mistaken answer, a reload, a conversation, both sides of a role swap and the next day’s review. Test speech features with permission declined as well as with a device that supports them.


[Source code on GitHub](https://github.com/quangho1701/haru-haru)
