# Documentation drift

Use when checking whether docs still match the code they describe.

Input: one or more doc paths and the code scope. Use the requested revision, or the current checkout if none is named. Report only unless the user approves edits.

## Steps

1. **Inventory claims.** Read the docs and list each checkable interface, state or transition, invariant, file path, and domain term. Cite the section or line. Separate claims about the current system from plans and non-goals.
   *Completion criterion:* Every checkable claim in each doc has a location and a corresponding code area or an explicit scope gap.

2. **Check the code.** Trace relevant definitions and behavior in the named scope. For each claim, cite code paths and lines or symbols; for an apparent absence, record the paths and names searched. A matching name is not proof of matching behavior. Flag anything you could not verify rather than calling it drift.

   For large docs, optionally delegate a second pass using [skill://principles/goldfish-isolation.md](../../principles/goldfish-isolation.md). Ask a fresh read-only reviewer which claims match the named code and which do not. Give it the docs and allowed code paths, not your inventory or findings. Check its evidence before merging results.
   *Completion criterion:* Each claim is supported, contradicted, or explicitly unverified, with evidence or a coverage gap.

3. **Classify each gap.** Look for a recorded decision that explains the exact difference. Use one label per discrepancy:
   - **Missing:** The doc calls for behavior that the scoped code does not implement, and no recorded decision explains the omission.
   - **Intentional:** A recorded decision explains the difference. Cite the ADR, issue, commit, or note.
   - **Unexplained deviation:** The code does something different and no recorded decision explains why.

   *Completion criterion:* Each discrepancy has one classification, doc and code evidence, and a decision citation if intentional.

4. **Recommend one action.** Choose **code change** when the doc is still the contract, **design correction** when the doc should change to match the code, or **accept** when the deviation should stand (cite an existing ADR or note, or propose recording one). State why and name any decision the user must make.
   *Completion criterion:* Each discrepancy has one justified action. No edits are made without approval.

## Reply

State the docs, code scope, and revision checked. Report discrepancies in this table and list any unverified claims separately. Say “No drift found in checked claims” if none differ; disclose any gaps in coverage.

| Doc claim and location | Code evidence or search | Classification | Decision record | Recommended action and why |
| :--- | :--- | :--- | :--- | :--- |
