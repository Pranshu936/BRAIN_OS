<div align="center">

# BrainOS

### Your laptop already knows what you did today. BrainOS just remembers it.

</div>

BrainOS is a personal memory engine that watches how you work — files, terminal, browser, apps — and turns it into a searchable memory you can talk to. No uploads. No cloud database. No account. Everything runs on your machine, indexed and queryable in plain English.

```
"What was I working on yesterday at 3pm?"
"Find the file I had notes about ornithopters in."
"I deleted a JWT auth file last week — what was in it?"
"What do I know about pgvector?"
"Show me everything I worked on this week."
```


## Why it's different

Most "AI memory" tools are really just cloud uploaders with a chat UI bolted on. BrainOS flips that:

- **Nothing raw ever leaves your device** — no file contents, paths, commands, or URLs, ever
- **Memory, not a log** — activity is grouped into coherent *sessions*, the way you'd describe your own day
- **Search by meaning, not filename** — find a file by what's *in* it, even if it's been deleted or renamed
- **No servers, no infra** — one embedded database, vector search included, zero setup
- **Runs everywhere** — macOS, Windows, Linux


## How it's built

Five pieces, all talking locally:

```
┌─────────────────┐        ┌──────────────────────┐        ┌────────────────────┐
│  Electron App    │◄──────►│   Background Agent    │◄──────►│  Python ML Worker    │
│  (Next.js UI)    │  file  │   (Node.js daemon)     │ signal │  (FastAPI)           │
└─────────────────┘ signals └──────────┬─────────────┘        └──────────┬──────────┘
                                        │  file · terminal · app · browser│
                                        ▼                                  ▼
                         ┌──────────────────────────────────────────────────────┐
                         │  events.db   memory.db   fsindex.db  (SQLite + vec)    │
                         └──────────────────────────────────────────────────────┘
```

**Electron App** — the chat UI. Talks to the agent only through local file signals (`.ready`, `.pid`), never a backend.

**Background Agent** (Node.js) — a real OS service, not just a background tab. Installed as a LaunchAgent on macOS, a systemd user service on Linux, and via Task Scheduler on Windows — so it keeps running (and restarts on crash) even after you close the app. Runs four monitors at once and drives the whole pipeline.

**Browser Extension** (Chrome MV3) — works across every Chromium browser, plus a separate Firefox build. Captures *behaviour*, never a content dump.

**ML Worker** (Python + FastAPI) — the brains. Wakes on signal, does the embedding/summarising/retrieval planning, then goes back to sleep and unloads its model after 5 idle minutes.

**Three SQLite files** — `events.db`, `memory.db`, `fsindex.db`. Split by access pattern (write-heavy vs. read-heavy) and retention policy (raw events die after 90 days; memory doesn't). One file each means no lock contention and trivial backups.



## What it actually watches

The rule: capture *behaviour and metadata*, keep raw content local and minimal, never send it anywhere without opt-in.

| Source | What's captured | How |
|---|---|---|
| **Files** | Create/modify/delete, with noise directories excluded | `@parcel/watcher` — native OS file events, handles renames correctly |
| **Terminal** | Command, exit code, cwd, timestamp | Shell hooks append to a log file the agent tails — survives the agent being offline |
| **Browser** | Focus time, selections, copies, clicks, scroll depth, a *typed* content extract per page type | MV3 extension, sent once per tab-leave, `localhost`-only |
| **Apps** | Focused app + window title, polled every 2s | `active-win` |

Deleted files are soft-deleted, not purged — they stay searchable forever. Browser capture deliberately *doesn't* grab `document.body.innerText`; that was tried and dropped, it's mostly nav chrome and ad noise that just confuses the model.


## Sessions, not timestamps

BrainOS doesn't chop your day into clock slots — it detects real work sessions. A session closes after 5 minutes of silence or a git-root change, and reopens the moment you're back. Long sessions get chunked into 15-minute windows for fine-grained recall, while the session as a whole gets a rolled-up summary for the big picture.

Once sessions exist, BrainOS links them: same project, same topic, chained in time, shared files — so asking about one thing can surface everything connected to it.

## Finding files by what's *in* them

Ask "find my ornithopter notes" and there's no filename, no date, maybe no matching word on the page. BrainOS handles this with a three-layer index per file:

1. **Structure** — path, inode, size, timestamps
2. **Fingerprint** — a short LLM summary, keywords, and a summary embedding
3. **Chunks** — a handful of the file's *best* passages, picked by a language-aware splitter (functions for code, headings for Markdown, statements for SQL) and scored on density, keyword signal, and position — each independently embedded

An adaptive debouncer keeps autosave from wrecking performance: a 10-minute editing session that would trigger 300 re-index calls collapses into **one**. And when a file changes significantly, the *old* version gets snapshotted before it's overwritten — so a file that got refactored away, or deleted entirely, is still searchable in its previous form.


## The pipeline

```
Raw events → session detector (rule-based) → session summary + entities + embedding → memory.db
File saved  → structural chunking → per-chunk embed → file summary + embedding → fsindex.db
```

Model usage is split by what the moment demands:

| Task | Model | Why this one |
|---|---|---|
| Session / file summaries | Groq `llama-3.1-8b-instant` | Background work — fast and cheap beats marginally better |
| Query answers | Groq `llama-3.3-70b` | User is watching — quality matters here |
| Output validation | Groq `llama-3.1-8b-instant` | Small model fact-checks the big model's answer |
| Embeddings | `nomic-embed-text`, local only | Embeddings encode private text — they never leave the device |
| Fully local mode | Ollama `qwen2.5:3b` | Zero cloud, for the privacy-maximalist |

Every LLM call gets structured, pre-processed context — never raw files — and every stage has a non-LLM fallback so a flaky API call never breaks the pipeline.


## Answering a query

1. **Classify** the query — time anchor, filename pattern, intent — in under 5ms, no ML involved
2. **Retrieve in parallel** — SQL for time windows, FTS5 for keywords, vector search for meaning, session memory for activity recall
3. **Fuse** the results with Reciprocal Rank Fusion, so a file that ranks well across multiple search paths wins
4. **Check confidence** — vague or scattered results trigger query expansion (synonym expansion + HyDE)
5. **Generate the answer** — top results only, capped at 200 tokens, no invented information allowed
6. **Validate** — a second model catches hallucinated paths or timestamp claims before you ever see them


## Privacy, concretely

**Never leaves your device:** file contents, paths, terminal commands, browser URLs, window titles, embeddings (they *are* your text, encoded), the databases themselves, your secrets.

**Optionally leaves, only if you turn on cloud mode:** a two-sentence session summary, a 500-character file chunk, or a base64 image — with no path, no user ID, no metadata attached. Prefer zero cloud? Flip to Ollama and nothing ever leaves at all.

Secrets live in the OS keychain, get written to a `0600` temp file just long enough for the agent to read them, then get wiped. The browser extension is hard-scoped to `127.0.0.1` — it physically cannot talk to anything else.


## Tech stack

| Layer | Tech | Layer | Tech |
|---|---|---|---|
| Desktop shell | Electron | Vector search | `sqlite-vec` |
| Frontend | Next.js | Full-text search | SQLite FTS5 |
| Agent | Node.js | Embeddings | `nomic-embed-text` |
| File watching | `@parcel/watcher` | Fast LLM | Groq `llama-3.1-8b-instant` |
| ML worker | Python + FastAPI | Quality LLM | Groq `llama-3.3-70b` |
| Database | SQLite + `better-sqlite3` | Local LLM | Ollama `qwen2.5:3b` |
| Secrets | `keytar` | Fusion | Reciprocal Rank Fusion |


## Bets we made (and why)

- **Log file, not a socket**, for terminal capture — a socket loses commands run before the agent starts; a log file replays them.
- **`sqlite-vec`, not FAISS** — one file, one query, SQL filters and vector ranking together.
- **SQLite, not Postgres** — a single-user local app doesn't need a server process.
- **Groq by default, Ollama as the escape hatch** — 100ms cloud inference, or zero-cloud if you want it.
- **Debounced indexing** — 300 saves become 1 index pass.
- **Event-gap sessions, not clock slots** — a 10:55–11:10 stretch of work shouldn't get cut in half.
- **Typed browser signals, not `innerText`** — signal over noise.
- **Embed chunks directly, don't pre-summarise them** — they're already short; compressing twice loses precision.


## On disk

```
~/.brainos/
├── agent.pid / agent.ready / agent.env / agent.log
├── last_seen.json         # terminal replay cursor
├── ml_signal.json         # agent → ML worker signal
├── events.db              # raw log
├── memory.db               # sessions & memory
└── fsindex.db               # file content index
```
