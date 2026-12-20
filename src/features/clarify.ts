// Prompt clarification extension adapted from dkmnx/pi-clarify.
//
// Adds /fieldkit clarify state controls, clarify_prompt tool with
// interactive TUI selection + custom text input, ~ single-turn bypass prefix,
// and system prompt guideline injection when active.

import { access } from "node:fs/promises";
import { Worker } from "node:worker_threads";
import { wrap } from "@oh-my-pi/pi-tui/text/width";
import {
  asBeforeAgentStartEvent,
  asEventContext,
  type BeforeAgentStartEventResult,
  type CommandContext,
  type ExtensionApi,
  type ToolResult,
} from "../core/api.ts";
import type { KbHit } from "../knowledge/kb-index.ts";
import { toolResultCard } from "../research/research-format.ts";

export interface ThemeHelper {
  fg?(color: string, text: string): string;
  bold?(text: string): string;
}

export const CLARIFY_GUIDELINES = `
Prompt Clarification Guidelines:
- If the user's request is ambiguous, vague, or missing critical details required to act correctly, call the \`clarify_prompt\` tool to ask for clarification before proceeding.
- Provide a clear, concise question and a list of at least 3 plausible options/choices for the user to choose from.
- Do NOT use \`clarify_prompt\` if the user's intent is unambiguous, or if the user prefixed their turn with \`~\` to bypass clarification.
- Continue to format your non-clarification text responses with standard Markdown (headers, code blocks, bold/italics, dividers, bullet lists).
`.trim();

export const CLARIFY_PROMPT = `

## Prompt Clarification Active
${CLARIFY_GUIDELINES}
`;

export function shouldBypassClarify(text: string): boolean {
  return /^~+/.test(text.trimStart());
}

export function stripClarifyBypassPrefix(text: string): string {
  if (!shouldBypassClarify(text)) return text;
  return text.trimStart().replace(/^~+\s*/, "");
}

let enabled = false;
let debugEnabled = false;
// Stripped texts of `~`-prefixed prompts awaiting their before_agent_start.
// Bounded: an aborted `~prompt` can only ever exempt a later identical prompt.
const pendingBypasses = new Set<string>();
const MAX_PENDING_BYPASSES = 16;
const CLARIFY_DEBUG_CUSTOM_TYPE = "clarify-debug";

export function isClarifyEnabled(): boolean {
  return enabled;
}

export function setClarifyEnabled(val: boolean): void {
  enabled = val;
}

export function isClarifyDebugEnabled(): boolean {
  return debugEnabled;
}

export function toggleClarifyState(args?: string, ctx?: CommandContext): boolean {
  const arg = (args ?? "").trim().toLowerCase();
  const parts = arg.split(/\s+/);

  if (parts[0] === "debug") {
    const val = parts[1];
    if (val === "on") {
      debugEnabled = true;
    } else if (val === "off") {
      debugEnabled = false;
    } else {
      debugEnabled = !debugEnabled;
    }
    const debugStr = debugEnabled ? "enabled" : "disabled";
    ctx?.ui?.notify?.(`Prompt clarification debug mode ${debugStr}`, "info");
    return debugEnabled;
  }

  if (arg === "status") {
    const statusMsg = `Prompt clarification is ${enabled ? "enabled" : "disabled"} (debug: ${debugEnabled ? "enabled" : "disabled"})`;
    ctx?.ui?.notify?.(statusMsg, "info");
    return enabled;
  }

  if (arg === "on") {
    enabled = true;
  } else if (arg === "off") {
    enabled = false;
  } else {
    enabled = !enabled;
  }
  const statusStr = enabled ? "enabled" : "disabled";
  ctx?.ui?.notify?.(`Prompt clarification ${statusStr}`, "info");
  return enabled;
}

// Searching is optional prompt enrichment. Keep all corpus I/O and SQLite
// locking off the UI thread, and don't delay a turn indefinitely on a slow disk.
const KNOWLEDGE_SEARCH_TIMEOUT_MS = 500;

async function searchPromptKnowledge(workerPath: string, cwd: string, prompt: string): Promise<KbHit[]> {
  const available = await access(workerPath).then(() => true, (error: NodeJS.ErrnoException) => {
    if (error.code === "ENOENT") return false;
    throw error;
  });
  if (!available) return [];

  const worker = new Worker(workerPath, { workerData: { cwd, prompt } });
  const { promise, resolve, reject } = Promise.withResolvers<KbHit[]>();
  const timer = setTimeout(() => resolve([]), KNOWLEDGE_SEARCH_TIMEOUT_MS);
  worker.once("message", resolve);
  worker.once("error", reject);
  worker.once("exit", (code) => reject(new Error(`Knowledge search worker exited before replying (${code})`)));
  try {
    return await promise;
  } finally {
    clearTimeout(timer);
    // Don't wait for a worker that's inside a slow filesystem or SQLite call.
    void worker.terminate();
  }
}

export function installClarify(pi: ExtensionApi, searchWorkerPath: string): void {
  const { zod } = pi;

  pi.registerMessageRenderer(CLARIFY_DEBUG_CUSTOM_TYPE, (message: unknown) => {
    let contentStr = "";
    if (message && typeof message === "object") {
      if ("content" in message && typeof (message as { content: unknown }).content === "string") {
        contentStr = (message as { content: string }).content;
      }
    }
    const lines = contentStr ? contentStr.split("\n") : [];
    return toolResultCard(lines, "CLARIFY DEBUG — Transformed Prompt Sent to Agent");
  });

  pi.on("input", (event: unknown) => {
    let text = "";
    if (typeof event === "string") {
      text = event;
    } else if (
      event &&
      typeof event === "object" &&
      "text" in event &&
      typeof (event as { text: unknown }).text === "string"
    ) {
      text = (event as { text: string }).text;
    }

    if (
      event &&
      typeof event === "object" &&
      "source" in event &&
      ((event as { source: unknown }).source === "extension" ||
        (event as { source: unknown }).source === "system")
    ) {
      return;
    }

    if (shouldBypassClarify(text)) {
      const trimmed = stripClarifyBypassPrefix(text);
      // Slash commands never reach before_agent_start with their own text.
      if (!trimmed.startsWith("/")) {
        pendingBypasses.add(trimmed);
        if (pendingBypasses.size > MAX_PENDING_BYPASSES) {
          const oldest = pendingBypasses.values().next().value;
          if (oldest !== undefined) pendingBypasses.delete(oldest);
        }
      }
      return { text: trimmed };
    }
  });

  pi.on("before_agent_start", async (event: unknown, ctx?: unknown): Promise<BeforeAgentStartEventResult | undefined> => {
    const evt = asBeforeAgentStartEvent(event);
    if (!evt) return;
    const promptText = evt.prompt;
    const isBypassed = pendingBypasses.delete(promptText);
    // New blocks go to the tail; the runtime's blocks are never rewritten (AGENTS.md §8).
    const appended: string[] = [];
    const clarifyActive = enabled && !isBypassed;
    if (clarifyActive && !evt.systemPrompt.some((block) => block.includes(CLARIFY_GUIDELINES))) {
      appended.push(CLARIFY_PROMPT.trim());
    }

    // Zero-turn pitfall / record auto-surfacing
    if (promptText && !evt.systemPrompt.some((block) => block.includes("<relevant-knowledge>"))) {
      const cwd = asEventContext(ctx).cwd ?? process.cwd();
      const matches = await searchPromptKnowledge(searchWorkerPath, cwd, promptText);
      if (matches.length > 0) {
        const lines = matches.map(
          (m) => `- [${m.kind.toUpperCase()}] ${m.title} (${m.path}) — ${m.snippet}`,
        );
        appended.push(
          `<relevant-knowledge>\nThe following repository knowledge matches terms in your prompt:\n${lines.join("\n")}\n</relevant-knowledge>`,
        );
      }
    }

    const debugMessage =
      debugEnabled && clarifyActive
        ? {
          customType: CLARIFY_DEBUG_CUSTOM_TYPE,
          content: [
            "- System Prompt Injection: ACTIVE",
            `- Prompt Text: ${promptText}`,
            "- Injected Guidelines: Present",
          ].join("\n"),
          display: true,
          attribution: "user" as const,
        }
        : undefined;
    if (appended.length === 0 && !debugMessage) return;
    return {
      ...(appended.length > 0 ? { systemPrompt: [...evt.systemPrompt, ...appended] } : {}),
      ...(debugMessage ? { message: debugMessage } : {}),
    };
  });


  pi.registerTool({
    name: "clarify_prompt",
    label: "Clarify Prompt",
    description:
      "Ask the user a clarifying question with multiple choice options when the request is ambiguous or vague.",
    parameters: zod.object({
      question: zod.string(),
      options: zod.array(zod.string()).min(1),
    }),
    execute: async (_toolCallId, rawParams, signal, _onUpdate, ctx) => {
      if (signal?.aborted) {
        return {
          content: [{ type: "text", text: "Clarification skipped by user." }],
          details: { cancelled: true },
        };
      }

      const params = (rawParams && typeof rawParams === "object" ? rawParams : {}) as {
        question?: string;
        options?: string[];
      };
      const question =
        typeof params.question === "string" && params.question.trim()
          ? params.question.trim()
          : "Please clarify:";

      const toolCtx = (ctx && typeof ctx === "object" ? ctx : {}) as {
        hasUI?: boolean;
        ui?: {
          select?: (title: string, options: string[]) => Promise<string | undefined>;
          input?: (title: string, placeholder?: string) => Promise<string | undefined>;
        };
        abort?: () => void;
      };

      if (toolCtx.hasUI === false || !toolCtx.ui?.select) {
        return {
          content: [
            {
              type: "text",
              text: "Non-interactive session: proceeding with best interpretation for: " + question,
            },
          ],
          details: { nonInteractive: true },
        };
      }

      const customChoice = "Your answer...";
      const rawOpts = Array.isArray(params.options)
        ? params.options.filter((o): o is string => typeof o === "string")
        : [];
      const uniqueOpts = Array.from(new Set(rawOpts.filter((o) => o !== customChoice)));

      let padIdx = 1;
      while (uniqueOpts.length < 3) {
        const label = `Option ${padIdx}`;
        if (!uniqueOpts.includes(label)) {
          uniqueOpts.push(label);
        }
        padIdx++;
      }

      const choices = [...uniqueOpts, customChoice];

      let selected: string | undefined;
      try {
        selected = await toolCtx.ui.select(question, choices);
      } catch {
        // Handle UI interaction failure gracefully
      }

      if (!selected) {
        toolCtx.abort?.();
        return {
          content: [{ type: "text", text: "Clarification skipped by user." }],
          details: { cancelled: true },
        };
      }

      let answer = selected;
      if (selected === customChoice) {
        let customAnswer: string | undefined;
        if (toolCtx.ui?.input) {
          try {
            customAnswer = await toolCtx.ui.input("Enter your answer:");
          } catch {
            // Handle UI interaction failure gracefully
          }
        }
        if (!customAnswer || !customAnswer.trim()) {
          toolCtx.abort?.();
          return {
            content: [{ type: "text", text: "Clarification skipped by user." }],
            details: { cancelled: true },
          };
        }
        answer = customAnswer.trim();
      }

      return {
        content: [{ type: "text", text: `User selected: ${answer}` }],
        details: { question, answer },
      };
    },
    renderCall: (args: Record<string, unknown>, _options?: unknown, theme?: unknown) => {
      const safeArgs = args && typeof args === "object" ? args : {};
      const q =
        typeof safeArgs.question === "string" && safeArgs.question.trim()
          ? safeArgs.question.trim()
          : "Clarification question";
      const rawOpts = Array.isArray(safeArgs.options) ? safeArgs.options : [];

      const t = theme as ThemeHelper | undefined;
      const title = t?.bold ? t.bold("CLARIFY") : "CLARIFY";
      const rows = [t?.fg ? t.fg("toolTitle", title) + t.fg("muted", ` — ${q}`) : `CLARIFY — ${q}`];
      for (const item of rawOpts) {
        const optStr = typeof item === "string" ? item : (item != null ? String(item) : "");
        if (!optStr) continue;
        const truncated = optStr.length > 80 ? optStr.slice(0, 77) + "..." : optStr;
        const row = `  • ${truncated}`;
        rows.push(t?.fg ? t.fg("muted", row) : row);
      }
      return { render: (width: number) => rows.flatMap((row) => wrap(row, width)) };
    },
    renderResult: (result: ToolResult, _options?: unknown, theme?: unknown) => {
      const content =
        result && typeof result === "object" && Array.isArray((result as ToolResult).content)
          ? (result as ToolResult).content
          : [];
      const lines = content
        .map((block: { type?: string; text?: string }) => {
          if (
            block &&
            typeof block === "object" &&
            block.type === "text" &&
            typeof block.text === "string"
          ) {
            return block.text;
          }
          return "";
        })
        .filter(Boolean)
        .join(" ");
      const text = lines || "No result text";

      const details = result?.details as Record<string, unknown> | undefined;
      const isCancelled = details?.cancelled === true || text.includes("skipped");

      const t = theme as ThemeHelper | undefined;
      const title = t?.bold ? t.bold("CLARIFY ANSWER") : "CLARIFY ANSWER";
      const colorTag = isCancelled ? "warning" : "success";
      const row = t?.fg ? t.fg(colorTag, title) + t.fg("muted", ` — ${text}`) : `CLARIFY ANSWER — ${text}`;
      return { render: (width: number) => wrap(row, width) };
    },
  });
}
