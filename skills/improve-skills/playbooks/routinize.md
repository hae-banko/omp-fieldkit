# Routinize Repeated Work

Use when the user wants to turn repeated shell, build, launch, or configuration work into reusable parameterized scripts, or inspect or run an existing routine.

1. **Ground the routine set and intent.** Read `scripts/routines/manifest.json` at the repo root, treating its absence as an empty set. Use what the user named to choose extraction, listing, or execution. For listing, return registered IDs, descriptions, parameters, and tags. For execution, look up the exact ID, supply the named arguments or parameter overrides, and invoke `run_routine`; do not recreate the script. Only extraction continues to step 2.
   _Done when:_ The requested list or run result is known, or extraction scope and existing routines are identified.
2. **Find recurring work.** Dispatch a background `task` with [skill://improve-skills/references/ROUTINIZE-BRIEF.md](../references/ROUTINIZE-BRIEF.md) and the user's scope. Have it compare the active transcript, existing routines, `.omp/extensions/`, and skills. Ask it to classify each evidence-backed proposal as a routine, extension, or skill graduation (`prune-skill`).
   _Done when:_ Every candidate cites repeated occurrences, names a target, and explains why an existing routine does or does not suffice.
3. **Propose and get item-level approval.** Show each type, target, occurrence citations, draft, parameters that account for variance, and manifest changes if applicable. Record approve, edit-then-write, or reject separately for each item.
   _Done when:_ Every item to be written has an explicit approval and any requested edits.
4. **Write approved items.** Follow [skill://improve-skills/references/ROUTINE-FORMAT.md](../references/ROUTINE-FORMAT.md). For routines, keep compatible defaults when extending, update `scripts/routines/manifest.json`, and ensure `scripts/routines/` is gitignored. For extensions, write the approved `.omp/extensions/<slug>.ts`. For graduation, write the replacement before deleting the mechanical skill, and delete that skill only with explicit approval.
   _Done when:_ Approved scripts and manifest entries or extension files agree, and no rejected or unapproved item was written or deleted.

## Reply

For extraction, list what changed, its path and routine ID if applicable, and declined proposals. Note that future sessions discover routines from `scripts/routines/`. For listing or running, give the registered routines or actual run result, respectively.
