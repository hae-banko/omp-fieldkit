---
name: design
description: "Design before or while building. Use when the user wants to design a module interface, place a seam, scan for architectural deepening opportunities to improve testability or AI-navigability, get a second opinion through a council or multi-perspective deliberation, agree on domain terms or record an ADR, prototype UI or state logic, design an agentic control loop, or figure out a large migration or multi-part change no narrower workflow fits."
---

# Design

Architectural design, interface deepening, domain modeling, interactive prototyping, agentic control loops, and workflows for large changes.

| The user wants… | Playbook | Side effects |
| :--- | :--- | :--- |
| Deep module interface, deepening shallow code, seam placement, testability, or alternative interfaces (design it twice) | [playbooks/interface.md](playbooks/interface.md) | Edits code only after approval (read-only design proposals by default) |
| Scan a codebase or area for architectural deepening opportunities | [playbooks/deepening-scan.md](playbooks/deepening-scan.md) | Writes and opens a temporary HTML report; domain notes only during follow-up decisions |
| Get a second opinion or deliberate on an engineering fork with a council | [playbooks/council.md](playbooks/council.md) | Runs parallel subagents; saves a verdict under `.omp/scratch/debates/` only on request |
| Pin down domain terminology, ubiquitous language, context boundaries, or record architectural decisions (ADRs) | [playbooks/domain-model.md](playbooks/domain-model.md) | Writes `CONTEXT.md` / `CONTEXT-MAP.md` and `.omp/adr/NNNN-*.md` |
| Build a throwaway prototype to sanity-check state logic/transitions (terminal app) or explore UI variations (route switcher) | [playbooks/prototype.md](playbooks/prototype.md) | Writes throwaway prototype code or UI route |
| Design and build an agentic control loop (sensor, controller, actuator skill, recurring CI workflow, memory file) | [playbooks/control-loop.md](playbooks/control-loop.md) | Writes scripts, repo-local skill, CI workflow YAML, and memory file |
| Plan and run a large migration or multi-part change no narrower workflow fits ("figure it out"), with a hypothesis loop and a decision log | [playbooks/figure-it-out.md](playbooks/figure-it-out.md) | Edits code per the agreed plan; writes `.omp/scratch/<slug>/decisions.tsv`; asks before paid or long runs |

## Routing Rules

1. **Read exactly one matching playbook**: Load `skill://design/playbooks/<name>.md` before taking action. Do not preload sibling playbooks.
2. **Ambiguous intent**: State in one line which playbook was selected and why; prefer the more conservative (read-only) playbook when uncertain.
3. **One hop**: Execute the task directly within the chosen playbook; never route back to another router.

## Shared Principles

All playbooks follow the engineering principles in the hidden `principles` skill ([skill://principles/SKILL.md](../principles/SKILL.md)); each playbook links the specific principle at the step where it applies. Use the authoritative deep-module vocabulary in [skill://design/references/GLOSSARY.md](references/GLOSSARY.md).
