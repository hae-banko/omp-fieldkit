import { parentPort, workerData } from "node:worker_threads";
import { findKnowledgeRoot, findRelevantKnowledge } from "./knowledge.ts";

const { cwd, prompt } = workerData as { cwd: string; prompt: string };
const root = findKnowledgeRoot(cwd);
parentPort!.postMessage(root === null ? [] : findRelevantKnowledge(root, prompt));
