import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { RunRecord } from "./types.js";

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.resolve(currentDir, "../data");
const runsFile = path.join(dataDir, "runs.json");

export async function ensureDataDir(): Promise<void> {
  await mkdir(dataDir, { recursive: true });
}

export async function readRuns(): Promise<RunRecord[]> {
  await ensureDataDir();

  try {
    const contents = await readFile(runsFile, "utf8");
    return JSON.parse(contents) as RunRecord[];
  } catch (error) {
    const fileError = error as NodeJS.ErrnoException;
    if (fileError.code === "ENOENT") {
      return [];
    }

    throw error;
  }
}

export async function writeRun(record: RunRecord): Promise<void> {
  const existing = await readRuns();
  const next = [record, ...existing].slice(0, 50);
  await writeFile(runsFile, JSON.stringify(next, null, 2), "utf8");
}
