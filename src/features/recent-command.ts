// /learn recent and /pitfall recent — LOCAL, deterministic listers.
//
// Lists records or pitfalls as transcript cards without queuing a model turn.

import type { CommandContext, ExtensionApi } from "../core/api.ts";
import { findKnowledgeRoot, readKnowledge } from "../knowledge/knowledge.ts";

/** Default number of entries shown when `recent` is passed without a count. */
export const DEFAULT_LIMIT = 10;

/** Hard cap so a stray `recent 99999` can't dump the whole KB into a card. */
export const MAX_LIMIT = 50;

const RECENT_RE = /^(?:--)?recent(?:\s+(\d+))?$/;

/** `knowledge-record` / `knowledge-pitfall` — the message renderers are global. */
const RECORD_CUSTOM_TYPE = "knowledge-record";
const PITFALL_CUSTOM_TYPE = "knowledge-pitfall";

/**
 * Recognize `recent [N]`, also accepting the old `--recent` spelling.
 * Free text falls through to the default LLM workflow body.
 */
export function isRecentArgs(args: string): boolean {
  return RECENT_RE.test(args.trim());
}

/**
 * Parse the count from `recent [N]`. Returns DEFAULT_LIMIT when no number
 * was given, and clamps to MAX_LIMIT for any larger input.
 */
export function parseRecentCount(args: string): number {
  const count = RECENT_RE.exec(args.trim())?.[1];
  if (!count) return DEFAULT_LIMIT;
  const n = parseInt(count, 10);
  if (!Number.isFinite(n) || n <= 0) return DEFAULT_LIMIT;
  return Math.min(n, MAX_LIMIT);
}

/** The two kinds of recent-listing this module handles. */
export type RecentCommandKind = "record" | "pitfall";

export interface RunRecentCommandArgs {
  kind: RecentCommandKind;
  rawArgs: string;
  root: string;
  pi: ExtensionApi;
  ctx: CommandContext;
}

/**
 * Entry point for the local handler. Returns `{ handled: false }` when the
 * invoked args are NOT a `recent` invocation, so the caller can fall through
 * to the default body-send flow. Never throws — every failure path becomes
 * an error toast + an error card.
 */
export async function runRecentCommand(args: RunRecentCommandArgs): Promise<{ handled: boolean }> {
  const { kind, rawArgs, root, pi, ctx } = args;
  if (!isRecentArgs(rawArgs)) return { handled: false };
  const customType = kind === "record" ? RECORD_CUSTOM_TYPE : PITFALL_CUSTOM_TYPE;
  const capture = kind === "record" ? "/learn <finding>" : "/pitfall <description>";
  const kbRoot = findKnowledgeRoot(root);
  if (!kbRoot) {
    ctx.ui?.notify?.(
      `No .omp/knowledge/ found from this working directory — run ${capture} (or /omp-setup) to create it.`,
      "warn",
    );
    pi.sendMessage({
      customType,
      content: `○ No .omp/knowledge/ directory here — run ${capture} to create it.`,
      display: true,
      attribution: "user",
    });
    return { handled: true };
  }
  const limit = parseRecentCount(rawArgs);
  const result = readKnowledge(kbRoot, { type: kind === "record" ? "records" : "pitfalls", limit });
  const rawLines = result.text.split("\n").filter((l) => l.trim().length > 0).slice(0, MAX_LIMIT);
  const body =
    rawLines.length > 0
      ? rawLines
      : [`○ No ${kind}s saved yet — use ${capture} to capture your first finding.`];
  pi.sendMessage({
    customType,
    content: body.join("\n"),
    display: true,
    attribution: "user",
  });
  const notifyMsg =
    result.details.count === 0
      ? `No ${kind}s saved yet — use ${capture} to capture your first finding`
      : `${result.details.count} recent ${kind}${result.details.count === 1 ? "" : "s"}`;
  ctx.ui?.notify?.(notifyMsg, "info");
  return { handled: true };
}
