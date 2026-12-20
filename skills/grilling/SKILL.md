---
name: grilling
description: "Grill the user about a plan, decision, or idea one question at a time. Use when they want to stress-test their thinking, including grilling with docs to capture domain vocabulary and architectural decisions."
---

Interview me relentlessly about every aspect of this until we reach a shared understanding. Walk down each branch of the decision tree, resolving dependencies between decisions one-by-one. For each question, provide your recommended answer.

Ask the questions one at a time, waiting for feedback on each question before continuing. Asking multiple questions at once is bewildering.

If a *fact* can be found by exploring the environment (filesystem, tools, etc.), look it up rather than asking me. The *decisions*, though, are mine — put each one to me and wait for my answer.

**With docs:** If the user asks to grill with docs, run [skill://design/playbooks/domain-model.md](../design/playbooks/domain-model.md) alongside the interview. Check fuzzy terms against the project glossary, update `CONTEXT.md` inline as terms are agreed, and offer an ADR when a real trade-off is hard to reverse and surprising without context.

Do not act on the plan itself until I confirm we have reached a shared understanding.
