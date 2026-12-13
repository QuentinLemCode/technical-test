# PokeBattle: an AI Pokémon arena

Browse the 898 Pokémon of generations 1 to 8, build two teams, and send them into an arena where the **Virtual game master** (the VirtualBrain chatbot, an LLM with the Pokédex as its knowledge base) runs the battle, either **round by round** or as a **live streamed story**. You can also chat with it, and it suggests battles.

![Pokédex](docs/screenshots/pokedex.jpg)

![Turn-based battle](docs/screenshots/arena-turn.jpg)

![Chat with the Virtual game master](docs/screenshots/chat.jpg)

## Highlights

- **Chat with the Virtual game master:** a side panel streams its answers live, keeps the conversation in a VirtualBrain session, and renders Markdown. Questions are **grounded**: the backend finds the Pokémon they name and adds exact facts from the Pokédex (types, stats, type multipliers between them), so the answers stop inventing matchups.
- **Battle ideas:** the Virtual game master suggests 4 battles at the top of the page. One click fights them, another asks it who would win.
- **Turn-based battles (bonus):** each round, the Virtual game master picks the moves in a persistent VirtualBrain **session**. The server computes damage, type matchups and KOs, then reports the result back to it for the next round. Teams of 1 to 3 Pokémon.
- **Story mode:** the Virtual game master narrates the whole battle, streamed word by word from VirtualBrain to the browser.
- **LLM output treated as untrusted input:** answers are parsed and validated with zod, and every move is checked against the fighter's real moves. A bad answer falls back to the strongest move, and the UI says so.
- **Background Pokédex import into PostgreSQL:** the API is up instantly, the grid fills live with a progress bar, and an interrupted import resumes where it stopped. On GCP, the same import runs as a Cloud Run Job against Cloud SQL.
- **Markdown export** of one Pokémon or all 898, plus a type chart, written for RAG ingestion: a plain-sentence summary, the Pokédex entry, stats, type matchups in both directions and the moves learned by levelling up.
- **Works without credentials:** with no API key, an offline demo game master (clearly labelled) lets you try every feature.
- **Grid or list view**, a **⌘K / Ctrl+K** shortcut to search, Red and Blue buttons on every Pokémon (the same one can fight on both sides), and a light, dark or auto theme.
- Responsive layout, keyboard and screen reader friendly, honours `prefers-reduced-motion`.
- 74 tests, an accuracy check of the chatbot (`npm run eval`), CI on GitHub Actions, a one-command Docker Compose setup, and a Terraform deployment to Cloud Run.

## Quick start

Requirements: **Node.js 22.13+** (24 recommended) and **Docker** (for PostgreSQL).

```bash
# 1. Database (PostgreSQL 17 on localhost:5432, DB_PORT=xxxx to change the port)
docker compose up -d db

# 2. Backend (http://localhost:3001)
cd backend
cp .env.example .env     # optional: add your VirtualBrain API key
npm install
npm run dev

# 3. Frontend (http://localhost:5173), in a second terminal
cd web-app
npm install
npm run dev
```

On first start, the backend creates its tables and imports the Pokédex from PokeAPI in the background (about 15 seconds), moves included. Later starts find it in PostgreSQL. `npx tsx src/importJob.ts --refresh` fetches every Pokémon again, e.g. after adding a field. The tests need neither Docker nor a server: they run on PGlite, the Postgres engine running inside Node.

### Or with Docker

```bash
docker compose up --build        # http://localhost:8080  (WEB_PORT=xxxx to change the port)
```

nginx serves the frontend and proxies `/api` to the backend, with buffering off so the LLM stream flows through. PostgreSQL keeps the Pokédex in a named volume.

### Or on Google Cloud (Cloud Run, Terraform)

```bash
infra/deploy.sh my-gcp-project
```

Creates the infrastructure with Terraform (Cloud SQL for PostgreSQL, two Cloud Run services, a Cloud Run Job for the import), stores the API key in Secret Manager, builds the images with Cloud Build and imports the Pokédex. Details and trade-offs in [infra/README.md](infra/README.md).

## Connecting the VirtualBrain chatbot

1. Export the Pokédex: open http://localhost:3001/contents/all. This writes 898 Markdown files and `type-chart.md` to `backend/pokemons-markdown/`.
2. On [app.getvirtualbrain.com](https://app.getvirtualbrain.com/), create a **brain** and import that folder.
3. Create a **chatbot** from the brain and generate an **API key**.
4. Put it in `backend/.env` (git-ignored, never committed):
   ```
   VIRTUALBRAIN_API_KEY=vb_ak_...
   ```
5. Restart the backend. The header badge switches from **Virtual game master (demo)** to **Virtual game master live**.

The key never leaves the backend. It is exchanged for a one-hour access token (`POST /v1/auth/api-key/token`), which is reused until shortly before it expires. Answers come from `POST /v1/open-completion/{chatbotId}/query` as chunked `text/plain`.

## API

| Method | Route | Description |
|---|---|---|
| GET | `/pokemons` | Pokémon stored so far, plus the import progress `{ import, pokemons }` |
| GET | `/pokemons/:id` | One Pokémon (id from 1 to 898, otherwise `400`) |
| POST | `/pokemons/import` | Restart a failed import (`409` if one is running) |
| GET | `/contents/:pokemonId` | The Pokémon as a downloadable Markdown file |
| GET | `/contents/all` | Write the 898 Markdown files and the type chart to `backend/pokemons-markdown/` |
| POST | `/battles/stream` | Story mode, body `{ red: [ids], blue: [ids] }`, streamed `text/plain` |
| POST | `/battles` | Create a turn-based battle |
| POST | `/battles/:id/rounds` | Play the next round: the game master's choices, events, new state |
| GET | `/battles/suggestions` | 4 battle ideas, cached 15 min (`?fresh=true` for new ones) |
| POST | `/chat` | Body `{ message, sessionId? }`, streamed `text/plain`. Headers: `X-Session-Id` (the session), `X-Pokedex-Facts` (Pokémon whose facts were added) |
| GET | `/health` | Status, LLM mode (`live` or `demo`) and import progress |

Errors always look like `{ "error": "readable message" }`.

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[React app<br/>TanStack Query]
  end
  subgraph Backend[Express API]
    C[Controllers<br/>zod validation]
    S[Services<br/>battles · prompts · engine]
    J[Background import job]
    DB[(PostgreSQL<br/>Cloud SQL on GCP)]
  end
  P[PokeAPI]
  VB[VirtualBrain<br/>chatbot API]

  UI -- JSON / text stream --> C --> S
  S --> DB
  J -- 10 Pokémon at a time --> P
  J --> DB
  S -- prompts, session id --> VB
  VB -- chunked text --> S
```

### How a turn-based round works

```mermaid
sequenceDiagram
  participant UI as React
  participant API as Backend
  participant LLM as VirtualBrain
  UI->>API: POST /battles/:id/rounds
  API->>LLM: state + moves + last round result (same x-session-id)
  LLM-->>API: {"red":"flamethrower","blue":"surf","reason":"…"}
  API->>API: validate the answer, then engine.playRound()
  API-->>UI: { choices, events[], battle }
  UI->>UI: replay events one by one (attack, hit, KO, switch)
```

Battle engine (`backend/src/services/battleEngine.ts`), with my own simplified formula:
`damage = (22 × power × attack / defense / 50 + 2) × STAB 1.5 × type multiplier × random(0.85 to 1)`.
Pokémon fight at level 50 with doubled HP for longer battles, and the faster one attacks first. The engine is made of pure functions with injected randomness, so it is fully unit tested.

### Key decisions

| Decision | Why |
|---|---|
| **LLM picks, code computes** | LLMs are bad at arithmetic and consistent state. The game rules stay deterministic and testable, and the LLM does what it is good at: strategy and flavour. |
| **Validate every LLM answer** | JSON is extracted, schema-checked and matched against the real moves, with a visible fallback. The battle can never break on a bad answer. Battle ideas are checked the same way: every name must match a Pokémon of the Pokédex. |
| **The code picks the pool, the LLM picks the matchups** | Asked for battle ideas freely, the knowledge base retrieves the same few documents and the ideas repeat. The server picks 14 random strong, fully evolved Pokémon and the game master builds the battles from them. |
| **Ground the chat with computed facts** | The knowledge base does not always retrieve the right document, and the model sometimes trusts its memory ("Corviknight is immune to Psychic": it resists it). The backend adds exact facts about the Pokémon a question names. Same rule as the battles: the code computes, the LLM explains. |
| **Facts spelled out in the knowledge base** | Each Pokémon document states its type matchups in both directions, and a separate type chart is exported. The less the chatbot has to deduce, the less it invents. |
| **PostgreSQL, one import code for two runners** | Each Pokémon is a JSONB document (always read whole), its moves are in a separate table. The same import runs in the background of the local API, or as a Cloud Run Job on GCP, where a container only gets CPU while it serves a request. Resuming only fetches missing ids. `pokemonRepository.ts` is the only file with SQL. |
| **Tests on PGlite** | The real Postgres engine compiled to WebAssembly, in-process: the tests run the production SQL without Docker. |
| **Exchange the API key again instead of refresh tokens** | The server holds the key anyway, so rotating refresh tokens would add state without any benefit. Concurrent requests share a single exchange, and a `401` triggers one renewal and retry. |
| **Abort upstream on disconnect** | When the browser leaves the arena, the backend aborts the VirtualBrain request, so no tokens are spent on nobody. |
| **Types shared by `import type`** | The web app type-checks against `backend/src/types.ts`. The import is erased at build time, so the contract cannot drift and no backend code ships to the browser. |
| **Battles in memory** | They are short-lived (30 min TTL, capped). With several instances they would move to Redis behind the same three functions. |

Security: helmet headers, CORS restricted to the configured origins, a 100 KB body limit, rate limiting on `/battles` and `/chat` (every call costs LLM tokens), strict input validation, and secrets only in a git-ignored `.env`.

## Quality

```bash
cd backend && npm run lint && npm run typecheck && npm test && npm run build
cd web-app && npm run lint && npm run typecheck && npm test && npm run build
```

- **Backend (65 tests):** battle engine, move selection, Markdown, LLM answer parsing, battle ideas (name matching, validation), chatbot client (token reuse, expiry, 401 retry, session header, 429), import job (failures, resume), and HTTP routes with supertest (including the chat stream and its session header).
- **Frontend (9 tests):** search and type filtering, team rules.
- CI (`.github/workflows/ci.yml`) runs all of the above for both apps, builds the Docker images and validates the Terraform code.
- **Chatbot accuracy:** `cd backend && npm run eval -- --count 20` asks questions whose answer is known from the Pokédex (a type multiplier, a base stat), once as is and once with the grounding facts, and prints the score of each. Each question costs a call to the live chatbot.

## Project structure

```
backend/src
  app.ts, index.ts          Express app and startup (listen, then start the import)
  config.ts                 environment validated with zod
  types.ts                  API contract shared with the web app
  controllers/              thin HTTP layer: validate, call a service, respond
  db/                       PostgreSQL connection, tables and repository
  importJob.ts              the import as a one-off job (Cloud Run Job)
  services/
    pokeapi.ts              PokeAPI client and mapping, with a concurrency limit and cache
    pokedexImport.ts        background import job
    markdown.ts, exporter.ts
    chatbot.ts              VirtualBrain client (+ chatbotDemo.ts)
    prompts.ts              prompts and LLM answer parsing
    suggestions.ts          battle ideas: random pool, validation, cache
    chatFacts.ts            chat grounding: Pokémon named in a question → exact facts
    battleEngine.ts         pure battle rules
    battles.ts, battleStore.ts, moves.ts
backend/scripts/eval.ts     accuracy check of the chatbot
infra/                      Terraform (Cloud Run, Artifact Registry, Secret Manager) and deploy.sh
web-app/src
  api/                      fetch client and TanStack Query hooks
  hooks/                    teams, filters, theme, chat, turn-based and story battles
  components/               layout, pokedex, suggestions, chat, team, arena, ui
```

A guided walkthrough of the code is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## What I would do next

- Persist battles in Redis and run the import in a dedicated worker (BullMQ) when scaling horizontally.
- Stream turn-based rounds too (Server-Sent Events) so the LLM's reasoning appears as it is written.
- Observability: structured logs, request ids, and LLM latency, token and fallback-rate metrics.
- End-to-end tests with Playwright on the main flows.
- Let the user play one side against the Virtual game master.

## More screenshots

| Pick a mode | Winner | Story mode |
|---|---|---|
| ![](docs/screenshots/arena-modes.jpg) | ![](docs/screenshots/arena-winner.jpg) | ![](docs/screenshots/arena-story.jpg) |

| Battle log | Light theme | Mobile |
|---|---|---|
| ![](docs/screenshots/arena-log.jpg) | ![](docs/screenshots/pokedex-light.jpg) | ![](docs/screenshots/mobile.jpg) |

---

Data from [PokeAPI](https://pokeapi.co). Pokémon and Pokémon names are trademarks of their respective owners.
