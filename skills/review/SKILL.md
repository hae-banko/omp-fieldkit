---
name: review
description: "Review a branch, PR, or work in progress against standards and spec; trace blast radius; stress-test a change; find over-engineering in a diff or bloat across a repo; list ponytail debt; audit a codebase area into .omp/audits; or review a design doc, spec, or RFC with fresh-context goldfish reviewers before building. Reports only, never fixes."
---

# Review Router

Route code, architecture, and complexity reviews to dedicated analytical playbooks.

| The user wants… | Playbook | Side effects |
|---|---|---|
| Review changes against coding standards and originating spec ("review since X", branch/PR review) | [playbooks/code-review.md](playbooks/code-review.md) | Read-only report |
| Find what a change breaks beyond the diff, evaluate risk, or prove safety premise ("blast radius", "what could this break") | [playbooks/blast-radius.md](playbooks/blast-radius.md) | Read-only report |
| Stress-test a change or design with parallel adversaries proven by real runs ("interrogate", "adversarial review", "tear this apart", "stress test this code") | [playbooks/adversarial.md](playbooks/adversarial.md) | Read-only report |
| Review a diff or branch exclusively for complexity, dead flexibility, and cuts ("over-engineering review", "what can we delete", "is this over-engineered") | [playbooks/overengineering-diff.md](playbooks/overengineering-diff.md) | Read-only report |
| Audit an entire repository for architectural bloat and redundant dependencies ("audit codebase", "find bloat") | [playbooks/overengineering-audit.md](playbooks/overengineering-audit.md) | Read-only report |
| Harvest deliberate shortcut comments and upgrade triggers into a debt ledger ("ponytail debt", "ponytail ledger", "what did ponytail defer") | [playbooks/ponytail-debt.md](playbooks/ponytail-debt.md) | Read-only report |
| Audit a codebase area, architecture, or idea and save a formal report | [playbooks/audit.md](playbooks/audit.md) | Writes or revises a report in `.omp/audits/` |
| Review a design doc, spec, or RFC with fresh-context goldfish reviewers before building | [playbooks/design-doc.md](playbooks/design-doc.md) | Runs isolated reviewers; read-only report by default |

## Routing Rules

- Read exactly the one matching playbook (`skill://review/playbooks/<name>.md`) before acting; do not preload siblings.
- If ambiguous, state which playbook was selected and why in one line; prefer the more conservative (read-only) playbook.
- One hop: a playbook never sends the agent back to a router. A playbook may invoke standalone skills (`using-git-worktrees`, `using-references`, `tdd`) or another router's playbook via full `skill://` URL.

## Shared Family Rules

- Review produces a report, not implementation changes. Only write the requested audit artifact or apply user-approved follow-up changes.
