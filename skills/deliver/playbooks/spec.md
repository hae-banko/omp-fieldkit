# Write a Spec

Use when the user wants a spec (PRD) from the current conversation and codebase.

1. **Ground the scope.** Use what the user named and the decisions already made; synthesize rather than conduct a new interview. Read relevant code, domain vocabulary, and ADRs. Load the tracker and role configuration from `/omp-setup` (`.omp/agents/`, falling back to `docs/agents/`).
   _Done when:_ The user problem, agreed scope, applicable ADRs, and publication destination are identified.
2. **Confirm test seams.** Prefer existing seams, as high in the codebase as possible. If new ones are needed, propose the fewest, ideally one. Check with the user that these seams match expectations.
   _Done when:_ The seam and observable behavior to test are agreed.
3. **Write the spec.** Use the following sections:
   - **Problem Statement** and **Solution:** Describe both from the user's perspective.
   - **User Stories:** Enumerate the feature's full scope as “As an actor, I want a feature, so that benefit.”
   - **Implementation Decisions:** Capture affected modules and interfaces, design decisions, schema changes, API contracts, and interactions. Avoid paths and code snippets that quickly age; inline only a trimmed prototype fragment that expresses a decision more clearly than prose, and identify its origin.
   - **Testing Decisions:** Describe the public behavior to test, which modules and seams to drive, and relevant test prior art.
   - **Out of Scope** and **Further Notes:** Make exclusions explicit and record any remaining context.
   _Done when:_ The spec covers every agreed behavior and its test surface without inventing undecided requirements.
4. **Publish.** Use the configured tracker and apply the configured `ready-for-agent` role without another triage pass.
   _Done when:_ The tracker returns an issue reference, or the configured local spec file exists at its designated path, with the ready state recorded.

## Reply

Give the published spec title and URL or path, the ready state, and the agreed test seams. If blocked before publication, name the unresolved prerequisite.
