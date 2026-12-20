# Implement a Spec or Tickets

Use when the user wants the work in a spec or tickets implemented and reviewed.

1. **Load the contract.** Read what the user named, including ticket acceptance criteria, linked spec, and any blocking tickets. Use the configured tracker only if the artifacts are not already local. Identify the agreed testing seams and start from the unblocked work.
   _Done when:_ Scope, blockers, acceptance criteria, and test seams are explicit.
2. **Build at the seams.** Use the `tdd` skill where possible: drive one behavior through the agreed seam, see the check fail for the right reason, then implement and refactor. Run scoped tests and typechecks as the work progresses. Before review, run the project's applicable final verification (including broader checks if required by its policy).
   _Done when:_ Each in-scope acceptance criterion is verified or has a specific documented blocker.
3. **Review the finished diff.** Execute [skill://review/playbooks/code-review.md](../../review/playbooks/code-review.md) against both project standards and the originating spec. Address confirmed findings within scope and rerun affected checks. Commit to the current branch only if the user requested a commit.
   _Done when:_ Findings are resolved or explicitly reported, and final verification and commit status are known.

## Reply

Report implemented behavior, test results, review findings and their disposition, remaining blockers, and the commit identifier if committed.
