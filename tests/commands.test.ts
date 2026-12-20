// Commands and Session Bootstrap Test Suite

import { mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { filterCompletions } from "../src/core/completions.ts";
import {
  findBrokenSkillReferences,
  scanAndValidateMarkdownDir,
  validateMarkdownFrontmatter,
} from "../src/core/markdown-lint.ts";
import {
  createTempFixture,
  createInteractiveCommandContext,
  EXPECTED_COMMANDS,
  fail,
  type TestContext,
} from "./test-utils.ts";
export async function runCommandsSuite(ctx: TestContext): Promise<void> {
  const { registered, sent, handlers } = ctx;

  // 1. Every expected command registered, and no extras
  for (const name of Object.keys(EXPECTED_COMMANDS)) {
    if (!registered[name]) {
      fail(`command missing: ${name}`);
    } else {
      if (!registered[name].description) {
        fail(`command ${name} has empty description`);
      }
    }
  }

  for (const name of Object.keys(registered)) {
    if (!(name in EXPECTED_COMMANDS)) {
      fail(`unexpected command registered: ${name}`);
    }
  }

  // 2. Command execution & companion pointers in hidden custom messages
  for (const name of Object.keys(EXPECTED_COMMANDS)) {
    sent.length = 0;
    ctx.customMessages.length = 0;
    ctx.customMessageOptions.length = 0;
    await registered[name].handler("", {});
    ctx.assertNoDanglingTurnQueues();

    // No command may echo itself back as user text. `pi.sendUserMessage("/<name>")`
    // repaints the editable prompt buffer with the command line, and submitting
    // that text runs the command a second time.
    if (sent.length !== 0) {
      fail(`/${name} echoed user text back into the prompt: ${JSON.stringify(sent)}`);
    }

    const spec = EXPECTED_COMMANDS[name];
    if (spec?.silent) continue;

    const hiddenIdx = ctx.customMessages.findIndex((m) => m.display === false);
    const injected = (ctx.customMessages[hiddenIdx]?.content as string) ?? "";
    if (injected.length === 0) {
      fail(`${name}: empty injected workflow body in custom message`);
    }
    // The turn must be started by the hidden body itself, not a user message.
    if (ctx.customMessageOptions[hiddenIdx]?.triggerTurn !== true) {
      fail(`${name}: hidden workflow body must be sent with { triggerTurn: true }`);
    }

    const expectedCompanions = spec?.companions ?? 0;
    const hasPointer = injected.includes("Companion reference files");
    if (expectedCompanions > 0 && !hasPointer) {
      fail(`${name}: companion pointer missing`);
    }
    if (expectedCompanions === 0 && hasPointer) {
      fail(`${name}: unexpected companion pointer`);
    }
  }

  // Representative multi-turn invocations must not leave queued follow-up or
  // next-turn messages behind for the next user prompt.
  for (const [name, args] of [
    ["learn", "test record"],
    ["pitfall", "test pitfall"],
    ["fieldkit", "issue the timeline card is empty"],
  ] as const) {
    sent.length = 0;
    ctx.customMessages.length = 0;
    ctx.customMessageOptions.length = 0;
    await registered[name].handler(args, {});
    ctx.assertNoDanglingTurnQueues();
  }

  // 3. Argument passthrough: args land in the emitted messages (receipt/body),
  //    never as an echoed command line in the prompt.
  sent.length = 0;
  ctx.customMessages.length = 0;
  await registered["omp-handoff"].handler("finish the auth flow", {});
  if (sent.length !== 0) {
    fail(`omp-handoff: must not echo into the prompt, got ${JSON.stringify(sent)}`);
  }
  const handoffHidden = ctx.customMessages.find((m) => m.display === false);
  if (!((handoffHidden?.content as string) ?? "").includes("finish the auth flow")) {
    fail("omp-handoff: args not injected into hidden workflow body");
  }

  // 4. No command body is a frontmatter-stripping casualty
  for (const name of Object.keys(registered)) {
    ctx.customMessages.length = 0;
    await registered[name].handler("", {});
    const hiddenMsg = ctx.customMessages.find((m) => m.display === false);
    const injected = (hiddenMsg?.content as string) ?? "";
    if (injected.startsWith("---")) fail(`${name}: frontmatter not stripped`);
  }

  // 5. Bootstrap injection lifecycle
  const baseMessages: unknown[] = [
    { role: "compactionSummary", content: [{ type: "text", text: "compacted" }] },
    { role: "user", content: [{ type: "text", text: "hello" }] },
  ];

  function asMessagesResult(value: unknown): unknown[] | null {
    if (!value || typeof value !== "object" || !("messages" in value)) return null;
    return Array.isArray(value.messages) ? value.messages : null;
  }

  function textOfMessage(message: unknown): string {
    if (!message || typeof message !== "object" || !("content" in message)) return "";
    const content: unknown = message.content;
    if (typeof content === "string") return content;
    if (!Array.isArray(content) || content.length === 0) return "";
    const first = content[0];
    if (!first || typeof first !== "object" || !("text" in first)) return "";
    return typeof first.text === "string" ? first.text : "";
  }

  // Main interactive session: injects on context event
  const injected = asMessagesResult(await handlers["context"]?.({ messages: baseMessages }, { hasUI: true }));
  if (!injected || injected.length !== 3) {
    fail("bootstrap: context handler did not return 3 messages");
  } else {
    const first = injected[0];
    if (!first || typeof first !== "object" || !("role" in first) || first.role !== "compactionSummary") {
      fail("bootstrap: compaction summary not preserved at index 0");
    }
    const bootText = textOfMessage(injected[1]);
    if (!bootText.includes("omp-fieldkit:available-commands")) {
      fail("bootstrap: injected message missing marker");
    }
    if (!bootText.includes("/learn") || !bootText.includes("/pitfall") || !bootText.includes("/fieldkit")) {
      fail("bootstrap: injected message does not list commands");
    }
  }

  // Dedup: same messages already containing the marker -> idempotent, no second injection
  const second = await handlers["context"]?.({ messages: injected ?? baseMessages }, { hasUI: true });
  if (second !== undefined) fail("bootstrap: injected twice when marker present");

  // Subagent context (hasUI === false): must NEVER receive bootstrap injection
  const subagentResult = await handlers["context"]?.({ messages: baseMessages }, { hasUI: false });
  if (subagentResult !== undefined) {
    fail("bootstrap: subagent with hasUI: false received bootstrap injection");
  }

  // Subsequent turn after prior turn completes: still injected for interactive session
  const turn2Injected = asMessagesResult(await handlers["context"]?.({ messages: baseMessages }, { hasUI: true }));
  if (!turn2Injected || turn2Injected.length !== 3) {
    fail("bootstrap: subsequent turn did not receive ephemeral context injection");
  }
  // 6. Declarative Completions
  const testOpts = [
    { value: "run", label: "run", description: "Run routine" },
    { value: "scan", label: "scan", description: "Scan session" },
    { value: "list", label: "list", description: "List all" },
  ];

  const filtered = filterCompletions(testOpts, "sc");
  if (filtered.length !== 1 || filtered[0].value !== "scan") {
    fail(`filterCompletions: expected scan, got: ${JSON.stringify(filtered)}`);
  }

  // 7. Markdown Frontmatter Linting & Syntax Validation
  const unclosedCheck = validateMarkdownFrontmatter("---\nname: test\n# missing end");
  if (unclosedCheck.length === 0 || !unclosedCheck[0].includes("Unclosed YAML")) {
    fail("validateMarkdownFrontmatter: failed to detect unclosed frontmatter");
  }

  const dupKeyCheck = validateMarkdownFrontmatter("---\nname: a\nname: b\n---\nbody");
  if (dupKeyCheck.length === 0 || !dupKeyCheck[0].includes("Duplicate frontmatter key")) {
    fail("validateMarkdownFrontmatter: failed to detect duplicate key");
  }

  const quoteCheck = validateMarkdownFrontmatter('---\nname: "unclosed\n---\nbody');
  if (quoteCheck.length === 0 || !quoteCheck[0].includes("Mismatched quotes")) {
    fail("validateMarkdownFrontmatter: failed to detect mismatched quotes");
  }

  const cmdFailures = scanAndValidateMarkdownDir("commands");
  if (cmdFailures.length > 0) {
    fail(`commands markdown lint failures: ${JSON.stringify(cmdFailures, null, 2)}`);
  }

  const skillFailures = scanAndValidateMarkdownDir("skills");
  if (skillFailures.length > 0) {
    fail(`skills markdown lint failures: ${JSON.stringify(skillFailures, null, 2)}`);
  }

  // 7b. Cross-references: a renamed skill or moved playbook must not leave a
  // command or skill pointing at nothing.
  const refFixture = createTempFixture("skill-refs-");
  try {
    const d = refFixture.dir;
    mkdirSync(join(d, "skills", "hub", "playbooks"), { recursive: true });
    mkdirSync(join(d, "commands"), { recursive: true });
    writeFileSync(join(d, "skills", "hub", "SKILL.md"), "---\nname: hub\n---\n[playbooks/a.md](playbooks/a.md)\n");
    writeFileSync(join(d, "skills", "hub", "playbooks", "a.md"), "# A\n```\n[x](template.md) `gone` skill\n```\n");
    writeFileSync(join(d, "skills", "hub", "playbooks", "orphan.md"), "# Orphan\n");
    writeFileSync(
      join(d, "commands", "c.md"),
      "Use the `hub` skill, then the `gone` skill.\nRead skill://hub/playbooks/a.md and skill://hub/playbooks/b.md and skill://gone.\n[ok](../skills/hub/SKILL.md) [bad](missing.md) [tpl](./<name>.md)\n",
    );
    const got = findBrokenSkillReferences(d);
    const want = [
      "commands/c.md: link target missing.md does not exist",
      "commands/c.md: skill://hub/playbooks/b.md does not exist",
      "commands/c.md: skill://gone names no skill in skills/",
      "commands/c.md: mentions the gone skill, which does not exist",
      "skills/hub/SKILL.md: does not route to playbooks/orphan.md",
    ];
    if (JSON.stringify(got) !== JSON.stringify(want)) {
      fail(`findBrokenSkillReferences: expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`);
    }
  } finally {
    refFixture.cleanup();
  }
  const brokenRefs = findBrokenSkillReferences(".");
  if (brokenRefs.length > 0) fail(`broken skill references:\n${brokenRefs.join("\n")}`);

  // 8. /fieldkit: completions narrow to subcommand heads, then complete inside one.
  const fieldkitCmd = registered["fieldkit"];
  const completeFieldkit = (prefix: string) => fieldkitCmd?.getArgumentCompletions?.(prefix) ?? [];
  const heads = completeFieldkit("").map((o) => o.label);
  for (const sub of ["timeline", "tilt", "hindsight", "clarify", "reference", "audits", "backlog", "issue", "math", "help"]) {
    if (!heads.includes(sub)) fail(`/fieldkit completions missing subcommand: ${sub}`);
  }
  const tHeads = completeFieldkit("t").map((o) => o.label);
  if (JSON.stringify(tHeads) !== JSON.stringify(["timeline", "tilt"])) {
    fail(`/fieldkit 't' should narrow to timeline, tilt; got ${JSON.stringify(tHeads)}`);
  }
  const timelineOpts = completeFieldkit("timeline 1").map((o) => o.value);
  if (JSON.stringify(timelineOpts) !== JSON.stringify(["timeline 10", "timeline 15"])) {
    fail(`/fieldkit 'timeline 1' should offer the full argument line; got ${JSON.stringify(timelineOpts)}`);
  }
  const clarifyOpts = completeFieldkit("clarify d").map((o) => o.value);
  if (JSON.stringify(clarifyOpts) !== JSON.stringify(["clarify debug"])) {
    fail(`/fieldkit 'clarify d' should offer clarify debug; got ${JSON.stringify(clarifyOpts)}`);
  }
  if (completeFieldkit("").some((o) => o.value.startsWith("--"))) fail("/fieldkit completions must not use -- prefixes");

  // An unknown subcommand warns and starts no turn.
  {
    const before = ctx.customMessages.length;
    const notes: string[] = [];
    await fieldkitCmd?.handler("nope", { ui: { notify: (m: string) => notes.push(m) } });
    if (ctx.customMessages.length !== before || sent.length !== 0) fail("/fieldkit nope: must not emit messages");
    if (!notes.some((n) => n.includes("Unknown /fieldkit subcommand"))) fail("/fieldkit nope: no warning");
  }

  // `/fieldkit issue` starts a model turn whose body carries the user's text.
  {
    ctx.customMessages.length = 0;
    ctx.customMessageOptions.length = 0;
    await fieldkitCmd?.handler("issue timeline card is empty", {});
    const idx = ctx.customMessages.findIndex((m) => m.display === false);
    const body = String(ctx.customMessages[idx]?.content ?? "");
    if (!body.includes("hae-banko/omp-fieldkit") || !body.includes("timeline card is empty")) {
      fail("/fieldkit issue: hidden body missing the plugin-issue workflow or the user's text");
    }
    if (ctx.customMessageOptions[idx]?.triggerTurn !== true) fail("/fieldkit issue: body must trigger the turn");
  }

  // `/learn recent` and `/learn --recent` both list without a model turn.
  for (const args of ["recent", "--recent"]) {
    ctx.customMessages.length = 0;
    await registered["learn"].handler(args, {});
    if (ctx.customMessages.some((m) => m.display === false)) fail(`/learn ${args}: must not start a workflow turn`);
  }

  // D55: `/fieldkit audits` shows every audit report (not just the newest), zero-turn.
  const auditCmd = registered["fieldkit"];
  if (!auditCmd) {
    fail("/fieldkit: command not registered");
  } else {
    const fixture = createTempFixture("audit-list-");
    const prevCwd = process.cwd();
    try {
      mkdirSync(join(fixture.dir, ".git"));
      // `/audit` resolves the repo from process.cwd(), and the selftest bundle
      // loads command bodies relative to cwd, so the fixture borrows `commands/`.
      symlinkSync(resolve("commands"), join(fixture.dir, "commands"));
      const auditsDir = join(fixture.dir, ".omp", "audits");
      for (const slug of ["alpha", "beta"]) {
        mkdirSync(join(auditsDir, slug), { recursive: true });
        writeFileSync(
          join(auditsDir, slug, "overview.md"),
          `---\ntitle: "${slug} audit"\nversion: "v0.1.0"\nstatus: active\n---\n`,
        );
      }
      mkdirSync(join(auditsDir, "legacy"), { recursive: true });
      writeFileSync(
        join(auditsDir, "legacy", "report.md"),
        `---\ntitle: "legacy audit"\nversion: "v1.0.0"\nstatus: superseded\n---\n`,
      );
      process.chdir(fixture.dir);
      const messagesBefore = ctx.customMessages.length;
      const sentBefore = sent.length;
      await auditCmd.handler("audits", createInteractiveCommandContext());
      const shown = ctx.customMessages
        .slice(messagesBefore)
        .filter((m) => m.customType === "audit-card")
        .map((m) => {
          const details = m.details;
          return details && typeof details === "object" && "slug" in details ? String(details.slug) : "";
        });
      for (const slug of ["alpha", "beta", "legacy"]) {
        if (!shown.includes(slug)) {
          fail(`D55: /fieldkit audits did not show audit "${slug}" (shown: ${shown.join(", ") || "none"})`);
        }
      }
      if (sent.length !== sentBefore || ctx.customMessages.slice(messagesBefore).some((m) => m.display === false)) {
        fail("D55: /fieldkit audits queued an agent turn");
      }
    } finally {
      process.chdir(prevCwd);
      fixture.cleanup();
    }
  }

  // Exercise overlay painting and dismissal through the host's done callback.
  const researchCmd = registered["research"];
  if (researchCmd) {
    const interactiveCtx = createInteractiveCommandContext((call) => call.component.handleInput?.("q"));
    await researchCmd.handler("dashboard", interactiveCtx);
    if (interactiveCtx.customCalls.length === 0) {
      fail("/research dashboard: expected ctx.ui.custom to be invoked in interactive mode");
    } else {
      const call = interactiveCtx.customCalls[0];
      const lines80 = call.renderedFrames[80];
      if (!lines80 || lines80.length === 0) {
        fail("/research dashboard: rendered 0 lines in interactive overlay");
      }
      if ((call.result as { action?: string } | undefined)?.action !== "dismiss") {
        fail("/research dashboard: 'q' did not dismiss the overlay through done()");
      }
    }
  }


  // 11. Full-sweep interactive invocation across all commands
  // Ensures every command executes safely when ctx.hasUI is true without crashing
  for (const name of Object.keys(registered)) {
    const sweepCtx = createInteractiveCommandContext();
    try {
      await registered[name].handler("", sweepCtx);
    } catch (err) {
      fail(`interactive sweep failed on /${name}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
}
