# Audit a Codebase Area

Use when the user wants an independent audit of a codebase area, architecture, or idea saved under `.omp/audits/`.

1. **Identify scope and destination.** Take what the user named, derive a kebab-case slug, and check for `.omp/audits/<slug>/overview.md` or the legacy `report.md`. Read [skill://review/references/AUDIT-FORMAT.md](../references/AUDIT-FORMAT.md). If requested mid-work, delegate the remaining steps to a background `task` and return to the primary work; give the subagent the scope, gathered evidence, format path, target paths, and revision policy. For a dedicated audit, proceed inline.
   _Done when:_ Scope, active path, format, and responsible agent are known.
2. **Evaluate independently.** Trace real execution paths, architecture, security and safety assumptions, performance bounds, edge cases, and invariants as appropriate. Challenge the premise and separate root causes from symptoms. Use code locations, traces, or structural evidence for each finding; distinguish inference from observation.
   _Done when:_ Every finding cites evidence and explains its consequence, and unsettled hypotheses are marked.
3. **Write or revise.** Follow the format's required frontmatter and sections. For a multi-component audit, put details under `subtopics/<name>.md` and link to each from the overview. Create new reports with `write`. Revise an existing report using `edit` if it has `## Revision History`; bump version (patch for clarifications, minor for scope or finding changes, major for fundamental changes), update `updated` and `status`, and add a revision entry. If the guard prevents editing a legacy report, preserve it and create `overview.md` if absent; otherwise report that the update is blocked. To archive, `read` the prior report and `write` it to a new `archive/vX.Y.Z.md`; never overwrite snapshots or use shell file mutation inside `.omp/audits/`.
   _Done when:_ The active report and subtopic links exist with matching version and revision history, or any blocked update is identified.

## Reply

Give the verdict, most important evidence-backed finding, and report path. For a background audit, distinguish a delegated write from a saved report. The user can browse saved reports with `/fieldkit audits`.
