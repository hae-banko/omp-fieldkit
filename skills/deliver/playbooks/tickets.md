# Break Work into Tickets

Use when the user wants to turn a spec, plan, or conversation into implementation tickets.

1. **Gather context.** Fetch what the user named, including the full body and comments if it is an issue. Read the relevant code, domain glossary, ADRs, and the tracker and triage role configuration from `/omp-setup` (`.omp/agents/`, with legacy `docs/agents/` fallback). Identify any prefactoring that would simplify the work.
   _Done when:_ The target behavior, constraints, tracker, and relevant prefactoring are known.
2. **Draft tracer bullets.** Make each ticket a narrow, complete path through the affected layers, demoable or verifiable independently and small enough for a fresh context. Put prerequisite prefactoring first. Name only blockers that genuinely prevent starting; tickets whose blockers are done form the frontier. For a mechanical refactor too wide to land vertically, use expand–contract: introduce the new form alongside the old, migrate callers in independently green batches, then remove the old form once all batches land.
   _Done when:_ Every ticket has a title, end-to-end behavior, checkable acceptance criteria, and a list of blocking tickets; the graph is acyclic.
3. **Review the breakdown.** Show the user the numbered titles, blockers, and what each delivers. Ask about granularity, incorrect edges, merges, and splits. Revise before publishing.
   _Done when:_ The user approves the ticket breakdown.
4. **Publish blockers first.** For local markdown, number separate files from `01` under `.omp/scratch/<feature>/issues/` (or the configured legacy `.scratch/` location). Use `# <NN> — <Title>`, `What to build`, `Blocked by` (numbers/titles or none), `Status` (configured ready role), and acceptance checkboxes. For a remote tracker, create one issue per ticket with a parent reference if applicable, behavior, acceptance checkboxes, and blockers using native relationships where possible or a `Blocked by` section otherwise. Apply `ready-for-agent` as mapped unless the user said otherwise. Leave the parent issue unchanged. Avoid brittle paths and snippets in ticket bodies; use only a trimmed prototype excerpt when it encodes a decision better than prose.
   _Done when:_ Every approved ticket has a real path or identifier, accurate dependency links, and the intended triage state.

## Reply

List the tickets by title and URL or path, with blockers, and identify the current ready frontier.
