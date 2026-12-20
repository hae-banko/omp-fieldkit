---
name: show-me
description: "Show the current topic visually with diagrams, code sketches, diffs, or focused HTML; or teach a topic over multiple sessions using a mission, HTML lessons, practice, and learning records."
---

# Show Me

Choose a quick visual explanation or a durable teaching workspace.

| The user wants… | Playbook | Side effects |
|---|---|---|
| See an architecture, flow, UI, or concept in a concise visual | [playbooks/show.md](playbooks/show.md) | Read-only explanation by default; may write and open a focused HTML artifact |
| Learn a topic over multiple sessions or continue an existing course | [playbooks/teach.md](playbooks/teach.md) | Writes lesson and teaching workspace files; mission changes require confirmation |

## Routing Rules

1. Read exactly the matching playbook (`skill://show-me/playbooks/<name>.md`) before acting; do not preload siblings.
2. If ambiguous, say which playbook you chose and why in one line; prefer a read-only visual over creating a course.
3. Execute the chosen playbook directly without returning to this router.
