---
description: Local fieldkit utilities under one command — /fieldkit timeline|tilt|hindsight|clarify|reference|audits|backlog|issue|math.
disable-model-invocation: true
---

# /fieldkit

One entry point for the package's local utilities. Every subcommand except `issue` and
`math` runs in TypeScript only: no prompt queued, no model turn, no tokens.

| Subcommand | What it does |
| --- | --- |
| `timeline [N]` | Project digest card: git commits/tags, knowledge entries, research projects, decision tickets (default 15, max 50). |
| `tilt [reset \| clear-all]` | Tilt-O-Meter card: frustration strikes, swear jar, repo leaderboard (`.omp/tilt.json`, `~/.omp/tilt.json`). `reset` zeroes the session; `clear-all` clears project data. |
| `hindsight [on \| off \| status]` | Toggle the settle-time reflection pass: after a turn that did real work, one hidden pass asks the model whether a design-level change would simplify its answer. Bare toggles. Config: `~/.omp/hindsight.json`. |
| `clarify [on \| off \| debug \| status]` | Toggle prompt clarification: vague prompts get clarifying questions through the `clarify_prompt` tool. Prefix a prompt with `~` to skip it once. `debug` shows the transformed prompt as a card. |
| `reference add <url> [name] \| update <name> \| remove <name> \| list` | Manage `.omp/references/`: git clones the agent reads as untrusted, read-only context. Bare `reference` lists. |
| `audits [<slug>]` | Audit report cards from `.omp/audits/`, newest first; with a slug, that report only. Writing an audit is the `review` skill's audit playbook. |
| `backlog` | Triage status card: unlabeled / needs-triage / agent-ready counts of `.omp/scratch/**/issues/*.md`. |
| `issue <text>` | Report a fieldkit bug or missing feature as a GitHub issue on `hae-banko/omp-fieldkit` (model turn; duplicate check first). |
| `math` | Explain and demo the TUI's native LaTeX rendering (model turn). |

Bare `/fieldkit` or `/fieldkit help` prints this table.
