# Testing and debugging

## How to run

```bash
cd Backend  && npm test        # 33 integration tests (Jest + Supertest + Socket.IO client)
cd Frontend && npm test        # 14 unit tests (Vitest)
cd Frontend && npm run lint    # ESLint (0 errors, 0 warnings)
```

The backend tests start an **in-memory MongoDB** (`mongodb-memory-server`, downloaded once), so they never touch the real database. Each test file uses its own database, which is emptied after every test and dropped at the end. To use an existing MongoDB server instead: `MONGODB_URI_TEST=mongodb://127.0.0.1:27017 npm test`.

**How the tests reach the app:** `Backend/app.js` builds the Express app without starting a server or connecting to a database, and `Backend/socket.js` attaches Socket.IO to any HTTP server. The tests start both on a random port and use the same code as production.

## Backend: 33 integration tests

Every test sends real HTTP requests (or socket events) and checks the **status code, the response body and what was stored in MongoDB**.

### `auth.test.js` (11)

| Test | Verifies |
| --- | --- |
| creates a user and stores a bcrypt hash | 201, name trimmed, stored password is a `$2b$10$…` hash, not the plain text |
| rejects invalid input with 400 (×4) | missing name, missing email, blank name, password under 6 chars; nothing saved |
| rejects a duplicate email | 400 "Email already exists", still only one user |
| invalid JSON body | 400 with a JSON message (not Express's HTML page) |
| login returns a token and user details | `token` (3-part JWT), `user_name` (first name), `full_name`, `email`, no password |
| login failures | 404 unknown email, 400 wrong password, 400 missing fields |
| protected routes | 401 without a header, with a forged token, and with a non-Bearer scheme |
| unknown route | JSON 404 |

### `contacts.test.js` (4)

| Test | Verifies |
| --- | --- |
| adds the contact to both users | case-insensitive email, both `contacts` arrays updated, exactly one chat created |
| rejects bad requests | yourself (400), already added from either side (400), unknown email (404), blank email (400); nothing extra created |
| regex characters | `.*@example.com` is treated literally (404), not as a pattern |
| contact list | no password fields; `lastMessage` is null at first, then holds the latest text; newest conversation first |

### `chat.test.js` (9)

| Test | Verifies |
| --- | --- |
| same chat from both sides | one chat per pair, whoever opens it |
| creates the chat if missing | empty `messages`, chat count increases |
| malformed contact id | 400 instead of a 500 |
| send saves and links | text trimmed, message id added to `chat.messages`, stored in the database |
| ordering | messages come back oldest → newest |
| validation | blank, missing, 2001-char text rejected; exactly 2000 accepted; malformed chat id 400; unknown chat 404 |
| outsiders | a user not in the chat gets 403 and nothing is saved |
| clear chat for me only | my view is empty, the other person still has both messages, nothing deleted from the database, my contact preview is hidden, new messages still appear |
| clear chat permissions | outsiders 403, malformed id 400, the old delete-everything route is gone (404) |

### `socket.test.js` (6)

| Test | Verifies |
| --- | --- |
| token required | missing or forged tokens are refused with "Unauthorized" |
| online / offline | `online-users` on connect, `user-online` to others, `user-offline` on disconnect, `lastSeen` saved |
| multiple tabs | closing one of two tabs doesn't mark the user offline |
| message delivery | `receive-message` reaches both people and **not** a third user |
| typing | `typing` and `stop-typing` reach the other person with `{ from, chatId }` |
| contact added | the added user gets `contacts-updated` |

### `security.test.js` (3)

Regression tests for the findings of the Code0 Security Reviewer (README, task 4). All three **failed on the old code** before the fix.

| Test | Verifies |
| --- | --- |
| private rooms | a third user who sends `join-chat` with `user:<victimId>` or the chat id still receives **none** of the victim's messages |
| user list | `GET /api/auth/` no longer exists (404), so nobody can download every user's id, name and email |
| malformed typing events | `typing` / `stop-typing` with `null`, a string or an object as `to` are ignored; the server stays up and still relays a valid event |

### Do the tests catch real bugs?

To check, I removed two protections on purpose and re-ran the suite:

1. Put the old `join-chat` handler back in `socket.js` → the "does not let a user join someone else's private room" test **failed**.
2. Removed the "is this user part of the chat?" check from `addMessage` → the "does not let someone outside the chat post" test **failed**.

With the code restored, all 33 passed again.

## Frontend: 14 unit tests

| File | Verifies |
| --- | --- |
| `src/store/slices.test.js` (8) | A message arriving from both the HTTP reply and the socket is stored once. The message list is replaced or cleared correctly. The contact with the newest message moves to the top. A cleared chat loses its preview. Unread counts go up and clear, and clearing one contact leaves the others' counts alone (a test written by Code0: it fails if `clearUnread` wipes every count, which the older test missed). Saved state from the older version (no `unread` field) still works. Each alert gets a new id so its timer restarts. |
| `src/utils/utils.test.js` (6) | Message grouping (day separators, new group on sender change or 5-minute gap). "Today" / "Yesterday" labels. "last seen" text. Avatar initials. Same calendar day versus a 24-hour window. |

## End-to-end check (two browsers)

The full stack (API, MongoDB, built React app) was driven by two browser users at once, one desktop-sized and one phone-sized, through **29 checks, all passing with no console errors**:

- Logged-out `/chat` redirects to `/login`. Signup pre-fills the email on the login page.
- Add contact: an unknown email shows an error, upper-case input still matches, and the other user's list updates live.
- Online dot; "typing…" in the contact list; the sent message appears once; unread badge (2) and tab title "(2) WhatsUp" for the receiver; preview shows the last message.
- Opening the chat clears the badge. The typing bubble shows in the open chat; the reply arrives live; the header shows "online".
- The send button is disabled while empty. A page reload restores the open chat.
- Clear chat empties only my side. The mobile back button works.
- Logout clears the saved session, contacts and open chat; `/chat` then redirects to `/login`; the other user sees "last seen today at …".
- A 401 from the API, and a token that had already expired, both log out with "Your session expired".

## Bugs found and fixed

| Problem | How it was found | Fix |
| --- | --- | --- |
| The red "logout" icon deleted **every message for all users** | Reading the code: it called `DELETE /api/messages` | Real logout. The global delete route was replaced by a per-user "clear chat". |
| `/chat` crashed when logged out | Opening the page in a fresh browser | Route guards redirect to `/login` |
| The last message was hidden behind the input box | Visual check | Flexbox layout; the input takes its own space |
| After a reload, the open chat showed no messages | Reloading during a chat | The chat is fetched again on load |
| Empty messages caused a 500 | Sending spaces | Validated in the UI and the API (400) |
| `GET /api/auth/` returned password hashes | Code review | `.select("-password")`, later the route was removed (below) |
| Anyone logged in could post into any chat | Code review, now covered by a test | Participant check (403) |
| Malformed ids caused 500 errors | Writing the tests | `mongoose.isValidObjectId` check (400) |
| Invalid JSON returned an HTML error page | Writing the tests | JSON error handler in `app.js` |
| Login could fail with a 500 if `JWT_SECRET` was missing, while the middleware silently used `'secret'` | Code review | The server refuses to start without `JWT_SECRET`; no fallback |
| The server kept running with no database after a failed connection | Code review | `connection.js` rethrows, `index.js` exits |
| Database password committed in git history | Repository audit | Removed from history; the password should be rotated in Atlas |
| Any user could join another user's private room with `join-chat` and read their messages | Code0 Security Reviewer, reproduced by `security.test.js` | `join-chat` removed; events go only to `user:<id>` rooms the server assigns |
| `GET /api/auth/` listed every user's id, name and email without login | Code0 Security Reviewer, reproduced by `security.test.js` | Route removed (the frontend never used it) |
| A `typing` event with a `null` payload crashed the whole Node process | Code0 Security Reviewer; reproduced with a real server process and by `security.test.js` | Payload shape is checked before use |
| 11 of 13 dependency advisories (`npm audit`) | Code0 Security Reviewer | `npm audit fix` (no breaking upgrades); 33/33 tests still pass |

## Known limitations

See [Known limitations in the README](../README.md#known-limitations).
