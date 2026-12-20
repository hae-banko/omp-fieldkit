// Locators — every filesystem scan that feeds argument completions (and the
// research project resolver) lives here, behind small named functions.

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { findRepoRoot, getWorkspaceContext, type WorkspaceContext } from "./workspace.ts";

export { findRepoRoot, getWorkspaceContext, type WorkspaceContext };

/** Dated research project dirs (`2026-08-07_<topic_slug>`). */
const DATED_SLUG_RE = /^\d{4}-\d{2}-\d{2}_/;

export interface ResearchProjectLocator {
  slug: string;
  projectDir: string;
  notFound: boolean;
}

/**
 * Research project directories under `<root>/.omp/knowledge/research/`:
 * dated dirs only, dot-dirs excluded, newest first.
 */
export function listResearchProjects(root?: string | null): string[] {
  const ws = getWorkspaceContext(root ?? process.cwd());
  const researchDir = ws.knowledge.research;
  try {
    return readdirSync(researchDir, { withFileTypes: true })
      .filter(
        (ent) => ent.isDirectory() && !ent.name.startsWith(".") && DATED_SLUG_RE.test(ent.name),
      )
      .map((ent) => ent.name)
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

/**
 * Archived research project directories under `<root>/.omp/knowledge/research/.archive/`.
 */
export function listArchivedResearchProjects(root?: string | null): string[] {
  const ws = getWorkspaceContext(root ?? process.cwd());
  const archiveDir = ws.knowledge.archive;
  try {
    return readdirSync(archiveDir, { withFileTypes: true })
      .filter(
        (ent) => ent.isDirectory() && !ent.name.startsWith(".") && DATED_SLUG_RE.test(ent.name),
      )
      .map((ent) => ent.name)
      .sort()
      .reverse();
  } catch {
    return [];
  }
}

/**
 * Resolve an archived research project slug argument against the .archive/ dir.
 */
export function resolveArchivedResearchProjectDir(root: string | null | undefined, slugArg: string): ResearchProjectLocator {
  const ws = getWorkspaceContext(root ?? process.cwd());
  const archiveDir = ws.knowledge.archive;
  let slug = slugArg.trim();
  let projectDir = "";
  const explicitSlug = slug.length > 0;
  if (slug && existsSync(join(archiveDir, slug))) {
    projectDir = join(archiveDir, slug);
  } else {
    const entries = listArchivedResearchProjects(ws.root);
    if (slug) {
      const match = entries.find((e) => e === slug || e.includes(slug) || e.endsWith(slug));
      if (match) {
        slug = match;
        projectDir = join(archiveDir, match);
      }
    }
    if (!projectDir && !explicitSlug && entries.length > 0) {
      slug = entries[0];
      projectDir = join(archiveDir, entries[0]);
    }
  }
  const notFound = explicitSlug && projectDir === "";
  return { slug: (slug || slugArg || "unknown").trim(), projectDir, notFound };
}

/**
 * Safe research target resolver preventing path traversal outside .omp/knowledge/research/.
 */
export function safeResearchTarget(root: string, slug: string): string | null {
  const clean = slug.trim();
  if (!clean || clean.includes("..") || clean.startsWith("/") || clean.startsWith("\\") || clean.includes("/") || clean.includes("\\")) {
    return null;
  }
  const ws = getWorkspaceContext(root);
  const target = join(ws.knowledge.research, clean);
  return existsSync(target) && statSync(target).isDirectory() ? target : null;
}

/**
 * Resolve a research project directory by slug.
 */
export function resolveResearchProjectDir(root: string | null | undefined, slugArg: string): ResearchProjectLocator {
  const ws = getWorkspaceContext(root ?? process.cwd());
  const researchDir = ws.knowledge.research;
  let slug = slugArg.trim();
  let projectDir = "";
  const explicitSlug = slug.length > 0;
  if (slug && existsSync(join(researchDir, slug))) {
    projectDir = join(researchDir, slug);
  } else {
    const entries = listResearchProjects(ws.root);
    if (slug) {
      const match = entries.find((e) => e === slug || e.includes(slug) || e.endsWith(slug));
      if (match) {
        slug = match;
        projectDir = join(researchDir, match);
      }
    }
    if (!projectDir && !explicitSlug && entries.length > 0) {
      slug = entries[0];
      projectDir = join(researchDir, entries[0]);
    }
  }
  const notFound = explicitSlug && projectDir === "";
  return { slug: (slug || slugArg || "unknown").trim(), projectDir, notFound };
}

/**
 * Audit report slugs under `<root>/.omp/audits/`.
 */
export function listAuditSlugs(root?: string | null): string[] {
  const ws = getWorkspaceContext(root ?? process.cwd());
  const auditsDir = ws.audits;
  const slugs: string[] = [];
  if (!existsSync(auditsDir)) return slugs;
  try {
    for (const ent of readdirSync(auditsDir, { withFileTypes: true })) {
      if (ent.name.startsWith(".")) continue;
      if (ent.isDirectory()) {
        if (
          existsSync(join(auditsDir, ent.name, "overview.md")) ||
          existsSync(join(auditsDir, ent.name, "report.md"))
        ) {
          slugs.push(ent.name);
        }
      } else if (ent.isFile() && ent.name.endsWith(".md")) {
        slugs.push(ent.name.replace(/\.md$/, ""));
      }
    }
  } catch {
    // ignore read error
  }
  return slugs;
}

/**
 * Installed reference repos under `<root>/.omp/references/`.
 */
export function listReferences(root?: string | null): string[] {
  const ws = getWorkspaceContext(root ?? process.cwd());
  const dir = ws.references;
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((ent) => ent.isDirectory() && existsSync(join(dir, ent.name, ".git")))
      .map((ent) => ent.name)
      .sort();
  } catch {
    return [];
  }
}

/**
 * Non-git leftover directories under `<root>/.omp/references/`.
 */
export function listUnmanagedReferences(root?: string | null): string[] {
  const ws = getWorkspaceContext(root ?? process.cwd());
  const dir = ws.references;
  try {
    return readdirSync(dir, { withFileTypes: true })
      .filter((ent) => ent.isDirectory() && !ent.name.startsWith(".") && !existsSync(join(dir, ent.name, ".git")))
      .map((ent) => ent.name)
      .sort();
  } catch {
    return [];
  }
}

/**
 * Routine ids from `scripts/routines/manifest.json` plus `*.sh` files.
 */
export function listRoutines(root?: string | null): string[] {
  const ws = getWorkspaceContext(root ?? process.cwd());
  const routinesDir = ws.routines.root;
  const ids = new Set<string>();
  const manifestPath = ws.routines.manifest;
  if (existsSync(manifestPath)) {
    try {
      const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
      if (Array.isArray(manifest?.routines)) {
        for (const r of manifest.routines) {
          if (typeof r?.id === "string" && r.id.length > 0) {
            ids.add(r.id);
          }
          if (typeof r?.file === "string" && r.file.length > 0) {
            ids.add(r.file);
          }
        }
      }
    } catch {
      // ignore JSON parse error
    }
  }
  if (existsSync(routinesDir)) {
    try {
      for (const name of readdirSync(routinesDir)) {
        if (name.endsWith(".sh") || name.endsWith(".ts") || name.endsWith(".js")) {
          ids.add(name.replace(/\.(sh|ts|js)$/, ""));
          ids.add(name);
        }
      }
    } catch {
      // ignore readdir error
    }
  }
  return Array.from(ids).sort();
}

export interface KnowledgeDirs {
  rootDir: string;
  recordsDir: string;
  pitfallsDir: string;
  researchDir: string;
  indexPath: string;
}

export function ensureKnowledgeDirs(root?: string | null): KnowledgeDirs {
  const safeRoot = typeof root === "string" && root ? root : process.cwd();
  const ws = getWorkspaceContext(safeRoot);
  const kb = ws.ensureKnowledgeDirs();
  return {
    rootDir: kb.root,
    recordsDir: kb.records,
    pitfallsDir: kb.pitfalls,
    researchDir: kb.research,
    indexPath: kb.index,
  };
}

export interface RoutinesDirs {
  routinesDir: string;
  manifestPath: string;
}

export function ensureRoutinesDirs(root?: string | null): RoutinesDirs {
  const safeRoot = typeof root === "string" && root ? root : process.cwd();
  const ws = getWorkspaceContext(safeRoot);
  const r = ws.ensureRoutinesDirs();
  return { routinesDir: r.root, manifestPath: r.manifest };
}

export function ensureScratchDirs(root?: string | null): string {
  const safeRoot = typeof root === "string" && root ? root : process.cwd();
  const ws = getWorkspaceContext(safeRoot);
  return ws.ensureScratchDirs();
}
