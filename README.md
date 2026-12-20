# omp-fieldkit

<p align="center">
  <img src="https://img.shields.io/badge/version-0.83.0-8A2BE2" alt="version" />
  <img src="https://img.shields.io/badge/platform-oh--my--pi-4B8BBE" alt="platform" />
  <img src="https://img.shields.io/badge/commands-34-orange" alt="34 slash commands" />
</p>

An extension package for the [oh-my-pi](https://github.com/can1357/oh-my-pi) (`omp`) AI coding agent harness. It provides **34 user-invoked slash commands**, **18 model-invoked skills** (5 of them routers over 25 playbooks, 2 of them hidden references that playbooks link to), multi-agent research workflows, custom TUI card renderers, and an append-only repo-local knowledge base.

---

## Installation

Install directly into `omp` via the public repository URL:

```bash
omp plugin install "git+https://github.com/hae-banko/omp-fieldkit.git#v0.84.0"
```

Or via SSH:

```bash
omp plugin install "git@github.com:hae-banko/omp-fieldkit.git#v0.84.0"
```

> **Note**: After installing or upgrading, exit and restart `omp`. Commands, skills, and tools load at session startup.

### Updating

Git-sourced plugins are not covered by `omp plugin upgrade` (that verb only handles `name@marketplace` plugins and rejects a git URL with `Invalid plugin ID`). To move to a newer release, re-install with `--force`:

```bash
omp plugin install "git+https://github.com/hae-banko/omp-fieldkit.git#v0.84.0" --force
```

`--force` re-resolves the ref and replaces the existing install cleanly (no uninstall needed). Confirm the version that actually landed, then restart `omp`:

```bash
omp plugin list
```

Installed plugins live under `~/.omp/plugins/node_modules/<name>`, so `omp plugin list` (or reading `<that path>/package.json`) is the source of truth for what's live. Commands, skills, and tools are loaded at session startup — an already-running `omp` session keeps the old version until you exit and restart.

#### Knowledge-search upgrade and recovery

No knowledge migration is required. After restarting, the first text search builds
`.omp/cache/kb-index.sqlite` from existing Markdown; older cache schemas rebuild
automatically. Records, pitfalls, research files, audits, and `INDEX.md` are not
rewritten. Continue using the same Markdown-writing workflows.

Search uses tokenized OR/prefix matching, porter stemming, and BM25 ranking with
stable path tie-breaking, rather than matching the entire query as a substring.
Freshness checks read and hash corpus files, including replacements that preserve
their old modification time. The cache avoids repeated FTS construction, not
source-file reads.

If the disk cache is corrupt, locked, or unwritable, search builds the same FTS
index in memory instead. Markdown read errors still surface. No database/WAL
files are removed while other sessions might be using them.

For persistent cache repair, close all `omp` sessions using that repository, then
remove only `.omp/cache/kb-index.sqlite`, `.omp/cache/kb-index.sqlite-wal`,
`.omp/cache/kb-index.sqlite-shm`, and `.omp/cache/kb-index.stamp`, if present.
The next search rebuilds them. **Never remove `.omp/knowledge/` for cache repair.**

---

## Repository Initialization

Run setup once per repository to configure issue tracking, label vocabulary, and domain doc layouts:

```bash
/omp-setup
```

By default, `/omp-setup` initializes a local markdown issue tracker under `.omp/scratch/` (legacy `.scratch/` supported). GitHub and GitLab tracker integrations are also supported.

---

## Subsystem Overview

### 1. Planning & Feature Delivery (skills)
- **`deliver`**: spec from the conversation → tracer-bullet tickets → implement with TDD + code review; also triage and wayfinding for multi-session work.
- **`design`**: interfaces, domain model and ADRs, prototypes, control loops, deepening scans, and a council of fresh-context personas for high-stakes forks.
- **`grilling`**: one-question-at-a-time interview, optionally writing `CONTEXT.md`/ADRs as terms resolve.
- **`review`**: code review, blast radius, adversarial, over-engineering, independent audits into `.omp/audits/`, and goldfish review of design docs.

### 2. Multi-Agent Deep Research
- **/research**: Scaffolds a structured research plan (`outline.yaml`, comparison `fields.yaml`, and DAG dependencies) with live review dashboard.
- **/research-deep**: Executes parallel background search waves in topological OODA loops with `<upstream-context>` prompt injection to collect verified JSON evidence.
- **/research-report**: Compiles verified JSON results into a comparative markdown report (`report.md`) with tradeoff matrices, execution provenance, and cited source links.
- **/research-add-items** & **/research-add-fields**: Extends existing research outlines and field frameworks.

### 3. Knowledge Base & History
- **/learn**: Appends engineering lessons, audits, or notes into `.omp/knowledge/records/` (omp's built-in `/record` took the old name).
- **/pitfall**: Captures runtime mistakes and debugging discoveries into `.omp/knowledge/pitfalls/`.
- **Zero-turn Knowledge Surfacing**: before each turn, prompt keywords are matched against `.omp/knowledge/` off the UI thread and relevant findings are appended to the system prompt.

### 4. Local utilities: `/fieldkit`
- `timeline`, `tilt`, `audits`, `backlog` show cards; `hindsight` and `clarify` toggle session features; `reference` manages `.omp/references/`. None of these starts a model turn.
- `issue` files a fieldkit bug on GitHub; `math` demos LaTeX rendering (both start a turn).

---


## Slash Commands (10 User-Invoked Commands)

| Command | Category | Description |
| --- | --- | --- |
| `/research` | Research | Creates a structured research plan (scaffold outline topics, comparison dimensions & dependencies). |
| `/research-add-items` | Research | Appends research items to an existing `outline.yaml`. |
| `/research-add-fields` | Research | Appends field definitions to an existing `fields.yaml`. |
| `/research-deep` | Research | Executes parallel web research waves to gather facts, citations & codebase evidence into JSON. |
| `/research-report` | Research | Compiles research into a comparative report with tradeoff tables, provenance & source links. |
| `/learn` | Knowledge | Saves a durable lesson, audit, or note to `.omp/knowledge/`. `recent` lists entries without a model turn. |
| `/pitfall` | Knowledge | Captures a runtime mistake into `.omp/knowledge/`. `recent` lists entries without a model turn. |
| `/omp-setup` | Upkeep | Configures issue tracker, triage labels, and domain layout for a repository. |
| `/omp-handoff` | Upkeep | Compacts current conversation into a handoff document for another agent session. |
| `/fieldkit` | Upkeep | `timeline [N]`, `tilt [reset\|clear-all]`, `hindsight [on\|off\|status]`, `clarify [on\|off\|debug\|status]`, `reference add\|update\|remove\|list`, `audits [<slug>]`, `backlog`, `issue <text>`, `math`. |

Commands removed in 0.84.0 and where their workflow lives now: see `CHANGELOG.md`.

---

## Model-Invoked Skills (17 Skills)

Omp automatically loads model-invoked skills when conversation or codebase context matches the skill condition. A **router** skill lists every task its family covers and reads exactly one **playbook** for the task at hand, so only that procedure enters the context.

### Routers

| Skill | Playbooks | Side effects |
| --- | --- | --- |
| `review` | `code-review` (Standards + Spec), `blast-radius`, `adversarial` (findings survive only with a run), `overengineering-diff`, `overengineering-audit`, `ponytail-debt`, `audit` (independent audit into `.omp/audits/`), `design-doc` (fresh-context "goldfish" reviewers on a design doc, then a resolve step) | Report only; `audit` writes its report. |
| `investigate` | `diagnose` (bugs, flakes, perf regressions), `how` (trace the real code path), `why` (recover design rationale from history) | `how`/`why` read-only; `diagnose` instruments and fixes. |
| `verify` | `runtime-skill` (project-local skill that drives the real app) + `runtime-skill-maintain`, `formal` (model checking, mutant check, models kept local in `.omp/specs/`) + `formal-maintain`, `statechart` (turn a TLC counterexample into numbered steps and a Mermaid chart, then replay it against the code), `benchmark` (vet a perf claim), `doc-drift` (classify doc-vs-code gaps as missing / intentional / unexplained) | Writes `.omp/skills/`, `.omp/specs/`, tests and docs as each playbook states; `doc-drift` reports only. |
| `design` | `interface` (deep modules, seams, design it twice), `domain-model` (`CONTEXT.md`, ADRs), `prototype` (throwaway logic/UI), `control-loop` (agentic sensor/controller/actuator loops), `figure-it-out` (plan and run a large change with a decision log), `deepening-scan` (find shallow modules, HTML report), `council` (parallel persona subagents, blind cross-critique, consensus partition) | Proposals by default; `domain-model` writes docs; `prototype` writes throwaway code; `figure-it-out` edits per the agreed plan and asks before paid or long runs. |
| `deliver` | `spec` (spec from the conversation), `tickets` (tracer-bullet tickets with blocking edges), `implement` (TDD at agreed seams, code review before commit), `triage` (issues/PRs into agent-ready briefs), `wayfinder` (multi-session decision map) | Writes to the tracker configured by `/omp-setup`; `implement` edits code. |
| `show-me` | `show` (diagrams, sketches, focused HTML), `teach` (multi-session teaching workspace: mission, lessons, learning record) | `show` read-only; `teach` writes the workspace files. |
| `improve-skills` | `author` (house style, router/playbook layout), `eval` (old vs new skills in real `omp` runs, blinded judging), `reflect` (session → skill edits), `correct` (repeated mistakes → enforced checks), `from-sessions` (durable preferences from past sessions), `routinize` (repeated ad-hoc work → scripts under `scripts/routines/`) | Skill and script edits only after approval. |

### Standalone

| Skill | Description | Trigger Condition |
| --- | --- | --- |
| `grilling` | Relentless one-question-at-a-time interview until decisions resolve; optionally records terms and ADRs as they resolve. | Plan or design worth stress-testing before building. |
| `tdd` | Red-green-refactor test-first loop at pre-agreed seams. | Building a feature or fixing a bug covered by tests. |
| `research` | Fact-finding against primary sources using subagents (`librarian`/`scout`). | Questions requiring evidence from docs, source, or APIs. |
| `resolving-merge-conflicts` | Resolves git merge/rebase conflicts hunk-by-hunk by intent. | Active git merge or rebase conflict in progress. |
| `using-references` | Consults cloned reference corpus before reconstructing external algorithms. | Implementing complex algorithms with available reference source. |
| `using-tern` | Drives the Tern terminal with the `tern` CLI: long processes in their own session, reading pane output, opening files for the user. | Session runs in Tern and a dev server/long build needs its own pane, or user asks about Tern sessions/panes. |
| `using-git-worktrees` | Isolates feature work in a dedicated git worktree (`.worktrees/`). | **User-invoked only**: explicitly requested by user. |
| `ponytail` | Enforces the Ladder: YAGNI → reuse in codebase → stdlib → native platform → shortest diff. | Any coding, refactoring, fixing, or designing task. |

### Hidden references

Not listed in the system prompt, so they cost no context until a playbook links to one (`skill://<name>/...`) or you ask for it by name.

| Skill | Contents |
| --- | --- |
| `principles` | 25 engineering principles, one file each (fix root causes, attack the premise, prove it works, goldfish isolation for fresh-context reviewers, ...). Playbooks link the principle at the step where it applies. |
| `unslop` | Writing standard for replies, docs, commit and PR text: plain words, no AI tells. |

---

## Extension Architecture & Guardrails

- **Append-Only Knowledge Base (`.omp/knowledge/`)**: Records, pitfalls, and index files are protected from overwrites and in-place edits. Two status-bar widgets track session blocks and new file ingest counts. Search is driven by a SQLite FTS5 index with content SHA-256 fingerprint freshness checking, stable BM25/path tie-breaking, in-place schema recovery on corruption, and in-memory FTS fallback when the on-disk cache cannot be opened or written.
- **KV Cache Prefix Stability**: Dynamic system prompt extensions (`clarify`, `kb-index-injector`) strictly append to `evt.systemPrompt` tail, preserving base prompt prefix hashing to maintain high LLM prompt cache hit rates (>90%).
- **ANSI Card Layout Engine (`src/research/research-format.ts`)**: TUI transcript cards use width-aware layout primitives with ANSI escape sequence stripping, preserving 76-column box alignment across CJK text, emoji, and colored borders.

---

## License & Attribution

Distributed under the [MIT License](LICENSE).

Adapted from open-source extension suites (all MIT licensed):
- [mattpocock/skills](https://github.com/mattpocock/skills) — Command and skill structure patterns.
- [obra/superpowers](https://github.com/obra/superpowers) — Bootstrap injection pattern.
- [Weizhena/deep-research-skills](https://github.com/Weizhena/deep-research-skills) — Deep research workflow architecture.
- [humanlayer/skills](https://github.com/humanlayer/humanlayer) — `show-me` skill and the `design` control-loop playbook.
- [dkmnx/pi-clarify](https://github.com/dkmnx/pi-clarify) — Prompt clarification pattern.
- [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) — Ponytail lazy senior dev skill and over-engineering audit/review suite.
- [google/elephant-goldfish-model](https://github.com/google/elephant-goldfish-model) (Apache-2.0) — ideas behind goldfish isolation, the `design-doc` review personas and resolve step, and `doc-drift`; rewritten, not copied.
- [cursor/plugins](https://github.com/cursor/plugins) — `pstack` (Copyright (c) 2026 Lauren Tan) and `cursor-team-kit` (Copyright (c) 2026 Cursor) skills, adapted into the `review` (blast-radius, adversarial), `investigate` (how, why), `verify` (statechart and others), `design` and `improve-skills` (eval, reflect, correct, from-sessions) playbooks, and the hidden `principles` and `unslop` skills.
