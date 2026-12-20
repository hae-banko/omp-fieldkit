# Design document review

Use when reviewing a design doc, spec, or ADR before approval.

Input: the document path. Report only; propose edits in the reply rather than changing the doc or code.

## Steps

1. **Freeze the document.** Record the repo-relative path and Git hash. For a committed version, pin it by commit and path. For a working-tree draft, take a verbatim snapshot and record its blob hash (`git hash-object --no-filters`). Give every reviewer the same version.
   *Completion criterion:* The report can identify the exact doc bytes reviewed without relying on a moving branch or working file.

2. **Dispatch four fresh reviewers.** Apply [skill://principles/goldfish-isolation.md](../../principles/goldfish-isolation.md). Send one `task` batch with four entries using `agent: "reviewer"` or `agent: "explore"`. Each entry is read-only and gets the frozen artifact, its question below, and a list of allowed files or path globs. Comprehension gets the doc alone; scope the other lists to the relevant repo files, including definitions and callers needed to check named references. If fresh agents are unavailable, report the review as not run.

   | Persona | Neutral question |
   | :--- | :--- |
   | Comprehension | How would you restate the goal, non-goals, and interfaces as a newcomer? Where did you lose the thread or have to guess? |
   | Zoom-out | How does this fit the existing system? What alternatives or reuse fit, and what work or cost shifts to other parts of the system? |
   | Implementation readiness + codebase details | Could an engineer build this without asking for a design decision? Check every named file, symbol, and API against the real repo. List what resolves, what is new by design, and what is missing or unverified. |
   | Design critic | What failure modes and state transitions or edge cases does the design leave open? What simpler design would meet the same requirements? |

   Ask each for findings with severity (blocker, major, nit), a short quote or exact file/section or line, and the consequence. Accept zero findings; require any coverage gaps to be named.
   *Completion criterion:* Each persona has returned findings or an explicit coverage gap, and the readiness review accounts for every named reference.

3. **Deduplicate.** The parent checks citations against the frozen doc and source, merges findings with the same cause, and keeps distinct consequences and reviewer names. Keep the newcomer's paraphrase; a plausible misreading can show a gap even when the words look right.
   *Completion criterion:* Each remaining finding has one ID and checkable evidence; unverified claims are marked as such.

4. **Resolve findings.** Assign one disposition to every ID:
   - **Propose fix:** Name the exact change and where it belongs. For glossary drift, refer to [skill://design/playbooks/domain-model.md](../../design/playbooks/domain-model.md) for the terminology decision; don't edit the glossary as part of this review.
   - **Contest:** Cite evidence from the reviewed material that refutes the finding. Unwritten intent is not evidence.
   - **Escalate:** Give the user the decision or missing fact and the consequence of leaving it open.
   - **Decline:** State why the cost of the fix outweighs the risk or benefit.

   If a revised doc is available and a re-audit is requested, freeze it and run at most one round with a new Goldfish reviewer. Give no prior findings or expected answers. Compare the returned evidence against the open items and leave anything unresolved visible.
   *Completion criterion:* Every finding has a disposition and rationale; any re-audit identifies its separately frozen revision and remaining issues.

## Reply

Give the document path and hash, the newcomer's paraphrase, and any coverage gaps. Report findings in severity order, or say no findings if the review was complete.

| ID | Severity | Reviewer(s) | Finding and consequence | Evidence | Disposition and next action |
| :--- | :--- | :--- | :--- | :--- | :--- |

Call out decisions the user must make. Once the user approves the design, hand the approved revision to [skill://deliver/playbooks/tickets.md](../../deliver/playbooks/tickets.md) for implementation planning.
