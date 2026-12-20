---
name: deliver
description: "Deliver work from conversation to implementation. Use when the user wants to write a spec (PRD) from the conversation, break a spec into tickets, implement a spec or tickets with TDD and code review, triage issues or pull requests, or wayfind a multi-session effort with a map of open decisions."
---

# Deliver

Turn decisions into specs, tickets, reviewed changes, or a shared map.

| The user wants… | Playbook | Side effects |
|---|---|---|
| Write a spec from the current conversation | [playbooks/spec.md](playbooks/spec.md) | Publishes a spec after confirming test seams |
| Break a spec or plan into dependency-ordered tickets | [playbooks/tickets.md](playbooks/tickets.md) | Publishes approved tickets; leaves the parent issue unchanged |
| Implement a spec or tickets with TDD and code review | [playbooks/implement.md](playbooks/implement.md) | Edits code and tests; commits only when requested |
| Triage issues or external PRs | [playbooks/triage.md](playbooks/triage.md) | Read-only for discovery; changes tracker state, posts comments, or records rejections as directed |
| Wayfind a multi-session effort through open decisions | [playbooks/wayfinder.md](playbooks/wayfinder.md) | Creates or updates tracker maps, tickets, assignments, and resolutions; planning by default |

## Routing Rules

1. Read exactly the matching playbook (`skill://deliver/playbooks/<name>.md`) before acting; do not preload siblings.
2. If ambiguous, name the selected playbook and why in one line; prefer a read-only action when possible.
3. Execute the chosen playbook directly without returning to this router.

## Tracker

Before using the tracker, `/omp-setup` must have configured it. Read `.omp/agents/issue-tracker.md` and `.omp/agents/triage-labels.md` as needed (`docs/agents/` is the legacy fallback). If configuration is missing, ask the user to run `/omp-setup` before tracker operations. An implementation with all inputs supplied locally can proceed without tracker access.
