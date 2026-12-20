# Scan for Deepening Opportunities

Use when the user wants a codebase-wide or subsystem scan for architectural friction, testability, and AI-navigability.

1. **Scope before scanning.** Take what the user named; otherwise prioritize recurring hotspots in recent commits. Read the domain glossary (`CONTEXT.md` or configured domain notes) and nearby ADRs. Use the exact terms in [skill://design/references/GLOSSARY.md](../references/GLOSSARY.md) and the seam principles in [skill://design/playbooks/interface.md](interface.md).
   _Done when:_ The search area, domain terms, and relevant decisions are identified.
2. **Trace the friction.** Give an exploratory `task` subagent the scope and ask it to trace real callers, interfaces, adapters, and tests. Look for scattered understanding, interfaces as complex as their implementations, leaking seams, helpers extracted for testing while callers remain untested, and missing behavioral checks. Apply the deletion test: if the interface went away, would complexity concentrate somewhere better or merely move into callers? Ground proposals in observed friction. Surface an ADR conflict only if the evidence warrants reopening the decision, and label it.
   _Done when:_ Every candidate names the files and call paths, the observed cost, and a plausible gain in locality, leverage, or testability.
3. **Present candidates visually.** Use [skill://design/references/HTML-REPORT.md](../references/HTML-REPORT.md) to create a standalone HTML report under the OS temp directory as `architecture-review-<timestamp>.html`, not in the repo. Give each candidate a before/after visual, files, problem, proposed direction, benefits, and strength (Strong / Worth exploring / Speculative). End with the candidate to try first and why. Use native CSS/SVG for simple visuals and Mermaid for graphs when useful. Open the report where supported; ask which candidate the user wants to explore before proposing interfaces.
   _Done when:_ The report path is available and the user has a concrete choice.
4. **Explore a selected candidate.** Once selected, use the `grilling` skill to resolve constraints, test shape, and what belongs behind the seam. Use [skill://design/playbooks/domain-model.md](domain-model.md) for glossary updates and offer an ADR only for a durable decision, including a rejection with a load-bearing reason. If competing interfaces are useful, use [skill://design/references/DESIGN-IT-TWICE.md](../references/DESIGN-IT-TWICE.md).
   _Done when:_ The chosen candidate's decisions are captured or the user has not selected a candidate; do not edit implementation code in the scan.

## Reply

Give the absolute report path, the strongest candidate and its evidence, any ADR conflict, and the next decision for the user.
