# WhatsUp: real-time chat app (MERN + Socket.IO)

WhatsUp is a one-to-one messaging web app built with **MongoDB, Express, React and Node.js**, using **Socket.IO** for real-time delivery. Users sign up, add friends by email, and chat with instant delivery, online status, "last seen", typing indicators and unread badges, on desktop or phone.

**Repository:** https://github.com/vishnuvardhan15/whatsup · **Demo:** see [Screenshots](#7-screenshots), or run it locally with the steps in sections 5 and 6

![Chat view](docs/screenshots/08_desktop_chat.png)

---

## 1. Project description

**The problem:** many small groups (classmates, project partners, friends) want a lightweight, private web chat they can open in any browser without installing an app. A chat is only useful if it feels live: you need to know if the other person is online, whether they're replying, and which conversations have new messages.

**What WhatsUp does:** it gives each user a private contact list and one conversation per contact. Messages are saved to MongoDB and pushed to both people in real time, so the conversation stays in sync on every device and survives a page refresh.

## 2. Features and functionality

| Area | What you can do |
| --- | --- |
| **Accounts** | Sign up (name, email, password ≥ 6 chars), log in, stay logged in after a refresh. **Log out** from the top bar with a confirmation dialog. If the session token expires or is rejected, you're logged out automatically with a message. |
| **Contacts** | Add a contact by email (case-insensitive; the contact is added on **both** sides). Search your contacts. Each contact shows the **last message preview and time**, and the list is **sorted by most recent chat**. |
| **Messaging** | Send with Enter. Messages show a time, are **grouped** when sent close together, and are split by **Today / Yesterday** separators. Auto-scroll follows new messages, with a "jump to latest" button if you've scrolled up. |
| **Real time** | New messages appear instantly for both people. **Online dot**, **"last seen today at 10:42 PM"**, **"typing…"** in the list and header, and live contact list updates when someone adds you. |
| **Notifications** | **Unread count badges** per contact and the total in the browser tab title, e.g. `(3) WhatsUp`. |
| **Clear chat** | Clears a conversation **for you only**; the other person keeps their history (like WhatsApp). |
| **Responsive** | On phones the contact list and the chat take turns, with a back button. |

### Main user workflows

1. **Sign up → log in → add a friend by email → they appear in both contact lists.**
2. **Open a chat → type** (your friend sees "typing…") **→ send** → the message appears for both of you instantly and moves the chat to the top of the list.
3. **Receive a message in another chat** → that contact shows an unread badge and the tab title shows the count; opening the chat clears it.
4. **⋮ menu → Clear chat** → your view is emptied; your friend's isn't.
5. **Logout → confirm** → session, contacts and the open chat are cleared from the browser.

## 3. Technologies used

| Layer | Technology | Used for |
| --- | --- | --- |
| Frontend | **React 19**, Vite 6, React Router 7 | UI components, dev server and build, client-side routing with route guards |
| State | **Redux Toolkit 2**, React-Redux, **redux-persist** | Global state (auth, contacts, chat, messages, presence, alerts); saving the session to `localStorage` |
| Real time | **Socket.IO 4** (server + client) | Pushing messages, presence and typing events; rooms; auto-reconnect |
| Backend | **Node.js**, **Express 5** | REST API |
| Database | **MongoDB Atlas** with **Mongoose 8** | Schemas, `populate`, timestamps |
| Auth | **JWT** (`jsonwebtoken`), **bcrypt** | Stateless sessions, password hashing |
| Styling | CSS Modules, `react-icons`, MUI icons | Scoped component styles, icons |
| Testing | **Jest**, **Supertest**, **mongodb-memory-server**, socket.io-client, **Vitest** | API, database and real-time integration tests; frontend unit tests |
| Tooling | ESLint 9, nodemon | Linting, auto-restart in development |
| Hosting | Vercel (frontend), Render (backend) | Static SPA hosting; a long-running Node process for WebSockets |

## 4. Application architecture

```mermaid
flowchart LR
  subgraph Browser["Browser: React SPA (Vercel)"]
    UI[Pages and components] --> Store[Redux store<br/>redux-persist]
    UI --> Api[utils/api.js<br/>fetch + JWT, 401 → logout]
    Hook[useChatSocket hook] -->|dispatch| Store
    Hook --- Client[socket.io-client]
  end

  subgraph Server["Node.js: Express 5 + Socket.IO (Render)"]
    Routes[routes] --> Auth[authorize middleware<br/>jwt.verify]
    Auth --> Ctrl[controllers]
    Ctrl --> IO[socket.js<br/>rooms user:id · presence]
  end

  DB[(MongoDB Atlas)]

  Api -- "REST /api (JSON)" --> Routes
  Ctrl -- Mongoose --> DB
  IO -- "WebSocket events" --> Client
  Client -- "typing / stop-typing" --> IO
```

**Two channels:**

1. **REST API (HTTP):** anything that reads or changes data (sign up, log in, contacts, chat history, send a message, clear chat). The client always gets a clear status code.
2. **WebSocket (Socket.IO):** the server *pushes* events: new messages, who is online, who is typing, "your contacts changed".

**A message is saved first, then pushed.** `POST /api/message/send` validates the text, checks the sender is part of the chat, saves the message, then emits `receive-message` to both people's personal rooms (`user:<id>`). Each user's sockets (every open tab) join that room after the JWT handshake. The sender receives the message twice (HTTP reply and socket), and the Redux reducer ignores the duplicate by `_id`.

```mermaid
sequenceDiagram
  participant A as Sender (React)
  participant API as Express API
  participant DB as MongoDB
  participant IO as Socket.IO
  participant B as Receiver (React)
  A->>API: POST /api/message/send {chatId, text} + JWT
  API->>API: validate text (1–2000 chars), check sender is in the chat
  API->>DB: Message.create + push into chat.messages
  API->>IO: emit receive-message to user:A and user:B
  IO-->>B: receive-message (shown if the chat is open, otherwise unread +1)
  IO-->>A: receive-message (ignored: same _id)
  API-->>A: 201 {message}
```

### Data model

| Collection | Fields | Notes |
| --- | --- | --- |
| **User** | `name`, `email` (unique), `password` (bcrypt hash), `contacts: [User]`, `lastSeen` | Contacts are added both ways |
| **Chat** | `myId`, `contactId` (→ User), `messages: [Message]`, `clearedAt: Map<userId, Date>` | One chat per pair, found with `$or` in either direction. `clearedAt` hides older messages per user. |
| **Message** | `chatId` (→ Chat), `senderId` (→ User), `text`, timestamps | `createdAt` drives ordering, time labels and clear-chat filtering |

### Folder structure

```
whatsup/
├── Backend/
│   ├── index.js          starts the server: checks env, connects DB, listens
│   ├── app.js            Express app: middleware, routes, JSON 404/400 handlers
│   ├── socket.js         Socket.IO: JWT handshake, user rooms, presence, typing relay
│   ├── connection.js     mongoose.connect
│   ├── model/            user.js, chat.js, message.js
│   ├── controller/       authController.js, chatController.js
│   ├── routes/           authRoute.js (/api/auth), messageRoute.js (/api)
│   ├── middleware/       auth.js (verifies the JWT)
│   └── tests/            Jest + Supertest + socket.io-client
├── Frontend/
│   └── src/
│       ├── pages/        Login, Signup, Home
│       ├── components/   Nav, Contact (sidebar), Body (chat), MessageBox, Modal, Alert, Avatar…
│       ├── store/        Redux slices: auth, contacts, chat, messages, alert, presence
│       ├── hooks/        useChatSocket.js (socket events → Redux)
│       └── utils/        api.js, session.js (logout, token expiry), chat.js, format.js, timeline.js
└── docs/                 TESTING.md, screenshots
```

### REST API

| Method | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/signup` | | Register `{ name, email, password }` → 201 |
| POST | `/api/auth/login` | | `{ email, password }` → `{ token, user_id, user_name, full_name, email }` |
| POST | `/api/auth/logout` | | Acknowledges logout (the JWT is stateless; the client discards it) |
| GET | `/api/contacts` | ✓ | My contacts with `lastSeen` and `lastMessage`, newest chat first |
| POST | `/api/contact/add` | ✓ | `{ email }` → adds both ways, creates the chat |
| GET | `/api/chat/:contactId` | ✓ | Get (or create) the chat and its messages, oldest → newest |
| POST | `/api/message/send` | ✓ | `{ chatId, text }` → 201, then pushed to both users |
| DELETE | `/api/chat/:chatId/messages` | ✓ | Clear the chat for me only |
| GET | `/api/health` | | Health check |

**Socket events:** `online-users`, `user-online`, `user-offline {userId, lastSeen}`, `receive-message`, `typing` / `stop-typing {from, chatId}`, `contacts-updated`, `chat-cleared`. The client sends `typing` / `stop-typing {to, chatId}`; the server checks the payload shape and ignores anything else. Clients can't pick their own rooms: each socket is put in `user:<id>` by the server after the JWT check.

### Validation and error handling

- **Server:** required fields, password length, email trimming, message length 1–2000, ObjectId format (**400**); missing/invalid token (**401**); not a participant of the chat (**403**); unknown user/chat/route (**404**); invalid JSON body (**400** JSON, not an HTML page). The server **refuses to start** without `MONGODB_URL` and `JWT_SECRET`, and **stops** if it can't connect to the database.
- **Client:** every request goes through `apiFetch`, which attaches the JWT and turns error responses into readable messages. A **401 logs the user out** with "Your session expired". A failed send **puts your text back** in the input. Login and signup show "Cannot reach the server" if the backend is down, and check required fields and password length before submitting.

## 5. Setup and installation

**Prerequisites:** Node.js 18+ (20 LTS recommended) and a MongoDB database (a free [MongoDB Atlas](https://www.mongodb.com/atlas) cluster, or local MongoDB).

```bash
git clone https://github.com/vishnuvardhan15/whatsup.git whatsup
cd whatsup

# backend
cd Backend
npm install
cp .env.example .env        # then edit .env
cd ..

# frontend
cd Frontend
npm install
cp .env.example .env        # VITE_API_URL=http://localhost:3000
```

`Backend/.env`:

| Variable | Example | Notes |
| --- | --- | --- |
| `MONGODB_URL` | `mongodb+srv://<user>:<password>@<cluster>/whatsup` | From Atlas: Database → Connect → Drivers |
| `JWT_SECRET` | 64 random hex characters | `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `PORT` | `3000` | |

> `.env` files are git-ignored. Never commit real credentials.

## 6. Running the application

```bash
# terminal 1: API on http://localhost:3000 (auto-restarts on changes)
cd Backend && npm run dev

# terminal 2: React app on http://localhost:5173
cd Frontend && npm run dev
```

Open http://localhost:5173, sign up two users (use a private window for the second) and add each other by email to see real-time chat.

**Tests and lint:**

```bash
cd Backend && npm test                      # 33 API, database, Socket.IO and security tests
cd Frontend && npm test && npm run lint     # 14 unit tests, ESLint
```

Backend tests start an **in-memory MongoDB** automatically (downloaded once), so they never touch your real database.

**Deployment:**

- **Backend on Render** (Web Service): root `Backend`, build `npm install`, start `npm start`, env vars `MONGODB_URL` and `JWT_SECRET`. Render keeps the process running, which WebSockets need.
- **Frontend on Vercel:** root `Frontend`, framework Vite, env var `VITE_API_URL=https://<your-backend>.onrender.com`. `vercel.json` rewrites all paths to `index.html` so refreshing `/chat` works.
- In Atlas → Network Access, allow Render to connect.

## 7. Screenshots

| Login | Real-time chat |
| --- | --- |
| ![Login](docs/screenshots/01_login_desktop.png) | ![Chat](docs/screenshots/08_desktop_chat.png) |
| **Typing indicator and online status** | **Add a contact** |
| ![Typing](docs/screenshots/07_desktop_typing.png) | ![Add contact](docs/screenshots/05_add_contact_modal.png) |
| **Clear chat (for you only)** | **Logout confirmation** |
| ![Clear chat](docs/screenshots/11_clear_confirm.png) | ![Logout](docs/screenshots/12_logout_confirm.png) |

| Mobile: unread badge | Mobile: chat | Mobile: last seen |
| --- | --- | --- |
| <img src="docs/screenshots/06_mobile_list_unread.png" width="230"> | <img src="docs/screenshots/09_mobile_chat.png" width="230"> | <img src="docs/screenshots/14_mobile_last_seen.png" width="230"> |

## Testing and debugging

Full details in **[docs/TESTING.md](docs/TESTING.md)**. Summary:

- **33 backend integration tests** (Jest + Supertest) send real HTTP requests to the Express app backed by a real MongoDB. They check **status codes, response bodies and the database** (hashed passwords, both-way contacts, one chat per pair, message ordering, per-user clear). They also cover permissions (outsiders get 403) and Socket.IO behaviour: token-protected connections, presence with `lastSeen`, multi-tab presence, message delivery to both people and nobody else, typing relay. Three **security regression tests** cover the issues the Code0 Security Reviewer found (task 4 below).
- **14 frontend unit tests** (Vitest) for the reducers (duplicate messages ignored, contacts re-sorted, unread counts, alerts) and date/grouping helpers.
- **A 29-step two-user browser run** (desktop and phone) covering every workflow above.

## 8. AI development experience: Code0

I used the **Code0 (CodeZero) VS Code extension** on this repository for four tasks: understanding the typing indicator, hunting for a presence bug, writing a test for unread badges, and a security review of the backend. Screenshots of each session are in [`docs/screenshots/code0/`](docs/screenshots/code0/).

**Setup.** Code0 indexes the committed code on the default branch, so I first committed my work and opened the repo in Code0. The **Functions** view then grouped the code into features (e.g. "Chat Application Frontend" with `Body.jsx → MessageBox.jsx → api.js`), which was a quick way to see how the files connect. I ran it in **"asks first"** mode, so every file write and shell command showed me a diff or the exact command and waited for **Allow**.

**Providers.** I started on the free **OpenRouter** model. After the first task I hit its daily limit (50 requests), so for tasks 2–4 I switched the provider to **Claude** through the Claude Code CLI (`/login`), with the Sonnet model. I used four agents: **Code-Zero** (the lead agent) for explanations, **Bug Hunter**, **Test Writer** and **Security Reviewer**.

**What worked well.** Code0 traced behaviour across files and gave file and line references I could check. The Bug Hunter and Security Reviewer didn't only read code: they wrote small proof scripts and ran the real server with fake data before reporting, and they said clearly what they had *not* checked.

**Where I had to correct or check it.**
- In task 1 the step-by-step explanation was right, but its summary was wrong in two places (see task 1). I checked against the code.
- My prompts named `Backend/socket.js`, but Code0 ran on my local working copy, where the socket code was still inside `Backend/index.js`. It noticed the file didn't exist and found the code in `index.js`, so the line numbers in its answers refer to that file. The code now lives in `Backend/socket.js`.
- In task 3 Code0 installed Vitest with `--no-save`, so it wasn't in `package.json` and a fresh clone couldn't run the test. I installed it properly (`npm install -D vitest@3`). I had also picked the wrong agent: Bug Hunter instead of Test Writer. Bug Hunter wrote the test itself and said so, so I ran the task again with Test Writer, which reviewed the existing test instead of writing a duplicate.
- I didn't take any finding on trust. For task 3 I broke the code on purpose and watched the test fail. For task 4 I wrote my own tests that reproduced each serious finding **before** fixing it.

## 9. Tasks where I used Code0

| # | Task | Agent · provider | Outcome |
| --- | --- | --- | --- |
| 1 | Understand the typing indicator end to end | Code-Zero · OpenRouter | Understood and verified; summary errors corrected |
| 2 | Bug hunt: online status with two tabs open | Bug Hunter · Claude | No bug; single-server limit documented |
| 3 | Test that `clearUnread` clears only one contact | Bug Hunter, then Test Writer · Claude | Test added and reviewed; caught a case my own test missed |
| 4 | Security review of the backend | Security Reviewer · Claude | 3 serious issues reproduced, fixed and covered by tests |

### Task 1: How does the typing indicator work?

**Prompt:** *"Explain how the typing indicator works from `Frontend/src/components/MessageBox.jsx` to `Backend/socket.js` and the other user's screen. Why doesn't it send an event on every keystroke?"*

**How Code0 helped.** It read `MessageBox.jsx`, the server socket code, `useChatSocket.js` and `presenceSlice.js` (10 tool calls, 36 s) and walked through the flow with line numbers:
- `handleInputChange` sends `typing` on the first keystroke. After that it sends again only if `TYPING_REFRESH` (2.5 s) has passed. It schedules `stop-typing` after `TYPING_IDLE` (1.5 s) without typing.
- The server forwards the event only to the room `user:<to>`.
- The receiver stores it in Redux. It clears it after `TYPING_TIMEOUT` (4 s) in case `stop-typing` never arrives.

**What I verified independently.** I read the three files against the answer. The step-by-step part was right, but the summary had two mistakes:
- It said the client "waits for a pause of ≥2.5 s" before sending. In fact the **first** keystroke sends at once, then at most one event every 2.5 s.
- It said the server "fans out to all rooms". It sends to **one** room.

I then ran two users in two browser windows (normal and incognito). "typing…" appeared in the other user's chat header and contact list, and disappeared after I stopped. The backend test *"relays typing and stop-typing to the other person"* passes.

**Final outcome.** No code change was needed. I can explain the design: a throttle limits events while typing, and a debounce sends "stopped" after a pause.

<img src="docs/screenshots/code0/task1-typing-two-browsers.png" width="720" alt="Two browser windows: the right one shows 'vignesh typing…'">

More: [Code0's explanation](docs/screenshots/code0/task1-typing-explanation.png) · [Functions view of the repo](docs/screenshots/code0/task1-functions-view.png)

### Task 2: Bug hunt on online status with two tabs

**Prompt:** *"Use the Bug Hunter: in `Backend/socket.js`, is there any bug in how online status works when a user has two tabs open and closes one?"*

**How Code0 helped.** The Bug Hunter searched the code, then **ran the real server with Socket.IO clients** (database stubbed) and reported:

| Step | What another user received | `lastSeen` writes |
| --- | --- | --- |
| Two tabs open | one `online` event | 0 |
| One tab closed | nothing; a newly connected client still saw the user online | 0 |
| Both closed | one `offline` event | 1 |

Its conclusion was **no bug**, and it changed no files. The server keeps a count of open sockets per user, and only the last disconnect marks the user offline. It also flagged one real limit: the count is in server memory, so it is only correct with **one** server process.

**What I verified independently.**
- I opened one user in two incognito tabs and the other user in a normal window, and sent messages both ways. They arrived live.
- I logged out, and the other user saw *"last seen today at 1:17 AM"*.
- The backend test *"keeps a user online while another tab is still open"* passes.
- The multi-instance point is real, but the backend runs as a single Render web service.

**Final outcome.** No bug. The app runs as one server process, which this design needs; running several would need the Socket.IO Redis adapter. I also removed a leftover `Backend/vercel.json`, because Code0 pointed out that it suggested a serverless deploy, which can't keep WebSocket connections open.

<img src="docs/screenshots/code0/task2-bug-hunter-two-tabs.png" width="720" alt="Bug Hunter result table">

More: [last seen after logout](docs/screenshots/code0/task2-last-seen.png)

### Task 3: A test for unread badges

**Asked for:** a test proving that `clearUnread` in `contactSlice.js` clears only the contact you opened.

**How Code0 helped.** I ran this task twice.

**First run: Bug Hunter, selected by mistake.** I meant to use the Test Writer agent but had Bug Hunter selected. Bug Hunter wrote a 15-line Vitest test anyway and said so in its answer. I approved the file write after seeing the diff. The test:
- gives two contacts one unread message each,
- clears `alice`,
- expects `{ bob: 1 }` with no `alice` key.

It ran the test: **1 passed** (Vitest 3.2.7). It noted the test also catches a version that wipes **every** count.

**Second run: Test Writer.** I then asked the Test Writer agent: *"Use the Test Writer: add a Vitest test in Frontend/src/store/slices.test.js that checks clearUnread removes only that contact's unread count and leaves other contacts' counts alone."*
- It read the test file and the reducer, and ran the tests.
- It found that the test already existed, so it **changed nothing** instead of adding a duplicate.
- It explained what the test proves: `alice`'s entry is removed, not just set to 0, and `bob` still has 1.
- It listed two cases that are **not covered yet**: clearing a contact that has no unread count, and calling `clearUnread` when there is no `unread` object at all (the guard at `contactSlice.js:52`).

Its run shows "1 test file, 1 test" because Code0 works in my original working folder, where that was the only test file. The final project has 14 frontend tests.

**What I verified independently.**
- Code0 had installed Vitest with `--no-save`, so I installed it as a real dev dependency (`npm install -D vitest@3`). I ran `npm test` myself: 1 passed.
- I commented out `delete state.unread[action.payload]` in `contactSlice.js`. The test **failed**: `expected { alice: 1, bob: 1 } to deeply equal { bob: 1 }`. I restored the line and it passed.
- I then replaced the line with `state.unread = {}` (wipe every count). My **older** unread test still passed, but Code0's test failed. So it covers a case mine missed.
- During the Test Writer run, in the final project, I removed Code0's test and broke the reducer the same way. My older test *"counts unread messages per contact and clears them"* then failed with `expected 2 to be undefined`. So two tests now guard that line.

**Final outcome.** The test is in `Frontend/src/store/slices.test.js`, and all 14 frontend tests pass. Test Writer confirmed it covers what I asked for, and its two uncovered cases are the next tests to add.

<img src="docs/screenshots/code0/task3-test-writer-review.png" width="720" alt="Test Writer agent: the test already exists, what it checks, and what is not covered">

More: [Bug Hunter writes the test](docs/screenshots/code0/task3-test-written.png) · [test fails when the code is broken](docs/screenshots/code0/task3-mutation-fails.png) · [Test Writer prompt](docs/screenshots/code0/task3-test-writer-prompt.png)

### Task 4: Security review of the backend

**Prompt:** *"Use the Security Reviewer on the Backend folder: check auth, secrets and injection risks."*

**How Code0 helped.** The Security Reviewer (Claude Sonnet 5.5) worked in four steps. I approved each command before it ran.
1. Read every backend file.
2. Scanned git history for secrets.
3. Ran `npm audit`.
4. Tested exploits against the real server with fake data.

It rated the overall risk **critical**:

| # | Severity | Finding |
| --- | --- | --- |
| 1 | Critical | Any user could send `join-chat` with `user:<victimId>` and then receive that person's private messages and typing events |
| 2 | High | `GET /api/auth/` listed every user's id, name and email with no login (the ids are what #1 needs) |
| 3 | High | If `JWT_SECRET` was unset, tokens signed with the word `secret` were accepted |
| 4 | High | A `typing` or `stop-typing` event with `null` throws and stops the Node process |
| 5 | High | Vulnerable dependencies (`ws`, `socket.io-parser`, `engine.io`, `mongodb`…) |
| 6–8 | Medium/Low | No login rate limit; different login errors reveal which emails exist; presence visible to everyone; logout doesn't revoke the token; placeholder password-reset routes; emails compared case-sensitively |

It also listed what it checked and found fine: no database, command or HTML injection, bcrypt hashing, chat membership checks, and `.env` git-ignored.

**What I verified independently.**
- **Reproduced before fixing:** I wrote `Backend/tests/security.test.js` with one test each for findings 1, 2 and 4. **All three failed on the old code.**
- **Real crash:** I ran the server as a normal process and sent `typing` with `null`. Node exited with a `TypeError`.
- **Finding 3:** already fixed in this version. The server refuses to start without `JWT_SECRET` and has no fallback.
- **After the fixes:** 33/33 backend tests, 14/14 frontend tests, lint and build all pass.
- **Final check:** I put the old `join-chat` handler back, and the private-room test failed again.

**Final outcome.**
- **Fixed #1:** removed the `join-chat` handler and the frontend call. Messages already reach each person through their own `user:<id>` room, which the server assigns after the JWT check.
- **Fixed #2:** removed the `GET /api/auth/` route. The frontend never used it.
- **Fixed #4:** `typing` and `stop-typing` check the payload shape and ignore bad input.
- **Mostly fixed #5:** `npm audit fix` took the backend from 13 advisories to 2.
- **Not fixed yet:** the last 2 advisories, which need a major Mongoose upgrade, and findings 6–8.

<img src="docs/screenshots/code0/task4-security-findings.png" width="720" alt="Security Reviewer findings 1 to 4">

More: [findings 4–7](docs/screenshots/code0/task4-security-findings-2.png)


