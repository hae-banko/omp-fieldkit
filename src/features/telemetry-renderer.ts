import { wrap } from "@oh-my-pi/pi-tui/text/width";
import type { ExtensionApi, RowsView } from "../core/api.ts";
import { BORDER_COLORS, boxLine, extractPayload, makeBottomBorder, makeDivider, makeTopBorder } from "../research/research-format.ts";

export interface AuditSubtopicSpec {
  name: string;
  path?: string;
  status?: string;
}

export interface AuditRevisionSpec {
  version?: string;
  date?: string;
  summary?: string;
  author?: string;
}

export interface AuditCardPayload {
  title?: string;
  slug?: string;
  version?: string;
  status?: string;
  root_report_path?: string;
  rootReportPath?: string;
  subtopics_count?: number;
  subtopicsCount?: number;
  subtopics?: AuditSubtopicSpec[] | string[];
  latest_revision?: string | AuditRevisionSpec;
  latestRevision?: string | AuditRevisionSpec;
  revisions?: AuditRevisionSpec[];
  created?: string;
  updated?: string;
}

export interface BacklogBreakdownSpec {
  unlabeled?: number;
  needs_triage?: number;
  needsTriage?: number;
  agent_ready?: number;
  agentReady?: number;
  needs_info?: number;
  needsInfo?: number;
  ready_for_human?: number;
  readyForHuman?: number;
  wontfix?: number;
}

export interface TriageStatusPayload {
  total_items?: number;
  totalItems?: number;
  backlog?: BacklogBreakdownSpec;
  unlabeled?: number;
  needs_triage?: number;
  needsTriage?: number;
  agent_ready?: number;
  agentReady?: number;
  next_action?: string;
  nextAction?: string;
  recommended_action?: string;
  recommendedAction?: string;
}

export interface ThemeHelper {
  [key: string]: unknown;
}

function parseContentArg(messagePayload: unknown): string | undefined {
  if (messagePayload && typeof messagePayload === "object" && "content" in messagePayload) {
    const rawContent = messagePayload.content;
    const content = typeof rawContent === "string" ? rawContent : String(rawContent ?? "");
    if (content.includes(" — ")) {
      return content.split(" — ").slice(1).join(" — ").trim();
    }
  }
  return undefined;
}

// --- 1. Audit Card -----------------------------------------------------------

export function renderAuditCard(
  payload?: AuditCardPayload,
  _theme?: ThemeHelper,
): RowsView {
  const p = (payload && typeof payload === "object" ? payload : {}) as unknown as Record<string, unknown>;
  const contentArg = parseContentArg(payload);
  const rawSlug = p.slug;
  const slug = typeof rawSlug === "string" ? rawSlug : (contentArg ?? "overview");
  const rawTitle = p.title;
  const title = typeof rawTitle === "string" ? rawTitle : (slug ? `Audit: ${slug}` : "Codebase Audit");
  const rawVersion = p.version;
  const version = typeof rawVersion === "string" ? rawVersion : "v0.1.0";
  const rawStatus = p.status;
  const status = typeof rawStatus === "string" ? rawStatus : "active";
  const rawRootReportPath = p.root_report_path ?? p.rootReportPath;
  const rootReportPath =
    typeof rawRootReportPath === "string"
      ? rawRootReportPath
      : (slug === "overview" ? "overview.md" : `.omp/audits/${slug}/overview.md`);

  const rawSubCount = p.subtopics_count ?? p.subtopicsCount;
  const subtopicsCount =
    typeof rawSubCount === "number" && !isNaN(rawSubCount)
      ? rawSubCount
      : (Array.isArray(p.subtopics) ? p.subtopics.length : 0);

  let latestRevisionStr = "v0.1.0 (Initial draft)";
  const rawRev = p.latest_revision ?? p.latestRevision;
  const updatedStr = typeof p.updated === "string" ? p.updated : undefined;
  if (typeof rawRev === "string") {
    latestRevisionStr = rawRev;
  } else if (rawRev && typeof rawRev === "object") {
    const revObj = rawRev as Record<string, unknown>;
    const v = typeof revObj.version === "string" ? revObj.version : version;
    const d = typeof revObj.date === "string" ? revObj.date : (updatedStr ?? "today");
    const s = typeof revObj.summary === "string" && revObj.summary ? ` - ${revObj.summary}` : "";
    latestRevisionStr = `${v} (${d})${s}`;
  } else if (updatedStr) {
    latestRevisionStr = `${version} (${updatedStr})`;
  }

  const rawLines: string[] = [];

  rawLines.push(makeTopBorder(BORDER_COLORS.cyan));
  rawLines.push(boxLine(` AUDIT REPORT — ${title} [${version} | ${status}]`, BORDER_COLORS.cyan));
  rawLines.push(makeDivider(BORDER_COLORS.cyan));

  rawLines.push(boxLine(`   Slug: ${slug}`, BORDER_COLORS.cyan));
  rawLines.push(boxLine(`   Version: ${version}`, BORDER_COLORS.cyan));
  rawLines.push(boxLine(`   Status: ${status}`, BORDER_COLORS.cyan));
  rawLines.push(boxLine(`   Root Report Path: ${rootReportPath}`, BORDER_COLORS.cyan));
  rawLines.push(boxLine(`   Subtopics Count: ${subtopicsCount}`, BORDER_COLORS.cyan));
  rawLines.push(boxLine(`   Latest Revision: ${latestRevisionStr}`, BORDER_COLORS.cyan));

  rawLines.push(makeBottomBorder(BORDER_COLORS.cyan));

  return { render: (width) => rawLines.flatMap((line) => wrap(line, width)) };
}

export function installAuditCardRenderer(pi: ExtensionApi): void {
  pi.registerMessageRenderer("audit-card", (message, _options, theme) => {
    const payload = extractPayload<AuditCardPayload>(message);
    return renderAuditCard(payload, theme as ThemeHelper | undefined);
  });
}

// --- 2. Triage Status Card ----------------------------------------------------

export function renderTriageStatusCard(
  payload?: TriageStatusPayload,
  _theme?: ThemeHelper,
): RowsView {
  const p = (payload && typeof payload === "object" ? payload : {}) as unknown as Record<string, unknown>;
  const backlog = p.backlog && typeof p.backlog === "object" ? (p.backlog as Record<string, unknown>) : {};

  const getNum = (v: unknown): number | undefined => (typeof v === "number" && !isNaN(v) ? v : undefined);

  const unlabeled = getNum(backlog.unlabeled) ?? getNum(p.unlabeled) ?? 0;
  const needsTriage =
    getNum(backlog.needs_triage) ??
    getNum(backlog.needsTriage) ??
    getNum(p.needs_triage) ??
    getNum(p.needsTriage) ??
    0;
  const agentReady =
    getNum(backlog.agent_ready) ??
    getNum(backlog.agentReady) ??
    getNum(p.agent_ready) ??
    getNum(p.agentReady) ??
    0;

  const totalItems =
    getNum(p.total_items) ??
    getNum(p.totalItems) ??
    unlabeled + needsTriage + agentReady;

  const rawNext =
    p.next_action ??
    p.nextAction ??
    p.recommended_action ??
    p.recommendedAction;

  let nextAction = typeof rawNext === "string" ? rawNext : undefined;

  if (!nextAction) {
    if (unlabeled > 0) {
      nextAction = "Triage unlabeled backlog items into bug/enhancement";
    } else if (needsTriage > 0) {
      nextAction = "Review and grill items in needs-triage state";
    } else if (agentReady > 0) {
      nextAction = "Dispatch ready-for-agent tickets to worker agents";
    } else {
      nextAction = "Backlog fully triaged — no immediate action required";
    }
  }

  const rawLines: string[] = [];

  rawLines.push(makeTopBorder(BORDER_COLORS.green));
  rawLines.push(boxLine(" TRIAGE STATUS — Backlog Overview", BORDER_COLORS.green));
  rawLines.push(makeDivider(BORDER_COLORS.green));

  rawLines.push(boxLine(`   Total Items: ${totalItems}`, BORDER_COLORS.green));

  rawLines.push(makeDivider(BORDER_COLORS.green));
  rawLines.push(boxLine("   Backlog Breakdown:", BORDER_COLORS.green));
  rawLines.push(boxLine(`     - unlabeled: ${unlabeled}`, BORDER_COLORS.green));
  rawLines.push(boxLine(`     - needs-triage: ${needsTriage}`, BORDER_COLORS.green));
  rawLines.push(boxLine(`     - agent-ready: ${agentReady}`, BORDER_COLORS.green));

  rawLines.push(makeDivider(BORDER_COLORS.green));
  rawLines.push(boxLine(`   Next Recommended Action:`, BORDER_COLORS.green));
  rawLines.push(boxLine(`     ${nextAction}`, BORDER_COLORS.green));

  rawLines.push(makeBottomBorder(BORDER_COLORS.green));

  return { render: (width) => rawLines.flatMap((line) => wrap(line, width)) };
}

export function installTriageStatusRenderer(pi: ExtensionApi): void {
  pi.registerMessageRenderer("triage-status", (message, _options, theme) => {
    const payload = extractPayload<TriageStatusPayload>(message);
    return renderTriageStatusCard(payload, theme as ThemeHelper | undefined);
  });
}
