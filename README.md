# Mystery Message

An anonymous messaging app. Sign up, get a public link, and anyone can send you a message without creating an account. You read the messages on your own dashboard.

On top of the basic app, there's an AI layer built with the Vercel AI SDK and Google Gemini: **message suggestions** that stream in as you watch, **moderation** that checks every message before it's delivered, and **rate limiting** on every AI-backed endpoint.

**Live demo:** https://mystery-message-beta-ten.vercel.app

---

## Features

### Core
- **Sign-up with email verification.** You get a 6-digit code by email (Resend + React Email) and must enter it before you can sign in.
- **Credentials auth** with NextAuth: bcrypt-hashed passwords and JWT sessions.
- **A public link** (`/u/<username>`), where anyone can send you a message with no login needed.
- **A dashboard** where you can copy your link, see your messages, delete them, and turn incoming messages on or off.
- **Route protection** in middleware: signed-in users are sent away from the landing and auth pages, and signed-out users are sent away from the dashboard.

### AI
- **Suggested questions, streamed in as they're written.** The sender picks a *vibe* (friendly, funny, deep, curious) and gets three questions that fit it and, where the recipient's username hints at an interest, that too.
- **Structured output.** The model returns JSON in a fixed format defined by a Zod schema, not free text that has to be split apart.
- **Moderation on every message.** An LLM classifier checks each message before it's saved, and blocks harassment, hate, sexual content, threats, spam and sharing private details.
- **Rate limiting** (Upstash Redis, sliding window): 5 suggestion requests per minute and 10 messages per minute, per IP.

---

## Tech stack

| Area | Tools |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript |
| Auth | NextAuth.js v4 (Credentials provider, JWT) |
| Database | MongoDB Atlas + Mongoose |
| AI | Vercel AI SDK v7 (`ai`, `@ai-sdk/react`, `@ai-sdk/google`), Gemini Flash Lite |
| Rate limiting | Upstash Redis + `@upstash/ratelimit` |
| Validation | Zod v4, React Hook Form |
| Email | Resend + React Email |
| UI | Tailwind CSS v4, shadcn/ui, Embla Carousel, lucide-react |
| Hosting | Vercel |

---

## How the AI features work

### Suggested questions: `POST /api/suggest-messages`

```
page (useObject) ──{ username, vibe }──▶ route
                                          1. rate limit (5/min/IP)          → 429
                                          2. validate body with Zod         → 400
                                          3. streamText + Output.object(schema)
page ◀──── JSON streamed as text ─────── 4. createTextStreamResponse
(object.suggestions fills in live)
```

- **Fixed format with streaming.** `streamText({ output: Output.object({ schema }) })` sends the Zod schema to Gemini as a response schema, so the model can only produce JSON in that shape. On the page, `useObject` reads the half-finished JSON as it arrives, so the suggestion buttons fill in live. When the stream ends, the result is checked against the same schema again.
- **One shared schema.** `src/schemas/suggestMessagesSchema.ts` is imported by both the route and the page, so the server and client can't disagree about the format.
- **Defending the prompt against injection.** No free text from the sender ever reaches this prompt. The vibe is a `z.enum` that maps to instructions written on the server, and the username has to pass the same check used at sign-up.
- **The prompt is split in two.** Fixed rules (safety, length) go in `system`, and the details of each request (vibe, username) go in `prompt`.
- **Handling failures:** `maxRetries: 1`, a 15-second timeout, and server-side `onError`/`onFinish` logging. The page shows a clear message in each case: a 429 (the server's own text), a network failure, or JSON that didn't match the schema (for example, after a timeout part-way through the stream).

### Moderation: `POST /api/send-message`

```
1. rate limit (10/min/IP)                 → 429
2. validate { username, content ≤ 500 }   → 400
3. user exists & is accepting messages    → 404 / 403
4. moderateMessage(content)
     blocked   → 422 "flagged for <category>"
     unchecked → log a warning, deliver anyway (fail open)
     allowed   → continue
5. save message
```

- **Cheapest checks first.** Rate limiting, validation and database checks all run before the paid Gemini call. Because of the 500-character limit, no single moderation call can cost much.
- **Classification with a fixed set of answers.** `generateText` + `Output.object` with a short `reason` followed by a `category` enum. The reason comes first, so the model explains before it decides. There's no separate `flagged` boolean, because it could contradict the category. `temperature: 0` keeps verdicts consistent.
- **Defending against injection.** The message is wrapped in `<message>` tags, and any such tags the sender typed are removed first. The system prompt tells the model to treat the message as content to classify, never as instructions. Even if an injection worked, the worst outcome is `none` (the message gets delivered), because the model can only answer with one of the allowed categories.
- **The helper reports, the route decides.** `moderateMessage()` returns `allowed | blocked | unchecked`. The route sets the policy: if Gemini is down, the message is **delivered anyway and a warning is logged**, so an outage doesn't break the app's main feature. Switching to rejecting messages when the check can't run is a one-line change.
- **The sender sees only the category, never the model's reason.** The reason goes to the server logs.

---

## Getting started

### Prerequisites
- Node.js 20+
- A MongoDB connection string ([MongoDB Atlas](https://www.mongodb.com/atlas))
- A [Resend](https://resend.com) API key
- A Gemini API key from [Google AI Studio](https://aistudio.google.com)
- An [Upstash](https://upstash.com) Redis database (the free tier is enough)

### Environment variables

Create `.env.local` in the project root:

```bash
MONGODB_URI=your_mongodb_connection_string
NEXTAUTH_SECRET=a_long_random_string
RESEND_API_KEY=your_resend_api_key
GOOGLE_GENERATIVE_AI_API_KEY=your_gemini_api_key
UPSTASH_REDIS_REST_URL=your_upstash_rest_url
UPSTASH_REDIS_REST_TOKEN=your_upstash_rest_token
```

If you already have the project deployed and linked on Vercel, you can pull the Production values instead:

```bash
npx vercel env pull .env.vercel --environment=production
```

### Run

```bash
npm install
npm run dev
```

Open http://localhost:3000. If you're already signed in, you'll be redirected to `/dashboard`, so use a private window to see the landing page.

---

## Application flow

1. **Landing page** (`/`): what the app does, and a "Create your link" button.
2. **Sign up** (`/sign-up`) → **verify** (`/verify/<username>`) with the emailed code → **sign in** (`/sign-in`).
3. **Dashboard** (`/dashboard`): copy your public link, turn incoming messages on or off, read and delete messages.
4. **Public page** (`/u/<username>`): anyone can pick a vibe, get suggested questions, and send an anonymous message.

---

## API routes

| Route | Auth | Purpose |
|---|---|---|
| `POST /api/sign-up` | none | Create an account and email a verification code |
| `POST /api/verify-code` | none | Verify the emailed code |
| `GET /api/check-username-unique` | none | Live username availability check |
| `/api/auth/[...nextauth]` | none | NextAuth sign-in and session |
| `POST /api/send-message` | none | Send an anonymous message (rate-limited and moderated) |
| `POST /api/suggest-messages` | none | Stream 3 suggested questions (rate-limited) |
| `GET /api/get-messages` | required | Fetch your own messages |
| `GET/POST /api/accept-messages` | required | Check or turn incoming messages on and off |
| `DELETE /api/delete-message/[messageid]` | required | Delete one of your messages |

---

## Project structure

```
├── components/
│   ├── Navbar.tsx, MessageCard.tsx
│   └── ui/                              # shadcn/ui primitives
├── emails/VerificationEmail.tsx         # React Email template
└── src/
    ├── app/
    │   ├── (app)/page.tsx               # Landing page
    │   ├── (app)/dashboard/             # Protected dashboard
    │   ├── (auth)/                      # sign-up, sign-in, verify
    │   ├── u/[username]/page.tsx        # Public send page (vibe picker + useObject)
    │   └── api/                         # Route handlers (see table above)
    ├── lib/
    │   ├── dbConnect.ts                 # Cached Mongoose connection
    │   ├── moderation.ts                # LLM moderation classifier
    │   ├── ratelimit.ts                 # Upstash limiters + client IP helper
    │   └── resend.ts
    ├── schemas/                         # Zod schemas (shared by client and server)
    │   ├── suggestMessagesSchema.ts     # Request { username, vibe } + response { suggestions[3] }
    │   ├── messageSchema.ts             # Message form + send-message request
    │   └── signUpSchema.ts, ...
    ├── model/user.ts                    # Mongoose User + Message
    ├── helpers/sendVerificationEmail.ts
    └── middleware.ts                    # Auth redirects
```

---

## Design notes and trade-offs

- **Why Gemini Flash Lite?** It's fast and cheap, and it spends no tokens on hidden reasoning. `gemini-flash-latest` returned 503 errors under load during development, and `gemini-2.5-flash-lite` has been retired.
- **Text stream instead of the UI message stream.** `useObject` needs the plain-text stream format, which has no way to report an error part-way through. So the page detects a cut-off stream itself, when the final JSON fails the schema check in `onFinish`.
- **Moderation can block harmless messages by mistake.** A blocked innocent message is worse for the user than a missed mild insult, so the category definitions are kept narrow and specific. Repeated or low-effort messages are left to rate limiting, not moderation, because the classifier only ever sees one message.
- **Sliding-window rate limits are approximate.** Requests in the previous minute count partly toward the current one, so the exact cutoff depends on timing.
- **Limits are per IP,** which limits the sender rather than how many messages one recipient gets.

---

## Deployment

Deployed on Vercel. Set all the variables from `.env.local` in **Project → Settings → Environment Variables**, plus `NEXTAUTH_URL` set to your production domain. To use preview deployments from branches, enable the variables for the **Preview** environment too.

---

## Roadmap

- Save token usage for each AI call over time (it's currently only logged), and add an optional daily budget cap
- A provider setting (switch models through an env var) with an automatic fallback when Gemini errors
- Rename `middleware.ts` to `proxy.ts` (Next.js 16 deprecation)
