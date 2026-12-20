// omp-fieldkit — extension entry point.
//
// Registers every slash command in this package. Workflow bodies are plain
// markdown under ../commands (editable without touching code); companion
// reference files (agent briefs, HTML scaffolds, seed templates, formats)
// are disclosed to the agent as absolute-path pointers in the injected
// message, so they stay out of the prompt until the workflow needs them.
//
// Adapted from Matt Pocock's skills (https://github.com/mattpocock/skills, MIT).
//
// The types in ./api.ts are minimal structural contracts for the subset of the
// omp ExtensionAPI this package uses; the runtime passes the full API, which
// is a structural superset, so this remains assignable both ways.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import type { CommandContext, ExtensionApi } from "./core/api.ts";
import { installBootstrap } from "./core/bootstrap.ts";
import { installClarify, isClarifyDebugEnabled, isClarifyEnabled, toggleClarifyState } from "./features/clarify.ts";
import {
  installHindsight,
  isHindsightEnabled,
  reloadHindsightConfig,
  setHindsightEnabled,
  hindsightToggleMessages,
} from "./features/hindsight.ts";
import { installKnowledgeTool } from "./knowledge/knowledge-tool.ts";
import {
  findRepoRoot,
  listArchivedResearchProjects,
  listAuditSlugs,
  listReferences,
  listResearchProjects,
  resolveResearchProjectDir,
} from "./core/locators.ts";
import {
  filterCompletions,
  type CompletionOption,
} from "./core/completions.ts";
import { installPolicy } from "./knowledge/policy.ts";
import { installReferenceResultRenderer, runReferenceCommand } from "./features/references.ts";
import { runRecentCommand } from "./features/recent-command.ts";
import { installTimelineRenderer, runTimelineCommand } from "./features/timeline.ts";
import { installTilt, runTiltCommand } from "./features/tilt.ts";
import {
  archiveResearchProject,
  getResearchDashboardMetrics,
  getResearchReviewPayload,
  listResearchSummaries,
  readProject,
  removeResearchProject,
  unarchiveResearchProject,
} from "./research/research-store.ts";
import { installKbIngestStatus } from "./knowledge/kb-ingest-status.ts";
import { installKbGuardStatus } from "./knowledge/kb-guard-status.ts";
import { installKbIndexInjector } from "./knowledge/kb-index-injector.ts";
import {
  createResearchOverlay,
  type ResearchOverlayAction,
} from "./research/research-overlay.ts";
import { installRoutinesTool } from "./features/routines.ts";
import {
  installResearchDashboardRenderer,
  installResearchErrorRenderer,
  installResearchHelpRenderer,
  installResearchReportPreviewRenderer,
  installResearchReviewCardRenderer,
  installResearchWaveProgressRenderer,
  type ResearchErrorPayload,
  type ResearchHelpPayload,
} from "./research/research-renderer.ts";
import {
  installAuditCardRenderer,
  installTriageStatusRenderer,
  type AuditCardPayload,
  type AuditSubtopicSpec,
  type TriageStatusPayload,
} from "./features/telemetry-renderer.ts";
const ROOT = join(import.meta.dirname, "..");
const FRONTMATTER_RE = /^---[\s\S]*?\n---\s*/;
const ARGUMENTS_RE = /\$ARGUMENTS/g;

/** Single source of truth for /research subcommands (completions + help card). */
const RESEARCH_SUBCOMMANDS: Array<{ value: string; label: string; description: string }> = [
  { value: "1", label: "1", description: "Plan research: scaffold outline topics, comparison dimensions & dependencies" },
  { value: "2", label: "2", description: "Execute research: run parallel background search waves (alias for /research-deep)" },
  { value: "3", label: "3", description: "Compile report: synthesize findings into comparative markdown (alias for /research-report)" },
  { value: "dashboard", label: "dashboard", description: "Display lifecycle dashboard card (--compact for 4-line summary, --full for tables)" },
  { value: "review", label: "review", description: "Inspect and edit research outline & field definitions" },
  { value: "add-items", label: "add-items", description: "Add research items/topics to an existing outline.yaml" },
  { value: "add-fields", label: "add-fields", description: "Add comparison field dimensions to an existing fields.yaml" },
  { value: "status", label: "status", description: "Quick status check via floating toast popup (use --bar for footer, --card for chat)" },
  { value: "run", label: "run", description: "Execute parallel web research waves (alias for /research 2)" },
  { value: "list", label: "list", description: "List all active research projects (use --archived for archive)" },
  { value: "archive", label: "archive", description: "Move project to .archive/ (hides from active lists while preserving data)" },
  { value: "unarchive", label: "unarchive", description: "Restore an archived research project back to active research" },
  { value: "remove", label: "remove", description: "Permanently delete a research project directory from disk" },
  { value: "help", label: "help", description: "Display command reference, shortcuts, and recommended next steps" },
  { value: "envcheck", label: "envcheck", description: "Run terminal environment diagnostics for research cards" },
  { value: "off", label: "off", description: "Close the Research Review window" },
];

// findRepoRoot is imported from ./core/locators.ts

export function getAuditCardPayload(root: string, slugArg: string): AuditCardPayload {
  const auditsDir = join(root, ".omp", "audits");
  let auditSlug = slugArg.trim();

  if (existsSync(auditsDir)) {
    try {
      const entries = readdirSync(auditsDir, { withFileTypes: true })
        .filter((ent) => !ent.name.startsWith("."));

      let matchedDir: string | null = null;
      if (auditSlug) {
        const match = entries.find((e) => e.name === auditSlug || e.name.replace(/\.md$/, "") === auditSlug);
        if (match) matchedDir = match.name;
      }
      if (!matchedDir && !auditSlug && entries.length > 0) {
        const sorted = entries.sort((a, b) => b.name.localeCompare(a.name));
        matchedDir = sorted[0].name;
      }

      if (matchedDir) {
        const targetPath = join(auditsDir, matchedDir);
        let reportFile = "";
        let isDir = false;
        if (statSync(targetPath).isDirectory()) {
          isDir = true;
          auditSlug = matchedDir;
          if (existsSync(join(targetPath, "overview.md"))) reportFile = join(targetPath, "overview.md");
          else if (existsSync(join(targetPath, "report.md"))) reportFile = join(targetPath, "report.md");
        } else if (matchedDir.endsWith(".md")) {
          auditSlug = matchedDir.replace(/\.md$/, "");
          reportFile = targetPath;
        }

        if (reportFile && existsSync(reportFile)) {
          const body = readFileSync(reportFile, "utf8");
          const titleMatch = body.match(/^title:\s*["']?([^"'\r\n]+)["']?/m);
          const title = titleMatch?.[1]?.trim() ?? `Audit: ${auditSlug}`;
          const versionMatch = body.match(/^version:\s*["']?([^"'\r\n]+)["']?/m);
          const version = versionMatch?.[1]?.trim() ?? "v0.1.0";
          const statusMatch = body.match(/^status:\s*["']?([^"'\r\n]+)["']?/m);
          const rawStatus = statusMatch?.[1] ? statusMatch[1].replace(/#.*$/, "").trim() : "active";
          const status = rawStatus || "active";

          let subtopicsCount = 0;
          const subtopicSpecs: AuditSubtopicSpec[] = [];
          if (isDir) {
            const subDir = join(targetPath, "subtopics");
            if (existsSync(subDir)) {
              try {
                const subs = readdirSync(subDir).filter((f) => f.endsWith(".md"));
                subtopicsCount = subs.length;
                for (const s of subs) {
                  subtopicSpecs.push({ name: s.replace(/\.md$/, ""), path: `./subtopics/${s}` });
                }
              } catch { }
            }
          }

          const rootReportRel = isDir
            ? (existsSync(join(targetPath, "overview.md")) ? `.omp/audits/${auditSlug}/overview.md` : `.omp/audits/${auditSlug}/report.md`)
            : `.omp/audits/${auditSlug}.md`;

          return {
            title,
            slug: auditSlug,
            version,
            status,
            root_report_path: rootReportRel,
            subtopics_count: subtopicsCount,
            subtopics: subtopicSpecs,
            latest_revision: version,
          };
        }
      }
    } catch { }
  }

  const notFound = auditSlug.length > 0;
  return {
    title: notFound ? `Audit not found: ${auditSlug}` : "Codebase Audit",
    slug: auditSlug || "overview",
    version: "v0.1.0",
    status: notFound ? "missing" : "active",
    root_report_path: auditSlug ? `.omp/audits/${auditSlug}/overview.md` : ".omp/audits/overview.md",
    subtopics_count: 0,
    latest_revision: "v0.1.0",
    not_found: notFound,
  } as AuditCardPayload & { not_found?: boolean };
}

export function getTriageStatusPayload(root: string): TriageStatusPayload {
  const scratchDirs = [join(root, ".omp", "scratch"), join(root, ".scratch")];
  let unlabeled = 0;
  let needsTriage = 0;
  let agentReady = 0;

  const mdFiles: string[] = [];
  const collect = (dir: string) => {
    try {
      const entries = readdirSync(dir, { withFileTypes: true });
      for (const ent of entries) {
        const full = join(dir, ent.name);
        if (ent.isDirectory() && !ent.name.startsWith(".")) {
          collect(full);
        } else if (ent.isFile() && ent.name.endsWith(".md")) {
          // Only count issue files: must be directly under an "issues" directory
          const parentDir = basename(dir);
          if (parentDir === "issues") {
            mdFiles.push(full);
          }
        }
      }
    } catch { }
  };

  for (const scratchDir of scratchDirs) {
    if (existsSync(scratchDir)) {
      collect(scratchDir);
    }
  }

  const uniqueFiles = Array.from(new Set(mdFiles));

  for (const file of uniqueFiles) {
    try {
      const content = readFileSync(file, "utf8");
      const lower = content.toLowerCase();
      if (lower.includes("needs-triage") || lower.includes("needs_triage")) {
        needsTriage++;
      } else if (
        lower.includes("agent-ready") ||
        lower.includes("agent_ready") ||
        lower.includes("ready-for-agent") ||
        lower.includes("ready_for_agent")
      ) {
        agentReady++;
      } else {
        unlabeled++;
      }
    } catch { }
  }

  const totalItems = unlabeled + needsTriage + agentReady;
  return {
    total_items: totalItems,
    totalItems,
    backlog: {
      unlabeled,
      needs_triage: needsTriage,
      needsTriage,
      agent_ready: agentReady,
      agentReady,
    },
    unlabeled,
    needs_triage: needsTriage,
    needsTriage,
    agent_ready: agentReady,
    agentReady,
  };
}


interface CommandSpec {
  name: string;
  description: string;
  /** path relative to ROOT of the workflow markdown body */
  bodyPath: string;
  /** paths relative to ROOT of companion reference files, disclosed as pointers */
  companions?: string[];
  /** customType for the transcript receipt emitted when the command runs */
  customType?: string;
  /**
   * When true, the command resolves entirely inside its handler and
   * `runDefaultHandler` MUST NOT call `pi.sendUserMessage` afterwards.
   * Required for all pure-data commands (`/timeline`, `/tilt`, `/reference`,
   * `/council list|init|edit|recent|history`, `/clarify debug`,
   * `/hindsight status`, `/record --recent`, `/pitfall --recent`,
   * `/omp-setup status`, `/omp-handoff status`, etc.) per ADR-0008.
   */
  skipAgentTurn?: boolean;
  /** custom handler replacing the default body-send handler (e.g. toggles) */
  handler?: (
    pi: ExtensionApi,
    resources: { body: string; companionPaths: string[] },
  ) => (args: string, ctx: CommandContext) => Promise<void> | void;
  /** live argument completions shown when the command's argument is typed */
  getArgumentCompletions?: (argumentPrefix: string) => Array<{ value: string; label: string; description?: string }> | null;
}

const RESEARCH_ASSETS: string[] = [
  "commands/research/WEB-SEARCH-AGENT.md",
  "commands/research/modules/github-debug.md",
  "commands/research/modules/general-web.md",
  "commands/research/modules/academic-papers.md",
  "commands/research/modules/chinese-tech.md",
  "commands/research/modules/stackoverflow.md",
  "commands/research/validate_json.py",
];

const COMMANDS: CommandSpec[] = [
  {
    name: "research",
    description: "Create a structured research plan (scaffold outline topics, comparison dimensions & dependencies). Follow with /research-deep and /research-report.",
    bodyPath: "commands/research/command.md",
    companions: RESEARCH_ASSETS,
    handler: (pi, { body, companionPaths }) => async (args, ctx) => {
      const argText = args.trim();
      // Single-digit ergonomic subcommands. Anything else falls through to
      // the default body-send + user-prompt flow so the workflow body can
      // handle subcommands like `review`, `add-items`, `status`, etc.
      const tokens = argText ? argText.split(/\s+/) : [];
      const head = tokens[0] ?? "";
      const rest = tokens.slice(1).join(" ");

      // Phase 1 = bare `/research` or `/research 1 [topic]`.
      if (argText === "" || head === "1") {
        const topic = head === "1" ? rest : argText;
        // Emit a draft Research Review window immediately so the user sees
        // the planned project before the workflow body reaches the model.
        // The agent later replaces this with the real outline payload.
        const date = new Date().toISOString().slice(0, 10);
        const topicSlug = topic
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-+|-+$/g, "");
        const slug = `${date}_${topicSlug}`;
        pi.sendMessage({
          customType: "research-review",
          display: true,
          attribution: "user",
          details: {
            slug,
            topic,
            status: "DRAFT REVIEW",
            modules: [
              "general-web",
              "github-debug",
              "stackoverflow",
              "chinese-tech",
              "academic-papers",
            ],
          },
        });
        await runDefaultHandler({
          pi,
          name: "research",
          customType: undefined,
          body,
          args,
          companionPaths,
          ctx,
        });
        return;
      }

      // Phase 2 / Phase 3 = ergonomic shortcuts that delegate to the
      // dedicated commands registered alongside `/research`.
      if (head === "2") {
        const spec = COMMANDS.find((entry) => entry.name === "research-deep");
        if (!spec) throw new Error("Missing research-deep command spec");
        await runDefaultHandler({
          pi,
          name: spec.name,
          customType: spec.customType,
          body: loadBody(spec.bodyPath),
          args: rest,
          companionPaths: (spec.companions ?? []).map((path) => join(ROOT, path)),
          ctx,
        });
        return;
      }
      if (head === "3") {
        const spec = COMMANDS.find((entry) => entry.name === "research-report");
        if (!spec) throw new Error("Missing research-report command spec");
        await runDefaultHandler({
          pi,
          name: spec.name,
          customType: spec.customType,
          body: loadBody(spec.bodyPath),
          args: rest,
          companionPaths: (spec.companions ?? []).map((path) => join(ROOT, path)),
          ctx,
        });
        return;
      }


      if (head === "status") {
        if (rest.trim() === "off" || rest.includes("--bar off")) {
          ctx.ui?.setStatus?.("research", undefined);
          ctx.ui?.notify?.("Research status bar cleared", "info");
          return;
        }

        const root = findRepoRoot();
        const cleanRest = rest.replace(/\s+--(bar|card|full|compact)\b/g, "").trim();
        const { slug, notFound, payload } = readProject(root, cleanRest);
        if (notFound || !payload.project_path) {
          ctx.ui?.notify?.(cleanRest ? `Research project slug not found: ${slug}` : "No active research projects found", "warning");
          return;
        }

        const statusWord = typeof payload.status === "string" ? payload.status : `Phase ${payload.current_phase ?? 1}`;
        const m = payload.global_metrics ?? {};

        if (/\s*--bar\b/.test(rest)) {
          ctx.ui?.setStatus?.("research", `Research: ${slug} [${statusWord}] ${m.completed_items ?? 0}/${m.total_items ?? 0}`);
          ctx.ui?.notify?.(`Research status bar enabled for ${slug}`, "info");
          return;
        }

        if (/\s*--card\b/.test(rest)) {
          pi.sendMessage({
            customType: "research-dashboard",
            display: true,
            attribution: "user",
            content: `Research dashboard — ${slug}: ${statusWord} · items ${m.completed_items ?? 0}/${m.total_items ?? 0} · fields ${m.completed_fields ?? 0}/${m.total_fields ?? 0}`,
            details: { ...payload, detail: "compact" },
          });
          return;
        }

        // Default /research status: Zero-scrollback floating toast popup notification
        const nextCmd = payload.next_step_command ?? payload.recommended_next_step ?? "ready";
        const toastMsg = `${slug}: [${statusWord}] · items ${m.completed_items ?? 0}/${m.total_items ?? 0} · fields ${m.completed_fields ?? 0}/${m.total_fields ?? 0} · next: ${nextCmd}`;
        ctx.ui?.notify?.(toastMsg, "info");
        return;
      }

      if (head === "dashboard") {
        const root = findRepoRoot();
        const cleanRest = rest.replace(/\s+--(full|compact|card|transcript)\b/g, "").trim();
        const wantsCard = /\s*--(card|transcript)\b/.test(rest);

        if (ctx.hasUI && ctx.ui?.custom && !wantsCard) {
          const overlay = createResearchOverlay(root, cleanRest, "overview");
          const result = await ctx.ui.custom<ResearchOverlayAction | undefined>(
            (ui, _theme, _keybindings, done) => ({
              render: width => overlay.render(width, ui.size().rows),
              handleInput: data => {
                const action = overlay.handleInput(data);
                if (action) done(action);
              },
            }),
            { overlay: true, fullscreen: true },
          );
          if (result && result.action === "run" && result.command) {
            await dispatchCommandLine(pi, result.command, ctx);
          }
          return;
        }

        const { slug, notFound, payload } = readProject(root, cleanRest);
        if (notFound || !payload.project_path) {
          const msg = cleanRest ? `Research project slug not found: ${slug}` : "No active research projects found";
          ctx.ui?.notify?.(msg, "warning");
          pi.sendMessage({
            customType: "my-omp-research-error",
            display: true,
            attribution: "user",
            content: `Research error — ${msg}`,
            details: {
              slug: slug === "unknown" ? "none" : slug,
              code: "PROJECT_NOT_FOUND",
              message: cleanRest
                ? `Project "${slug}" not found under .omp/knowledge/research/`
                : "No active research projects found under .omp/knowledge/research/",
              hint: "Run '/research status' to list projects, or '/research <topic>' to create one.",
            } satisfies ResearchErrorPayload,
          });
          return;
        }
        const full = /\s--full\b/.test(rest);
        const statusWord = typeof payload.status === "string" ? payload.status : `Phase ${payload.current_phase ?? 1}`;
        const m = payload.global_metrics ?? {};
        const reportReady =
          payload.artifacts && typeof payload.artifacts === "object" && !Array.isArray(payload.artifacts)
            ? payload.artifacts.report_md
              ? "generated"
              : "pending"
            : "pending";
        pi.sendMessage({
          customType: "research-dashboard",
          display: true,
          attribution: "user",
          content: `Research dashboard — ${slug}: ${statusWord} · items ${m.completed_items ?? 0}/${m.total_items ?? 0} · fields ${m.completed_fields ?? 0}/${m.total_fields ?? 0} · report ${reportReady}`,
          details: full ? { ...payload, detail: "full" } : { ...payload, detail: "compact" },
        });
        ctx.ui?.notify?.("Research Dashboard loaded", "info");
        return;
      }

      if (head === "archive") {
        if (!rest.trim()) {
          ctx.ui?.notify?.("Must specify a research project slug to archive", "warning");
          return;
        }
        const root = findRepoRoot();
        const result = archiveResearchProject(root, rest);
        if (!result.ok) {
          ctx.ui?.notify?.(result.error ?? "Failed to archive project", "warning");
          return;
        }
        ctx.ui?.setStatus?.("research", undefined);
        ctx.ui?.notify?.(`Archived research project ${result.slug}`, "info");
        return;
      }

      if (head === "unarchive") {
        if (!rest.trim()) {
          ctx.ui?.notify?.("Must specify a research project slug to unarchive", "warning");
          return;
        }
        const root = findRepoRoot();
        const result = unarchiveResearchProject(root, rest);
        if (!result.ok) {
          ctx.ui?.notify?.(result.error ?? "Failed to unarchive project", "warning");
          return;
        }
        ctx.ui?.notify?.(`Restored research project ${result.slug}`, "info");
        return;
      }

      if (head === "remove" || head === "delete") {
        if (!rest.trim()) {
          ctx.ui?.notify?.("Must specify a research project slug to remove", "warning");
          return;
        }
        const root = findRepoRoot();
        const result = removeResearchProject(root, rest);
        if (!result.ok) {
          ctx.ui?.notify?.(result.error ?? "Failed to remove project", "warning");
          return;
        }
        ctx.ui?.setStatus?.("research", undefined);
        ctx.ui?.notify?.(`Removed research project ${result.slug}`, "info");
        return;
      }

      if (head === "list") {
        const root = findRepoRoot();
        const isArchived = rest.includes("--archived") || rest.includes("-a");
        const summaries = listResearchSummaries(root, isArchived);
        if (summaries.length === 0) {
          const msg = isArchived ? "No archived research projects found in .archive/" : "No active research projects found";
          ctx.ui?.notify?.(msg, "info");
          return;
        }
        const lines = summaries.map(
          (s) => `• ${s.slug} [${s.status}] (${s.completedItems}/${s.totalItems} items) — ${s.topic}`,
        );
        pi.sendMessage({
          customType: "research-dashboard",
          display: true,
          attribution: "user",
          content: `${isArchived ? "Archived" : "Active"} research projects:\n${lines.join("\n")}`,
          details: {
            slug: isArchived ? "Archived Projects" : "Active Projects",
            status: isArchived ? "ARCHIVE" : "PROJECTS",
            topic: `${summaries.length} ${isArchived ? "archived" : "active"} project(s)`,
            next_step_command: isArchived ? "/research unarchive <slug>" : "/research <slug>",
            global_metrics: {
              total_items: summaries.reduce((acc, s) => acc + s.totalItems, 0),
              completed_items: summaries.reduce((acc, s) => acc + s.completedItems, 0),
            },
            detail: "compact",
          },
        });
        ctx.ui?.notify?.(`Found ${summaries.length} ${isArchived ? "archived" : "active"} research project(s)`, "info");
        return;
      }

      if (head === "review") {
        const root = findRepoRoot();
        const cleanRest = rest.replace(/\s+--(full|compact|card|transcript)\b/g, "").trim();
        const wantsCard = /\s*--(card|transcript)\b/.test(rest);

        if (ctx.hasUI && ctx.ui?.custom && !wantsCard) {
          const overlay = createResearchOverlay(root, cleanRest, "items");
          const result = await ctx.ui.custom<ResearchOverlayAction | undefined>(
            (ui, _theme, _keybindings, done) => ({
              render: width => overlay.render(width, ui.size().rows),
              handleInput: data => {
                const action = overlay.handleInput(data);
                if (action) done(action);
              },
            }),
            { overlay: true, fullscreen: true },
          );
          if (result && result.action === "run" && result.command) {
            await dispatchCommandLine(pi, result.command, ctx);
          }
          return;
        }

        const { slug, projectDir, notFound } = resolveResearchProjectDir(root, cleanRest);
        if (notFound || !projectDir || !existsSync(projectDir)) {
          const msg = cleanRest ? `Research project slug not found: ${slug}` : "No active research projects found";
          ctx.ui?.notify?.(msg, "warning");
          pi.sendMessage({
            customType: "my-omp-research-error",
            display: true,
            attribution: "user",
            content: `Research error — ${msg}`,
            details: {
              slug: slug === "unknown" ? "none" : slug,
              code: "PROJECT_NOT_FOUND",
              message: cleanRest
                ? `Project "${slug}" not found under .omp/knowledge/research/`
                : "No active research projects found under .omp/knowledge/research/",
              hint: "Run '/research status' to list projects, or '/research <topic>' to create one.",
            } satisfies ResearchErrorPayload,
          });
          return;
        }
        const full = /\s--full\b/.test(rest);
        const payload = getResearchReviewPayload(projectDir, slug);
        pi.sendMessage({
          customType: "research-review",
          display: true,
          attribution: "user",
          content: `Research review — ${slug}: ${payload.items?.length ?? 0} items · ${payload.fields?.length ?? 0} fields · ${payload.status ?? "DRAFT REVIEW"}`,
          details: full ? { ...payload, detail: "full" } : payload,
        });
        ctx.ui?.notify?.("Research Review Window loaded", "info");
        return;
      }

      if (head === "help" || head === "envcheck") {
        const root = findRepoRoot();
        const cleanRest = rest.replace(/\s+--\w+\b/g, "").trim();
        const { slug, projectDir } = resolveResearchProjectDir(root, cleanRest);
        const dash = projectDir ? getResearchDashboardMetrics(projectDir, slug) : undefined;
        const helpPayload: ResearchHelpPayload = {
          slug: slug === "unknown" ? "research" : slug,
          phase: dash?.current_phase,
          status: dash?.status,
          next_step: dash?.next_step_command,
          commands: RESEARCH_SUBCOMMANDS.map((sc) => ({
            command: `/research ${sc.value}`,
            description: sc.description,
          })),
          shortcuts: [{ key: "F1", description: "Open this research help card (when the extension registers it)" }],
        };
        if (head === "envcheck") {
          helpPayload.env = {
            TERM: process.env.TERM ?? "",
            COLORTERM: process.env.COLORTERM ?? "",
            NO_COLOR: process.env.NO_COLOR ?? "",
            CI: process.env.CI ?? "",
          };
        }
        pi.sendMessage({
          customType: "my-omp-research-help",
          display: true,
          attribution: "user",
          content: `${head === "envcheck" ? "Research environment diagnostics" : "Research help"} — ${slug}`,
          details: helpPayload,
        });
        ctx.ui?.notify?.(
          head === "envcheck" ? "Research environment diagnostics loaded" : "Research Help loaded",
          "info",
        );
        return;
      }

      if (head === "off") {
        ctx.ui?.notify?.("Research Review Window closed", "info");
        return;
      }

      await runDefaultHandler({
        pi,
        name: "research",
        customType: undefined,
        body,
        args,
        companionPaths,
        ctx,
      });
    },
    getArgumentCompletions: (argumentPrefix: string) => {
      const subcommands = RESEARCH_SUBCOMMANDS;

      const lower = argumentPrefix.toLowerCase();
      if (!argumentPrefix.includes(" ")) {
        const matches = subcommands.filter(
          (sc) => sc.label.toLowerCase().startsWith(lower) || sc.value.toLowerCase().startsWith(lower),
        );
        if (argumentPrefix === "") {
          const root = findRepoRoot();
          const { slug, notFound, payload } = readProject(root, "");
          const header = !notFound
            ? (() => {
              const status = payload.status ?? "DRAFT";
              const m = payload.global_metrics ?? {};
              return {
                value: "",
                label: "● Active research: " + slug + " (" + status + ")",
                description:
                  "Phase " +
                  (payload.current_phase ?? 1) +
                  " · items " +
                  (m.completed_items ?? 0) +
                  "/" +
                  (m.total_items ?? 0),
              };
            })()
            : {
              value: "",
              label: "○ No research projects in .omp/knowledge/research/",
              description: "Use /research <topic> to start phase 1",
            };
          return [header, ...matches];
        }
        return matches.length > 0 ? matches : null;
      }

      const spaceIdx = argumentPrefix.indexOf(" ");
      const firstWord = lower.slice(0, spaceIdx);
      const activeSlugSubcommands = ["2", "3", "dashboard", "review", "add-items", "add-fields", "status", "run", "help", "archive", "remove", "delete"];
      const rest = lower.slice(spaceIdx + 1).trimStart();

      if (activeSlugSubcommands.includes(firstWord)) {
        const slugs = listResearchProjects(findRepoRoot());
        const matches = slugs
          .filter((slug) => slug.toLowerCase().startsWith(rest))
          .map((slug) => ({
            value: `${firstWord} ${slug}`,
            label: slug,
            description: "Active research project",
          }));
        return matches.length > 0 ? matches : null;
      }

      if (firstWord === "unarchive") {
        const slugs = listArchivedResearchProjects(findRepoRoot());
        const matches = slugs
          .filter((slug) => slug.toLowerCase().startsWith(rest))
          .map((slug) => ({
            value: `unarchive ${slug}`,
            label: slug,
            description: "Archived research project",
          }));
        return matches.length > 0 ? matches : null;
      }

      if (firstWord === "list") {
        if ("--archived".startsWith(rest)) {
          return [{ value: "list --archived", label: "--archived", description: "List archived research projects in .archive/" }];
        }
      }
      return null;
    },
  },
  {
    name: "research-add-items",
    description: "Add research items/topics to an existing outline.yaml.",
    bodyPath: "commands/research-add-items/command.md",
    companions: ["commands/research/WEB-SEARCH-AGENT.md"],
  },
  {
    name: "research-add-fields",
    description: "Add comparison field dimensions to an existing fields.yaml.",
    bodyPath: "commands/research-add-fields/command.md",
    companions: ["commands/research/WEB-SEARCH-AGENT.md"],
  },
  {
    name: "research-deep",
    description:
      "Execute parallel web research waves: investigate outline items with background agents, outputting verified JSON per item.",
    bodyPath: "commands/research-deep/command.md",
    companions: RESEARCH_ASSETS,
    getArgumentCompletions: (argumentPrefix: string) => {
      const presets = [
        { value: "small", label: "small", description: "Execution preset: 1-2 parallel agents per wave" },
        { value: "medium", label: "medium", description: "Execution preset: 3-5 parallel agents per wave" },
        { value: "high", label: "high", description: "Execution preset: max parallel agents per wave" },
      ];

      const lower = argumentPrefix.toLowerCase();
      if (!argumentPrefix.includes(" ")) {
        const slugs = listResearchProjects(findRepoRoot());
        const slugOptions = slugs.map((slug) => ({
          value: slug,
          label: slug,
          description: "Research project directory",
        }));
        const matches = [...presets, ...slugOptions].filter(
          (o) => o.label.toLowerCase().startsWith(lower) || o.value.toLowerCase().startsWith(lower),
        );
        return matches.length > 0 ? matches : null;
      }

      const spaceIdx = argumentPrefix.indexOf(" ");
      const firstWord = lower.slice(0, spaceIdx);
      const rest = lower.slice(spaceIdx + 1).trimStart();

      if (["small", "medium", "high"].includes(firstWord)) {
        const slugs = listResearchProjects(findRepoRoot());
        const matches = slugs
          .filter((slug) => slug.toLowerCase().startsWith(rest))
          .map((slug) => ({
            value: `${firstWord} ${slug}`,
            label: slug,
            description: "Research project directory",
          }));
        return matches.length > 0 ? matches : null;
      }

      return null;
    },
  },
  {
    name: "research-report",
    description:
      "Compile deep research into a markdown report with comparative tradeoff tables, execution provenance & source links.",
    bodyPath: "commands/research-report/command.md",
    companions: ["commands/research-report/generate_report.py"],
    getArgumentCompletions: (argumentPrefix: string) => {
      if (argumentPrefix.includes(" ")) return null;
      const slugs = listResearchProjects(findRepoRoot());

      const lower = argumentPrefix.toLowerCase();
      const matches = slugs
        .filter((slug) => slug.toLowerCase().startsWith(lower))
        .map((slug) => ({
          value: slug,
          label: slug,
          description: "Research project directory",
        }));

      return matches.length > 0 ? matches : null;
    },
  },
  {
    name: "omp-setup",
    description: "Configure this repo for the deliver workflows — issue tracker (local .omp/scratch by default), triage label vocabulary (.omp/agents/), and domain doc layout. Run once per repo.",
    bodyPath: "commands/setup/command.md",
    companions: [
      "commands/setup/issue-tracker-local.md",
      "commands/setup/issue-tracker-github.md",
      "commands/setup/issue-tracker-gitlab.md",
      "commands/setup/triage-labels.md",
      "commands/setup/domain.md",
    ],
    getArgumentCompletions: (argumentPrefix: string) => {
      if (argumentPrefix.includes(" ")) return null;
      const lower = argumentPrefix.toLowerCase();
      const targets = [
        { value: "local", label: "local", description: "Configure local Markdown issue tracker (.omp/scratch/)" },
        { value: "github", label: "github", description: "Configure GitHub Issues integration" },
        { value: "gitlab", label: "gitlab", description: "Configure GitLab Issues integration" },
        { value: "labels", label: "labels", description: "Configure triage label vocabulary" },
        { value: "domain", label: "domain", description: "Configure domain documentation layout" },
      ];
      const matches = targets.filter((t) => t.label.toLowerCase().startsWith(lower));
      return matches.length > 0 ? matches : null;
    },
  },
  {
    name: "omp-handoff",
    description: "Compact the current conversation into a handoff document for another agent to pick up.",
    bodyPath: "commands/handoff.md",
  },
  knowledgeCommand({
    name: "learn",
    kind: "record",
    customType: "knowledge-record",
    description:
      "Save a durable finding (lesson, audit, or note) into the repo's knowledge base at .omp/knowledge/ [<finding> | recent].",
    bodyPath: "commands/learn/command.md",
  }),
  knowledgeCommand({
    name: "pitfall",
    kind: "pitfall",
    customType: "knowledge-pitfall",
    description:
      "Something just went wrong — instantly capture the pitfall into the repo's knowledge base (.omp/knowledge/) [<pitfall> | recent].",
    bodyPath: "commands/pitfall/command.md",
  }),
  {
    name: "fieldkit",
    description:
      "Local fieldkit utilities — /fieldkit timeline|tilt|hindsight|clarify|reference|audits|backlog run with no model turn; issue|math start one.",
    bodyPath: "commands/fieldkit.md",
    getArgumentCompletions: completeFieldkit,
    handler: (pi, { body }) => async (args, ctx) => {
      const trimmed = args.trim();
      const space = trimmed.search(/\s/);
      const head = (space < 0 ? trimmed : trimmed.slice(0, space)).toLowerCase();
      const rest = space < 0 ? "" : trimmed.slice(space + 1).trim();
      if (head === "" || head === "help") {
        pi.sendMessage({ customType: "fieldkit-help", content: body, display: true, attribution: "user" });
        return;
      }
      const sub = FIELDKIT_SUBCOMMANDS.find((s) => s.name === head);
      if (!sub) {
        ctx.ui?.notify?.(`Unknown /fieldkit subcommand: ${head} — try /fieldkit help`, "warning");
        return;
      }
      await sub.run(pi, rest, ctx);
    },
  },
];

/** `/learn` and `/pitfall`: `recent [N]` lists in TS; anything else starts the write workflow. */
function knowledgeCommand(opts: {
  name: string;
  kind: "record" | "pitfall";
  customType: string;
  description: string;
  bodyPath: string;
}): CommandSpec {
  return {
    name: opts.name,
    description: opts.description,
    bodyPath: opts.bodyPath,
    companions: ["commands/learn/RECORD-FORMAT.md"],
    customType: opts.customType,
    getArgumentCompletions: (argumentPrefix: string) => {
      if (argumentPrefix.includes(" ")) return null;
      const lower = argumentPrefix.toLowerCase().replace(/^--/, "");
      return "recent".startsWith(lower)
        ? [{ value: "recent", label: "recent", description: `List recent ${opts.kind} entries` }]
        : null;
    },
    handler: (pi, { body, companionPaths }) => async (args, ctx) => {
      const r = await runRecentCommand({ kind: opts.kind, rawArgs: args, root: process.cwd(), pi, ctx });
      if (r.handled) return;
      await runDefaultHandler({
        pi,
        name: opts.name,
        customType: opts.customType,
        body,
        args,
        companionPaths,
        ctx,
      });
    },
  };
}

/** Repo root for local commands; MY_OMP_SKILLS_TEST_ROOT lets the selftest point them at a fixture. */
function commandRoot(): string {
  const override = process.env.MY_OMP_SKILLS_TEST_ROOT;
  return override && override.trim() ? override.trim() : findRepoRoot();
}

interface FieldkitSubcommand {
  name: string;
  description: string;
  /** Options for the text after `<name> `; values are relative to that text. */
  complete?: (rest: string) => CompletionOption[];
  run: (pi: ExtensionApi, args: string, ctx: CommandContext) => Promise<void> | void;
}

/** Start a model turn from a workflow body, the same way a body-backed command does. */
function bodyTurn(name: string, bodyPath: string): FieldkitSubcommand["run"] {
  return (pi, args, ctx) =>
    runDefaultHandler({ pi, name, customType: undefined, body: loadBody(bodyPath), args, companionPaths: [], ctx });
}

function stateHeader(on: boolean, what: string, detail: string): CompletionOption {
  return { value: "", label: `${on ? "●" : "○"}  ${what} is currently ${on ? "on" : "off"}`, description: detail };
}

function runHindsight(pi: ExtensionApi, args: string, ctx: CommandContext): void {
  reloadHindsightConfig(); // edits to ~/.omp/hindsight.json apply on any invocation
  const arg = args.trim().toLowerCase();
  const on = isHindsightEnabled();
  const next = arg === "status" || arg === "state" ? on : arg === "on" ? true : arg === "off" ? false : !on;
  if (next !== on) setHindsightEnabled(next);
  pi.sendMessage({ customType: "hindsight", content: `hindsight ${next ? "on" : "off"}`, display: true, attribution: "user" });
  const { onMessage, offMessage } = hindsightToggleMessages();
  ctx.ui?.notify?.(next ? onMessage : offMessage, "info");
}

function runAudits(pi: ExtensionApi, slug: string, ctx: CommandContext): void {
  const root = commandRoot();
  if (slug) {
    const payload = getAuditCardPayload(root, slug);
    if (payload.status === "missing") {
      ctx.ui?.notify?.(`Audit report slug not found: ${slug}`, "warning");
      return;
    }
    pi.sendMessage({ customType: "audit-card", display: true, attribution: "user", details: payload });
    return;
  }
  const reportMtime = (rel: string | undefined): number => {
    try {
      return rel ? statSync(join(root, rel)).mtimeMs : 0;
    } catch {
      return 0;
    }
  };
  const payloads = listAuditSlugs(root)
    .map((s) => getAuditCardPayload(root, s))
    .map((payload) => ({ payload, mtime: reportMtime(payload.root_report_path) }))
    .sort((a, b) => b.mtime - a.mtime);
  if (payloads.length === 0) {
    ctx.ui?.notify?.("No audit reports in .omp/audits/", "info");
    return;
  }
  for (const { payload } of payloads) {
    pi.sendMessage({ customType: "audit-card", display: true, attribution: "user", details: payload });
  }
  ctx.ui?.notify?.(`Found ${payloads.length} audit report(s)`, "info");
}

function completeReference(rest: string): CompletionOption[] {
  const lower = rest.toLowerCase();
  const space = lower.indexOf(" ");
  if (space < 0) {
    return filterCompletions(
      [
        { value: "add ", label: "add", description: "Clone a reference repository from <url> [name]" },
        { value: "update ", label: "update", description: "git pull an installed reference by <name>" },
        { value: "remove ", label: "remove", description: "Delete an installed reference by <name>" },
        { value: "list", label: "list", description: "List installed reference repositories" },
      ],
      lower,
    );
  }
  const sub = lower.slice(0, space);
  const arg = lower.slice(space + 1).trimStart();
  const root = commandRoot();
  if (sub === "add") {
    const seen = new Set<string>();
    const options: CompletionOption[] = [];
    for (const slug of listResearchProjects(root).slice(0, 5)) {
      const project = readProject(root, slug);
      if (project.notFound) continue;
      for (const ref of project.payload.discovered_references ?? []) {
        if (seen.has(ref.url) || !(ref.url.toLowerCase().includes(arg) || ref.name.toLowerCase().includes(arg))) continue;
        seen.add(ref.url);
        options.push({ value: `add ${ref.url}`, label: `add ${ref.url}`, description: `Discovered in research: ${slug}` });
      }
    }
    return options;
  }
  if (sub === "update" || sub === "remove") {
    return listReferences(root)
      .filter((name) => name.toLowerCase().startsWith(arg))
      .map((name) => ({ value: `${sub} ${name}`, label: name, description: `${sub} reference repository` }));
  }
  return [];
}

const FIELDKIT_SUBCOMMANDS: FieldkitSubcommand[] = [
  {
    name: "timeline",
    description: "Project digest card: commits, knowledge, research, tickets [N]",
    complete: (rest) =>
      filterCompletions(
        ["5", "10", "15", "25", "50"].map((n) => ({ value: n, label: n, description: `Show latest ${n} events` })),
        rest,
      ),
    run: (pi, args, ctx) => runTimelineCommand(pi, commandRoot(), args, ctx),
  },
  {
    name: "tilt",
    description: "Tilt-O-Meter, swear jar and rage leaderboard [reset|clear-all]",
    complete: (rest) =>
      filterCompletions(
        [
          { value: "reset", label: "reset", description: "Reset session strikes to 0 (DEFCON 5)" },
          { value: "clear-all", label: "clear-all", description: "Clear all local project tilt data" },
        ],
        rest,
      ),
    run: (pi, args, ctx) => runTiltCommand(pi, commandRoot(), args, ctx),
  },
  {
    name: "hindsight",
    description: "Toggle the settle-time reflection pass [on|off|status]",
    complete: (rest) => {
      const on = isHindsightEnabled();
      const state = on ? "on" : "off";
      const options = filterCompletions(
        [
          { value: "on", label: "on", description: `Enable the reflection pass (currently ${state})` },
          { value: "off", label: "off", description: `Disable the reflection pass (currently ${state})` },
          { value: "status", label: "status", description: `Show the current state (${state})` },
        ],
        rest,
      );
      return rest.trim() === ""
        ? [stateHeader(on, "Hindsight", on ? "reflection pass runs after each real-work turn" : "turns settle after the first pass"), ...options]
        : options;
    },
    run: runHindsight,
  },
  {
    name: "clarify",
    description: "Toggle prompt clarification [on|off|debug|status]",
    complete: (rest) => {
      const on = isClarifyEnabled();
      const state = on ? "on" : "off";
      const debugState = isClarifyDebugEnabled() ? "on" : "off";
      const options = filterCompletions(
        [
          { value: "on", label: "on", description: `Enable prompt clarification (currently ${state})` },
          { value: "off", label: "off", description: `Disable prompt clarification (currently ${state})` },
          { value: "debug", label: "debug", description: `Toggle debug mode (currently ${debugState})` },
          { value: "status", label: "status", description: `Show clarification (${state}) and debug (${debugState}) state` },
        ],
        rest,
      );
      return rest.trim() === ""
        ? [stateHeader(on, "Clarify", on ? "vague prompts are clarified before they reach the agent" : "prompts go to the agent as typed"), ...options]
        : options;
    },
    run: (_pi, args, ctx) => toggleClarifyState(args, ctx),
  },
  {
    name: "reference",
    description: "Manage .omp/references/ [add <url> [name]|update <name>|remove <name>|list]",
    complete: completeReference,
    run: (pi, args, ctx) => runReferenceCommand(pi, commandRoot(), args, ctx),
  },
  {
    name: "audits",
    description: "Audit report cards from .omp/audits/ [<slug>]",
    complete: (rest) =>
      listAuditSlugs(commandRoot())
        .filter((slug) => slug.toLowerCase().includes(rest.trim().toLowerCase()))
        .map((slug) => ({ value: slug, label: slug, description: "Audit report" })),
    run: (pi, args, ctx) => runAudits(pi, args.trim(), ctx),
  },
  {
    name: "backlog",
    description: "Triage status card for .omp/scratch issues",
    run: (pi) => {
      pi.sendMessage({
        customType: "triage-status",
        display: true,
        attribution: "user",
        details: getTriageStatusPayload(commandRoot()),
      });
    },
  },
  {
    name: "issue",
    description: "Report a fieldkit bug or feature request on GitHub <text>",
    run: bodyTurn("fieldkit issue", "commands/plugin-issue/command.md"),
  },
  {
    name: "math",
    description: "Explain and demo native LaTeX math rendering",
    run: bodyTurn("fieldkit math", "commands/math/command.md"),
  },
];

function completeFieldkit(argumentPrefix: string): CompletionOption[] | null {
  const space = argumentPrefix.indexOf(" ");
  if (space < 0) {
    const options = filterCompletions(
      [
        ...FIELDKIT_SUBCOMMANDS.map((s) => ({ value: s.complete ? `${s.name} ` : s.name, label: s.name, description: s.description })),
        { value: "help", label: "help", description: "Show every subcommand" },
      ],
      argumentPrefix,
    );
    return options.length > 0 ? options : null;
  }
  const head = argumentPrefix.slice(0, space).toLowerCase();
  const sub = FIELDKIT_SUBCOMMANDS.find((s) => s.name === head);
  const options = sub?.complete?.(argumentPrefix.slice(space + 1)) ?? [];
  return options.length > 0
    ? options.map((o) => ({ ...o, value: o.value === "" ? "" : `${head} ${o.value}` }))
    : null;
}

function loadBody(rel: string): string {
  const raw = readFileSync(join(ROOT, rel), "utf8");
  return raw.replace(FRONTMATTER_RE, "").trim();
}
/**
 * Default body-send + user-prompt flow shared by every command that doesn't
 * override `spec.handler`. Substitutes $ARGUMENTS, appends the user's args
 * and a companion-pointer list, emits a visible receipt and hidden workflow
 * body, then queues the user prompt.
 */
async function runDefaultHandler(args: {
  pi: ExtensionApi;
  name: string;
  customType: string | undefined;
  body: string;
  args: string;
  companionPaths: string[];
  ctx: CommandContext;
  /**
   * When true, do NOT call `pi.sendUserMessage` after emitting the body.
   * Pure-data display commands resolve entirely inside their own handler
   * and must not echo the user's typed text back into the prompt buffer.
   */
  skipAgentTurn?: boolean;
}): Promise<void> {
  const { pi, name, customType, body, args: rawArgs, companionPaths, ctx, skipAgentTurn } = args;
  const argText = rawArgs.trim();
  let text = body;
  if (argText) {
    text = text.replace(ARGUMENTS_RE, argText);
    text += `\n\n## User's arguments\n${argText}`;
  } else {
    text = text.replace(ARGUMENTS_RE, "");
  }
  if (companionPaths.length > 0) {
    text += `\n\n## Companion reference files\nRead these files when the workflow refers to them:\n${companionPaths.join(
      "\n",
    )}`;
  }
  if (!skipAgentTurn) {
    // 1. Emit visible receipt card first (appended while idle, no follow-up queue)
    if (customType) {
      pi.sendMessage({
        customType,
        content: `${name} requested${argText ? ` — ${argText}` : ""}`,
        display: true,
        attribution: "user",
      });
    }
    // 2. Emit the hidden workflow body and start the turn from it.
    //    This MUST be `triggerTurn: true` on the body, never a
    //    `sendUserMessage("/name args")` round-trip: that injects the literal
    //    command line as user text, the TUI mirrors it back into the editable
    //    prompt buffer, and submitting it runs the command a second time
    //    (ADR-0008 §3).
    pi.sendMessage(
      {
        customType: customType ?? `command:${name}`,
        content: text,
        display: false,
        attribution: "user",
      },
      { triggerTurn: true },
    );
  }
  ctx.ui?.notify?.(`Running ${name}`, "info");
}

/**
 * Invoke a command spec exactly as the runtime would, so programmatic dispatch
 * (overlay actions, `/research 2|3` shortcuts) takes the same path as a user
 * typing the command. NEVER route these through `pi.sendUserMessage`: slash
 * commands are not expanded for synthetic messages, and the echoed command line
 * lands back in the editable prompt buffer (ADR-0008 §3).
 */
async function invokeCommandSpec(
  pi: ExtensionApi,
  spec: CommandSpec,
  args: string,
  ctx: CommandContext,
): Promise<void> {
  const body = loadBody(spec.bodyPath);
  const companionPaths = (spec.companions ?? []).map((path) => join(ROOT, path));
  if (spec.handler) {
    await spec.handler(pi, { body, companionPaths })(args, ctx);
    return;
  }
  await runDefaultHandler({
    pi,
    name: spec.name,
    customType: spec.customType,
    body,
    args,
    companionPaths,
    ctx,
    skipAgentTurn: spec.skipAgentTurn,
  });
}

/** Dispatch an overlay's `/<name> [args]` command line through the registry. */
async function dispatchCommandLine(pi: ExtensionApi, line: string, ctx: CommandContext): Promise<void> {
  const match = /^\/([A-Za-z0-9_-]+)(?:\s+([\s\S]*))?$/.exec(line.trim());
  if (!match) {
    ctx.ui?.notify?.(`Unrecognized overlay command: ${line}`, "warning");
    return;
  }
  const spec = COMMANDS.find((entry) => entry.name === match[1]);
  if (!spec) {
    ctx.ui?.notify?.(`Unknown command: /${match[1]}`, "warning");
    return;
  }
  await invokeCommandSpec(pi, spec, (match[2] ?? "").trim(), ctx);
}

export default function(pi: ExtensionApi): void {
  // Ensure default editor fallback for Ctrl+G when unconfigured in launch environment
  if (!process.env.EDITOR && !process.env.VISUAL) {
    process.env.EDITOR = "nvim";
    process.env.VISUAL = "nvim";
  }

  installKbIngestStatus(pi);
  installKbGuardStatus(pi);
  installKbIndexInjector(pi);
  installPolicy(pi);
  installKnowledgeTool(pi);
  installClarify(pi, join(ROOT, "src", "knowledge", "kb-search-worker.ts"));
  installHindsight(pi);
  installRoutinesTool(pi);
  installResearchReviewCardRenderer(pi);
  installResearchWaveProgressRenderer(pi);
  installResearchReportPreviewRenderer(pi);
  installResearchDashboardRenderer(pi);
  installResearchHelpRenderer(pi);
  installResearchErrorRenderer(pi);
  installAuditCardRenderer(pi);
  installTriageStatusRenderer(pi);
  installReferenceResultRenderer(pi);
  installTimelineRenderer(pi);
  installTilt(pi);
  installBootstrap(
    pi,
    COMMANDS.map((spec) => ({ name: spec.name, description: spec.description })),
  );
  for (const spec of COMMANDS) {
    // Read every body once at install time so a bad `bodyPath` fails at startup
    // rather than on first use.
    loadBody(spec.bodyPath);
    pi.registerCommand(spec.name, {
      description: spec.description,
      getArgumentCompletions: spec.getArgumentCompletions,
      handler: (args: string, ctx: CommandContext) => invokeCommandSpec(pi, spec, args, ctx),
    });
  }
}
