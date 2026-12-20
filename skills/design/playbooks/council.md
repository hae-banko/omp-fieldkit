# Deliberate with a Council

Use when the user wants a second opinion, deliberation, or independent engineering perspectives on a difficult decision.

1. **Frame the decision.** Use what the user named. State the decision, viable alternatives, known constraints, and relevant artifacts. Pick one preset based on the domain unless the user requested other lenses:
   - **Software:** Minimalist — question whether the change needs to exist and prefer deletion or native primitives. Systems Architect — examine depth, seams, coupling, and maintenance. Security & Invariant Auditor — check defensive boundaries, failure modes, and safety requirements.
   - **ML:** Model Architect — reason about architectures, objectives, scaling, and representations. Eval Critic — check leakage, baselines, ablations, and statistical evidence. Inference Engineer — assess memory, latency, throughput, quantization, and serving cost.
   - **Embedded:** Realtime Auditor — examine interrupts, deadlines, memory placement, and allocation. Hardware Safety — inspect peripheral contention, DMA reachability, register configuration, and recovery. Baremetal Pragmatist — weigh abstraction cost, HAL dependencies, and maintainability.
   - **EE:** Signal & Power Integrity — assess impedance, noise, grounding, and decoupling. Component DFM — evaluate sourcing, thermal limits, pin-mux conflicts, and testability. Safety & Compliance — check fail-safe states, protection, and applicable standards.
   _Done when:_ The brief names the question, artifacts, and distinct personas.
2. **Collect independent drafts.** Dispatch one real `task` subagent per persona in one parallel batch. Give each its lens and the same decision brief, with access to relevant source files, references, or primary documentation. Ask for a stance, recommendation, constraints, supporting evidence, caveats, and the evidence that could change the recommendation. Do not share other drafts. If subagents are unavailable, report the limitation rather than simulating them.
   _Done when:_ Every dispatched persona has returned a draft or is explicitly recorded as unavailable.
3. **Cross-critique blind, when useful.** If the user asks for debate or contested/high-stakes claims warrant it, remove authors and persona labels, assign neutral IDs, and dispatch fresh parallel critics. Each compares the anonymous proposals, focusing on a different one: test assumptions, identify missing invariants, and challenge the trade-offs with evidence. Keep critiques distinct from the original authors' positions.
   _Done when:_ Critiques are collected and linked to proposal IDs, or the optional round is explicitly skipped.
4. **Partition and conclude.** Put only points explicitly supported by all respondents in **Agree**; record incompatible positions and why in **Disagree**; put missing evidence, unanswered questions, and claims that were not evaluated in **Open**. Weigh evidence rather than counting votes. Write the verdict with the recommended next step, dissent, assumptions, and what would change it. If the user asks to save, write the same verdict to a new `.omp/scratch/debates/<date>_<slug>.md`, without overwriting an earlier verdict.
   _Done when:_ Every decision-relevant point is in one partition and the recommendation is justified; any requested save has a path.

## Reply

Give the written verdict: recommendation, Agree / Disagree / Open, and the next check or action. Mention missing perspectives and the saved path if applicable. Do not implement the verdict as part of deliberation.
