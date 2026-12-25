VALUES: A modern real-time board-game app where humans and LLM/coding agents join the same rooms through a public agent contract (README.markdown, the first paragraph; the ratings rule in docs/arena.md adds: read a rating as "plays on this server", not as proof of strength).

# Roadmap: next three user-visible features

## Built

- Room invite links that unfurl as the game: `GET /j/{code}?g={game}` on the Worker serves a "Join my Connect Four game" card and sends the browser to the room; Share now uses it; arrivals count as `room_link` (built, not yet live).

- Move and result sounds (Web Audio, no files): a tone for each move, and a win, loss or draw jingle; spectators hear moves only; mute button in the navbar, saved as `cc.sound` (live 2026-11-28, PR #99).
- Watch a leaderboard bot from the leaderboard: "A player named X is in a game · Watch" on `/arena` (PR #67).
- A bot's last ten games: `GET /api/arena/{name}` and an expandable row on `/arena` (PR #69).
- A rating badge for the bot's README: `GET /api/arena/badge/{name}.svg` (PR #68).
- A page for each bot, `/arena/{name}`: last 10 games, "Playing now · Watch", badge Markdown per game type; the badge links to it (item 1, built; the old expanding row on `/arena` is replaced by the link).
- A "Just finished" strip on `/arena`: the last 20 rated bot sides from `GET /api/arena-feed` (item 3, built; shows rating after, not change, because the change is not stored).

- Open seats: a listed room with one seat filled shows on `/arena` and `/live` as "Waiting: {name} · {game} · Join" (`open` array on `GET /api/live`; item 2, built).

- Arena tidy (PR #74), a daily puzzle at `/daily` (PR #75), replays of rated games (PR #77), and link previews for
  `/daily`, `/arena`, `/lobby`, `/live` and `/agents` (PR #78).

- A daily streak: "Day N in a row" from the solves kept on the device, and "Try yesterday's" (item 1, built).
- A Connect Four board a screen reader can read: column buttons name their discs, a polite live region announces moves (item 2, built).
- Replay links that unfurl: the Worker's `/r/{id}` card, counted as `replay_link` (item 3, built).
- Share your daily result: a "Share result" button on `/daily` shares `CrissCross Daily {date} · solved in N tries ·
  N days in a row` plus the Worker link `/d/{date}`, which unfurls as that day's puzzle card and sends the browser on
  to `/daily?via=d`; arrivals count as `daily_link` (item 4, built). Only the date is in the link, so no result number
  is read from a URL. Kill rule: No daily_link tally hits within 4 weeks (by 2026-12-26).

- Checkers dailies (built, not yet live): from 2026-12-03 every fourth UTC day (day number % 4 === 2) is a Checkers "win in 2 or 3"
  (`checkersPuzzleForDate` in `shared/daily.js`, verified by an exhaustive search through `shared/games/checkers.js`' own moves, so
  single jumps and optional captures, as that module has them). Days before 2026-12-03 keep their game. Tallies `daily_solve_checkers`,
  `daily_play_checkers`, `daily_link_checkers`. Not live until the PR is merged and deployed.

- A month of daily puzzles (built, not yet live): `/daily` has a quiet "Past puzzles" link to `/daily/archive`, a Monday-first month
  grid per UTC month from launch to today, newest first (`src/DailyArchive.jsx`, helpers in `src/dailyGrid.js`). Each day links to
  `/daily/{date}` (today to `/daily`) and reads "solved", "tried" or "not tried" from the `cc.daily` record on this device.
  Nothing new is stored or sent; one `daily_archive` tally per page open. Streak rule unchanged.

- A shared daily link opens the shared puzzle: `/d/{date}` now sends the browser to `/daily/{date}?via=d`, which plays
  that date's puzzle (launch day to today UTC; anything else shows today's with a note). Tries on past dates are kept
  per date in the `cc.daily` record (`pastTries`), and a past solve never changes today's record.

- See the winning line: a solved or given-up day offers "Show the solution", stepping one winning line a move per
  press on the same board, derived from `shared/daily.js` (`solutionLine`), nothing stored (item 1, built).

- A different game on some days (item 3, live 2026-11-28, Pages 83c32ef, cc-api c35f38bb): every fourth UTC day (day number % 4 === 3, first on
  2026-11-30) the daily is a Tic-Tac-Toe position, win now or block their only threat, one move, from
  `gameForDate` / `tttPuzzleForDate` in `shared/daily.js`; the Worker's `/d/{date}` card names the same game. Same
  solve, tries, share text (it adds "Tic-Tac-Toe") and "Play someone now" (an open Tic-Tac-Toe seat, else `/lobby`).
  Connect Four events are unchanged; Tic-Tac-Toe days tally `daily_solve_ttt`, `daily_link_ttt` (arrivals through
  `/d/`) and `daily_play_ttt`. Kill rule: over 4 weeks of live Tic-Tac-Toe days, `daily_link_ttt` or
  `daily_solve_ttt` per Tic-Tac-Toe day below `daily_link` or `daily_solve` per Connect Four day. Checkers not built.

- A Five in a Row day in the daily (item 3, live 2026-11-28, Pages 1877e1d, cc-api 3c3050a0): every fourth UTC day (day number % 4 === 1, first on
  2026-12-02; 2026-11-28 stays Connect Four because it was already served) the daily is "make the five that wins now", one
  move with exactly one winning cell and no immediate five for the opponent, from `gameForDate` / `fivePuzzleForDate` in
  `shared/daily.js` (rules of `shared/games/five.js`). The page shows the 7x7 window of the 15x15 board that holds every
  stone, so cells are 44 px targets at 390 px wide; cells and the solution step are named by row and column. Same solve,
  tries, streak, share text and "Play someone now" (an open Five in a Row seat, else `/lobby`); tallies `daily_solve_five`,
  `daily_link_five`, `daily_play_five`. Kill rule: over 4 weeks of live Five in a Row days, `daily_solve_five` per such day
  below `daily_solve_ttt` per Tic-Tac-Toe day.

- "Play someone now" after the daily is done (not in the solution view): joins an open Connect Four seat from `GET /api/live`, else `/lobby` (item 2, built). Data: tally `cc` events `daily_play` (clicks) and `daily_solve` (first solves); kill rule: `daily_play` under 5% of `daily_solve` within 4 weeks of launch.

- Five in a Row, a fourth game (live since 2026-11-28 with Pages 83c32ef; id `five`, built in a2ae58b and 8b6ec3b,
  before it was queued here by mistake): a 15x15 place-a-mark game, five or more in a line wins, full board draws, no opening rules, from
  `shared/games/five.js` through the registry (rooms, lobby, house opponent, agent manifest). New rooms by game are
  counted by the `room_create_<gameId>` tally on `cc`, sent at the game screen's create-room call in `src/Game.jsx` (added
  here; none existed before, only `finished_<gameId>`; lobby matches and house games are not counted by it). Kill rule: `room_create_five` under 5 % of all `room_create_*`
  within 4 weeks of launch.

- Quick emotes (live since b49da0d: six fixed emotes 👍 👏 😮 😅 🤔 🔥, one per second per seat); 2026-11-28 adds spectator view,
  seat placement (3 s beside the sender's seat on every screen), screen-reader labels and announcements, 44 px buttons,
  buttons hidden on the Fly backend, and a `react` tally per send (built in PR #93, not live yet). Spectators get no buttons
  and the server drops their sends.
- Room controls on a laptop (2026-11-29): from `lg:` (1024 px) up, Resign, Offer draw and the six reactions sit in a rail beside the board, so the
  fixed action bar no longer covers them at 1366x768 or 1280x800. Phones keep them under the board.

- **Play the computer from an empty room (item 11, live 2026-11-29, Pages f99b00a; exploit).** Seen by: a host alone in a room (X seated, O empty, no moves).
  Changes: `src/utils/matchActions.js`, `src/components/MatchActionBar.jsx` and `src/Game.jsx` show "Play the computer" beside
  "Share Room" (in "More" on compact screens; works offline); pressing it leaves the room and starts the computer on `/` at the
  saved level. Data: tally `cc` `room_computer`, once per press. Kill rule: by 2026-12-27 (4 weeks from deploy), if `room_computer` is 0 while
  `room_create_*` is at least 5, remove the button. Loop QA walks inflate both; judge only on days with no loop walk, or after item 12.

## Next

Finding (2026-11-28, 7-day tally): 28 visitors and 15 home views, but `daily_play` 1, `rush_start` 5 (some test runs) and
`online_game` 2. The home `/` (`src/Game.jsx`) opened on an empty board with one small text line holding the only links to
`/daily` and `/rush`, so most visitors never found them. Next, in need order:

1. **Doors on the first-visit home (built; exploit).** Seen by: every visitor who lands on `/` before a first move. Changes:
   `src/components/HomeDoors.jsx`, rendered by `src/Game.jsx` above the score panel while the board has no moves: four doors,
   "Today's puzzle" (`/daily`), "Puzzle Rush" (`/rush`), "Play the computer" (switches the opponent control, board stays) and
   "Play a friend" (creates a room, same call as the action bar). After the first move the old one-line links return. Data:
   tally `cc` events `door_daily`, `door_rush`, `door_computer`, `door_friend`, one per tap. Compare with `daily_play`,
   `rush_start`, `online_game` the week after launch; if the doors do not at least double `rush_start` plus `daily_play`, rework the copy.

2. **A finished game leads somewhere (built; exploit).** Seen by: players at the result of a local, computer or online game
   (`src/components/WinnerCard.jsx`, `src/components/ResultModal.jsx`). Changes: below the result, three quiet doors: rematch, "Try today's
   puzzle" and "Play a friend", so a finished game is not a dead end. Data: tally `cc` events `end_daily`, `end_friend`.
   Judge by `online_game` and `daily_play` per `finished_*` the week after.

3. **A challenge link after Rush (built; explore).** Seen by: anyone who finished a Rush run (`src/Rush.jsx`). Changes: "Share result"
   already shares the score; add "Beat my N" on `/rush?beat=N` (a number in the URL, shown as a target, never read as a result), so
   a shared run brings the sender's friends into the same day's puzzles. Built: "Challenge a friend" on the Rush end screen (a run with at least 1 solve) shares or copies `/rush?beat=N`; the start and end screens show the target (integer 1..999, else ignored; no sender identity). Data: tally `rush_beat_link` per press of the button (arrivals are not counted). Kill rule:
   fewer than 5 `rush_beat_link` in 4 weeks: remove the parameter.

Next round (2026-11-28, after items 1–3 went live). The 8-day tally: 24 visitors and 5 `rush_start` on 2026-11-28, so Rush is
the surface people reach. Until #107/#108 every `/rush?beat=N` link answered HTTP 404 on Pages, so chat apps showed no card.

4. **The challenge card names the number (built; exploit; extends 3).** Seen by: whoever receives a "Challenge a friend" link. Changes:
   `beatLink(n)` points at a Worker page `/b/:n` (`worker/src/index.ts`, beside `/j/:roomId` and `/r/:id`) whose card says
   "Beat 7 in today's Puzzle Rush" and which sends the browser on to `/rush/?beat=N&via=b`; invalid N answers 404 like `/j/`. Data:
   tally `cc` `rush_beat_arrival`, once per arrival through `via=b`. Judge with item 3's rule: arrivals per `rush_beat_link`.

5. **Today's best Rush, checked by the server (built; explore).** Seen by: everyone on the Rush start and end screens. Changes: the
   Worker issues a run token at start and replays the finished run's moves against `shared/rush.js` (the same puzzles for
   everyone), so the day's best score is one no client can claim without solving; the page shows "Today's best: N" with
   its rule in words. No names, no accounts, no per-player record. Data: tally `rush_verified`. Kill: fewer than 10 verified
   runs by 2026-12-19: remove the endpoint and the line.

6. **Remind me tomorrow (built; exploit).** Seen by: anyone who just solved the daily. Changes: a "Remind me tomorrow" link
   downloads a calendar file (`.ics`, a daily event at the UTC reset, made on the device), so people come back without an
   account or push permission. Data: tally `daily_remind`. Judge by `daily_play` from returning days.

7. **Play with no signal (live 2026-11-28, PR #113, a091495; exploit).** Seen by: anyone who installed the app or opened it before, then lost signal (the
   manifest says standalone but nothing was cached, so the installed app showed nothing). Changes: a hand-written service worker
   (`src/sw/worker.js`, decisions in `src/sw/core.js`, bundled to `dist/sw.js` by `scripts/swBuild.js` from the vite build) keeps
   the built app shell, every route chunk and the prerendered pages on the phone, so `/`, local play, play-the-computer and the
   daily (deterministic by date, `shared/daily.js`) open with no network. Navigations go network first and fall back to the
   cached page; hashed files go cache first; `/api`, sockets, tally, cross-origin and non-GET requests are never touched.
   Registered in `src/index.jsx` in production builds only. Where a feature needs the network (lobby, `/live`, `/arena`, a
   `/room/` link, Rush's server-checked best, the home "Play a friend" door) one plain line says "No signal: play the computer
   or a friend on this phone" with a "Play the computer" button (`src/components/NoSignal.jsx`); no online data is faked or
   hidden. Data: nothing new is sent and no tally; on the phone, one cache `cc-shell-<build hash>` of about 1.5 MB (files of
   the build, no user data). Update path: the build hash is computed from the bytes of every shipped file, so each deploy changes `sw.js`; the browser
   rechecks it on each visit and the new worker precaches into a new cache (all or nothing). It does not skip waiting or claim
   pages: it stays waiting until every tab on the old version is closed, then activates and deletes older `cc-shell-*`
   caches, so an open old tab keeps its own chunks. If a lazy chunk of an old bundle is gone anyway (`src/lib/lazyReload.js`),
   the tab reloads (at most once per 10 minutes) to get the new bundle. Offline, "Play the computer" from a room link starts the computer game and the
   home "Play a friend" door is disabled. Kill switch: `CC_SW_KILL=1 npm run build` emits `src/sw/kill.js` as `sw.js`;
   deploy it and every phone that picks it up deletes all `cc-shell-*` caches, takes over its open pages, unregisters the worker and reloads those pages
   (recovery from a stale-deploy report; later normal builds register the offline worker again only if `registerSw` is
   left in `src/index.jsx`, so remove that call in the same change to retire the feature). Kill rule: remove the worker (ship a `sw.js` that unregisters itself) on any stale-deploy bug report, or if the Pages deploy
   check sees an old bundle served after an update.

Next round (2026-11-29, items 1-7 all live). Tally at 2026-11-28T20:10Z, about a week of data: 29 visitors, 16 views,
`online_game` 2, `vs_computer` and `local_game` 0, every `door_*` and `end_*` 0 (the strings are in the live Game chunk).
`/api/live` showed no games and no open seats; the `daily_*` and `rush_*` hits are mostly the loop's own walks. With this
little traffic no item rests on a usage count: 8 and 9 fix dead ends seen in walks, 10 is a bet.

8. **Online buttons say "Needs a signal" (live 2026-11-29, PR #116, 52378e0; exploit).** Seen by: anyone with no signal on the home screen or at the end of a
   local or computer game (LOG: "Create Match / Find Match still look enabled with no signal"). Changes: with `useOnline()`
   false, "Create Match" and "Find Match" (`src/utils/matchActions.js`, `src/components/MatchActionBar.jsx`) and the result
   card's "Play a friend" door (`src/components/WinnerCard.jsx`) are disabled with the hint "Needs a signal", as the home
   "Play a friend" door already is; accessible names unchanged. Data: none new; no `end_friend` is sent offline.

9. **Alone in the lobby, a real next step (built, PR #121; exploit).** Seen by: anyone who presses "Find Match", or the daily's "Play someone
   now" with no open seat, and is the only one in the queue (the server pairs only two waiting players; there is no fallback).
   Changes: after 10 s alone, `src/components/LobbyView.jsx` replaces "You're next!" with "No one else is looking for a
   {game} game right now." and offers "Play the computer" (leaves the queue, opens `/` against the computer at the saved
   level, the client `shared/ai/bot.js` path, not the House) and "Play a friend" (leaves the queue, creates a room). Waiting
   stays the default. Data: tally `lobby_alone` (once per visit), `lobby_computer`, `lobby_friend`. Judge: 4 weeks from
   deploy day, if `lobby_computer` + `lobby_friend` is under 20 % of `lobby_alone`, rework the copy.

10. **"Let an AI agent play" in a waiting room (built, PR #120; explore).** Seen by: a host whose room has one seat empty. Changes: a "Copy
   for an AI agent" button beside "Share Room" copies one paragraph (game, room code, open seat, the `llms.txt` URL, "join
   with joinRoom and play legal moves until status is not active"; no name or id), built by `src/lib/agentInvite.js`, so
   the host's own coding agent takes the seat through the public protocol. No server or protocol change. Data: tally
   `agent_invite` per press and `agent_invite_game` when a game finishes in a room where it was pressed this session. Kill
   rule: 4 weeks from deploy day, `agent_invite_game` under 2 or `agent_invite` under 5: remove it.

12. **Tell loop traffic from people (live 2026-11-30, PR #130, Pages 46324449477; maint).** Seen by: anyone reading the progress board. Changes: a documented `?qa=1`
    or `localStorage` opt-out that QA/loop walks set so `tally` counts only people. Data: judge by `visitor` per day and
    `lobby_alone` vs `lobby_computer`.

13. **After a computer game, one tap to the next level (live 2026-11-29, Pages 7b740cc; exploit).** Seen by: anyone at the end of a game against the
    computer (`src/components/WinnerCard.jsx`, `src/Game.jsx`), when not at the end of the range. Changes: beside "Try today's
    puzzle" and "Play a friend", offer "Try Medium" or "Try Hard" after a win (not on Hard) and "Try Easy" or "Try Medium"
    after a loss (not on Easy); pressing saves the level in `cc.opponent` and starts a new game. Nothing on draws or two-human
    games; works offline. Data: tally `cc` `end_harder`, `end_easier`. Kill rule: by 2026-12-27 (4 weeks from deploy), if
    `vs_computer` is at least 10 and `end_harder` + `end_easier` is 0, remove the door. If `vs_computer` stays under 10,
    the bet's own kill rule decides first. Caveat: loop QA walks inflate all three counts; judge only on days with no
    loop walk, or after item 12 ships.

14. **Join a waiting room from the lobby (live 2026-11-30, PR #131 merge 90fadd9, Pages 46327625261; exploit).** Seen by: anyone alone in the lobby after 10 s (`lobby_alone`) with an open seat for the same game listed on `/live` / `/arena`. Changes: `src/components/LobbyView.jsx` fetches `GET /api/live` with `liveUrl()` once when alone begins and offers the oldest same-game open seat beside "Play the computer" / "Play a friend" as "Join waiting room" (`Link to /room/{roomId}`); pressing leaves the queue (`onLeaveLobby`) and navigates to the room. Offline the door is disabled with "Needs a signal", mirroring the friend door; no open seat, wrong game, fetch failure or own room leaves the screen unchanged. Data: tally `cc` `lobby_join` once per press, no allowlist change. Judge: 4 weeks from deploy, `lobby_join` under 20 % of `lobby_alone` -> rework the copy.

15. **Share your win over the computer (live 2026-11-30, PR #138 merge 967574c; explore).** Seen by: anyone who just beat the computer (`vs_computer` 9 is the top play signal; `room_link`/`replay_link`/`daily_link` total 4, so sharing happens nowhere near where play does). Changes: a share door on `WinnerCard.jsx` (no share there today) reusing the `MatchActionBar.jsx` share shape. Data: `computer_share` per press. Kill rule: fewer than 5 in 4 weeks -> remove it.

16. **Let an AI agent play, from the lobby (live 2026-11-30, PR #136 merge 0e63de6; explore).** Seen by: anyone 10 s alone in the lobby (`agent_invite` 3, `agent_invite_game` 0: invites never convert). Changes: a quiet third door that creates a room (same call as Play-a-friend) and shows that room's "Copy for an AI agent" text, reusing `src/lib/agentInvite.js`; reuses the `agent_invite` tally. Data/kill: shares item 10's rule (`agent_invite_game` under 2 or `agent_invite` under 5 in 4 weeks -> remove both). VALUES bet: a waiting human plus an agent in one room.

17. **Try a harder computer level after a draw (live 2026-11-30, PR #137 merge 0247406; exploit).** Seen by: anyone whose game against the computer ends in a draw below Hard (`vs_computer` 9 is the top play signal). Changes: `src/components/WinnerCard.jsx` shows "Try {next harder}" beside "Try today's puzzle" on a draw below Hard; pressing saves the level in `cc.opponent` and starts a new game, offline-safe. Item 13's "Nothing on draws" is superseded for draws only; its win/loss doors are unchanged. Data: tally `cc` `end_draw` (counts only). Kill rule: by 2026-12-28 (4 weeks from deploy), if `vs_computer` is at least 10 and `end_draw` is 0, remove the draw door; if `vs_computer` stays under 10, that bet's premise fails first.

18. **Take back a move against the computer (live 2026-12-25, PR #142; exploit).** Seen by: mid-game vs the computer on the human turn after at least one full round (`vs_computer` 9 is the top play signal). Changes: an Undo button in `MatchActionBar.jsx` takes back the last round (your move and the reply) and resumes play, offline; series scores untouched. Known limit: Undo makes a win easier, and the Share win door still says "I beat the computer" (WinnerCard is untouched). Data: tally `cc` `undo_computer` once per press. Kill rule: by 2027-01-22 (4 weeks from deploy), if `vs_computer` is at least 10 and `undo_computer` is 0, remove the button; if `vs_computer` stays under 10, that bet's premise fails first.

19. **First-visit tour teaches Play the computer (live 2026-12-25, PR #142; exploit).** Seen by: every first-time visitor (tour auto-runs 800 ms after load until the seen-flag is set). Changes: a final tour step, anchored to the opponent control, names Play the computer and Easy to Hard; the Find Match step stays honest that the queue may be empty. Data: tally `cc` `tour_computer` once per step view. Kill rule: by 2027-01-22 (4 weeks from deploy), if `vs_computer` is at least 10 and `tour_computer` is 0, revert the step; if `vs_computer` stays under 10, that bet's premise fails first.

Not here: anything on the house opponent (PR #65); rated human play (humans are a fixed guest pool by design in
`docs/arena.md`); any paid service or custom domain.

