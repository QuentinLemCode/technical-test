# Code walkthrough

A guided tour of the code, in the order a request flows through it. Each section names the file to open.

## 1. Backend startup

`backend/src/index.ts`
1. `config.ts` validates the environment with zod. A wrong value stops the server with a clear message.
2. `createApp()` (`app.ts`) wires the middlewares, then the routes:
   - helmet for security headers
   - CORS limited to the configured origins
   - a JSON body limit of 100 KB
   - gzip on `/pokemons` and `/contents` only (it would buffer the LLM stream)
   - the routers, then a 404 handler, then `errorHandler`
3. `server.listen(...)`, then `startImport()` **without `await`**: the job runs while the API already answers.

`errors.ts`: a service throws `new HttpError(404, '...')` and the error middleware turns it into `{ error }` with that status. A `ZodError` becomes a 400. Anything else becomes a 500 and is logged, without exposing details. Express 5 forwards rejected promises from `async` handlers to this middleware, so there is no `try/catch` in the controllers.

## 2. Pokédex: PokeAPI → PostgreSQL

`services/pokeapi.ts`
- `getJson(url)`: `fetch` with a 15 s timeout, behind `createLimiter(16)` (never more than 16 requests in flight to PokeAPI).
- `getShared(url)`: the same, but the **promise** is cached by URL. 50 Pokémon asking for the `water` type at the same time trigger a single request. A failed promise is removed from the cache.
- `fetchPokemon(id)`: the original boilerplate adapter (types, species, evolution chain → `Pokemon` shape), switched from axios to fetch. It also keeps the Pokédex entry, category, height, weight, abilities, legendary status and what its types hit hard (`typeOffense`), and fetches the moves learned by levelling up (their details go through `getShared`: many Pokémon share the same moves). It returns `{ pokemon, moves }`.

`db/database.ts` + `db/pokemonRepository.ts`
- `database.ts` exposes a tiny `Database` interface (`query`, `transaction`, `close`) over a `pg` pool of 5 connections. The tests plug PGlite in with `useDatabase()` (`test/database.ts`): the real Postgres engine running inside Node, so they run the production SQL without a server.
- `migrate()` creates the tables if needed, under an advisory lock so the API and the import job never race. It runs at startup of both.
- Table `pokemons(id, name, data, imported_at)`, where `data` is the whole `Pokemon` as JSONB. We always read a Pokémon whole, so there is no need for more columns.
- Table `pokemon_moves(pokemon_id, data)`: the moves, apart, so the Pokédex list sent to the browser stays light. `save()` writes both in one transaction.
- `missingIds()` is a single query: `generate_series(1, 898)` minus the stored ids.
- The repository is the only place with SQL.

`services/pokedex.ts → listPokemons()`: once the Pokédex is complete, the list is kept in memory for 10 minutes. The chat and the battle ideas need it for every request, and it only changes when the import runs again.

`services/pokedexImport.ts`, the background job:
- `missingIds()` → only those are fetched. **A restart resumes the import.**
- `mapWithConcurrency(missing, 10, ...)`: 10 Pokémon at a time, each one upserted as soon as it is ready, so the grid fills progressively.
- `retry(..., { attempts: 3, shouldRetry: isTransient })`: network errors, 429 and 5xx are retried, a 404 is not.
- `status` lives in memory (`state`, `failedIds`, dates). The progress `loaded` comes from `count()` in the database, so it is always accurate.
- `running` holds the current promise: a single import at a time. `startImport()` called twice returns the same promise.
- `startImport({ refresh: true })` fetches every Pokémon again (new fields in the stored data).

Two ways to run it, same code:
- **Locally**, `index.ts` starts it in the background after `listen()` (`IMPORT_ON_START`, on by default).
- **On Cloud Run**, a container only gets CPU while it handles a request, so a background import could stall. `importJob.ts` runs it as a **Cloud Run Job** instead: it migrates, imports, and exits with an error if Pokémon are missing (the job then retries). The API sees the progress anyway, since `loaded` is counted in the database.

Why doesn't this block the server? Node runs JavaScript on one thread, but the job spends almost all its time **waiting for the network**. While it waits, the event loop serves the other requests, and the database calls are asynchronous too.

`services/pokedex.ts → getPokemon(id)`: reads the database, and fetches and stores the Pokémon if the import has not reached it yet. That is why nothing has to wait for the full import. Only `/contents/all` does (`waitForImport()`).

## 3. Markdown

`services/markdown.ts`: a pure function `toMarkdown(pokemon, moves)` written by hand. It starts with a sentence summary (good for RAG retrieval: "Charizard, the Flame Pokémon, is a Fire/Flying Pokémon… weak to Water, Electric and Rock") and the Pokédex entry, followed by the stats, the damage taken from **every** type (×1 included), the damage dealt by its own types, and its level-up moves. Facts are written out, and the Pokémon's name is in each heading, so a retrieved chunk still says which Pokémon it is about.
`typeChartMarkdown()` builds the full type chart from the stored Pokémon: one more document for the brain.
`services/exporter.ts`: writes the 898 files (`0006-charizard.md`, sortable names) and `type-chart.md`. Two simultaneous calls share the same run.

## 4. VirtualBrain client

`services/chatbot.ts`
- The `Chatbot` interface has a single method: `ask(query, { sessionId, signal }) → { sessionId, stream }`. The rest of the code does not know whether it talks to the real API or the demo.
- `getToken()`: reuses the token until 1 minute before it expires. If several requests need a token at the same time, they share **one** exchange (`pendingToken`).
- On a 401: forget the token, get a new one, retry **once**.
- HTTP errors become readable `HttpError`s:
  - 429 → 429 "too many requests"
  - 401 or 403 → 502 "check the key"
  - timeout → 504
- `decodeText()`: turns the response bytes into text chunks with a `TextDecoder` in `stream: true` mode (an accented character can be split across two chunks).
- `signal`: when the browser disconnects, the controller aborts, `fetch` aborts, and VirtualBrain stops generating.

`services/chatbotDemo.ts`: used when no key is configured. It reads the JSON "battle data" block at the end of each prompt and answers with a canned story or random moves, streamed word by word.

## 5. Battles

### Story mode
`POST /battles/stream` → `streamStoryBattle()` builds the prompt (`prompts.ts → storyPrompt`) and returns the LLM stream. The controller writes each chunk with `res.write(chunk)`. If the stream fails midway, the headers are already sent, so it writes a short message at the end instead of returning an error status.

### Turn-based mode
1. `POST /battles` → `startTurnBattle()`: for each Pokémon, `getBattleMoves()` (`moves.ts`) reads its moves from the database, keeps the damaging ones and picks 4 (strongest first, one per type), then `createFighter()` computes its HP at level 50.
2. `POST /battles/:id/rounds` → `playNextRound()`:
   - `busy` refuses two simultaneous rounds (409)
   - `turnPrompt()` sends the state, the moves and the **result of the last round**
   - the same `sessionId` is reused every round, so the LLM remembers the battle
   - `parseMoveChoices()` validates the answer (see below)
   - `playRound()` (engine) computes the round
   - the store saves the new state and the events

`parseMoveChoices()` is the "never trust the LLM" part:
- takes the outermost `{...}` of the answer (the LLM often wraps the JSON in text or markdown)
- validates it with zod
- normalises the move name (`"Take Down"` → `take-down`) and checks it exists for that fighter
- otherwise falls back to `strongestMove()` and records the side in `fallback`, which the UI displays

`battleEngine.ts`: pure functions.
- `playRound()` works on a `structuredClone`, so the input is never modified.
- It returns the new battle plus the list of events (`attack`, `ko`, `switch`, `end`).
- `random` is a parameter, so the tests pass `() => 0.5` and get deterministic results.

`battleStore.ts`: a `Map` with a 30 min TTL and at most 500 battles. Expired battles are removed on each write (a `Map` keeps insertion order, so the first keys are the oldest).

### Battle ideas
`GET /battles/suggestions` → `services/suggestions.ts`:
- `pickPool()` draws 14 random Pokémon that are fully evolved with a base stat total of 450 or more. Naming them in the prompt gives variety, and helps the knowledge base retrieve their documents.
- `suggestionsPrompt()` asks for 4 battles as JSON, `parseSuggestions()` validates it, and `createNameResolver()` turns each name into a Pokédex id ("Mr. Mime" → `mr-mime`, "Deoxys" → `deoxys-normal` as a unique prefix). A battle with an unknown Pokémon is dropped.
- The result is cached 15 minutes, and concurrent requests share one generation. `?fresh=true` forces new ideas.

## 6. Chat

`controllers/ChatController.ts` → `POST /chat { message, sessionId? }`.

**Grounding** (`services/chatFacts.ts`): the knowledge base does not always retrieve the right document, and the model sometimes trusts its memory. So before sending the question:
- `createPokemonFinder()` finds the Pokémon it names (accents, punctuation and forms handled: "Mr. Mime", "Farfetch'd", "Mimikyu"), at most 4.
- `factsFor()` writes exact facts about them: types, base stats, damage taken from each type, and the multipliers of their own-type moves against each other.
- The facts are appended to the question, with "trust them over your memory". The names go back in the `X-Pokedex-Facts` header, and the UI shows "Checked in the Pokédex: …" under the answer.

`scripts/eval.ts` (`npm run eval`) measures it: questions with a known answer, asked with and without the facts.

The rest of the chatbot's behaviour comes from its own instructions and knowledge base. The answer is streamed like story mode (`textStream.ts` is shared), and the VirtualBrain session id is returned in the `X-Session-Id` header (exposed through CORS). The browser sends it back with the next message, so the game master remembers the conversation.

## 7. Frontend

`main.tsx`: `QueryClientProvider` (TanStack Query) and `ThemeProvider`.

**Data**: `api/client.ts` is a small typed wrapper around `fetch` that turns errors into `ApiError` with the backend message. `api/queries.ts`:
- `usePokemons()`: `refetchInterval` returns 1000 ms while the import runs, then `false`. That is the whole live loading mechanism.
- `useRestartImport()`: a mutation, then it invalidates the `pokemons` query.

**Types**: `src/types.ts` contains `export type * from '../../backend/src/types'`. One contract for both sides, erased at build time.

**Pokédex**:
- `usePokemonFilters`: `useDeferredValue(search)` keeps typing instant, and React re-filters the 898 cards in the background. The filtering itself is a pure function, `lib/filters.ts`, which is tested.
- `PokemonCard`: `memo`, so unchanged cards are not re-rendered. The 3D tilt writes `style.transform` directly on the element, so it causes no re-render. The whole card is a `<button>` (accessible), and the download link sits above it.
- `.content-auto` (CSS `content-visibility: auto`): the browser skips rendering off-screen cards. It is a cheap alternative to a virtualisation library.

**Teams**: `useTeams` is a `useReducer`. Each card has a Red and a Blue toggle (`TeamButtons`). Each team is handled separately, so the same Pokémon can be in both (a mirror match), but only once per team, and a full team refuses new members (`teamsReducer`, tested).

**Display**: the grid and the list (`PokemonGrid.tsx`, `PokemonCard.tsx`, `PokemonRow.tsx`) receive the same props. The chosen view and the theme are saved in localStorage (`usePersistentState`). ⌘K / Ctrl+K focuses the search (`Toolbar.tsx`). This shortcut is turned off while the arena is open.

**Theme**: Light, Dark or Auto. Auto follows the OS setting live, through `useSyncExternalStore` on `matchMedia('(prefers-color-scheme: dark)')`.

**Battle ideas** (`components/suggestions/BattleIdeas.tsx`): `useBattleSuggestions()` loads them, and "New ideas" is a mutation that replaces the query data. "Fight" replaces both teams (`set` action of `useTeams`) and opens the arena. "Who wins?" opens the chat with a ready-made question.

**Chat** (`hooks/useChat.ts` + `components/chat/ChatPanel.tsx`): the hook lives in `App`, so the conversation survives closing the panel. Each answer is appended chunk by chunk to the last message. It keeps the session id in a ref, "New chat" forgets it, and "Stop" aborts the request (the backend then aborts VirtualBrain). Answers are rendered with `MarkdownText`, shared with story mode.

**Arena**:
- `useTurnBattle`:
  - calls the API
  - then **replays the events** one by one with a pause between them (`animate()`), updating the HP and the active fighter of a local copy of the battle
  - finally syncs with the battle returned by the server, which is the source of truth
  - `effect` drives the CSS animations in `Stage.tsx` (lunge, shake, damage number, "Super effective!")
  - autoplay is an effect: when `status === 'ready'`, it schedules the next round
- `useStoryBattle`: reads the stream with `getReader()` and appends each chunk to the text. In `StoryBattle`, `useEffect(() => { start(); return stop })` aborts the stream when you leave. This also works with React StrictMode, which mounts components twice in development.
- `TurnBattle` uses a `started` ref instead, so the battle is created only once, even in StrictMode.

## 8. Where to change what

| I want to… | File |
|---|---|
| Change the damage formula | `backend/src/services/battleEngine.ts` |
| Change what we ask the Virtual game master | `backend/src/services/prompts.ts` |
| Change the battle ideas | `backend/src/services/suggestions.ts` |
| Change the Markdown | `backend/src/services/markdown.ts` |
| Add an API route | `backend/src/controllers/*` + a service |
| Change the card look | `web-app/src/components/pokedex/PokemonCard.tsx` |
| Change the arena animations | `web-app/tailwind.config.js` (keyframes) + `components/arena/Stage.tsx` |
