/**
 * The project's `fia-analyzer.json`, so that the editor shows what the
 * `fia-analyzer` command reports: the nearest one above a file says how strict
 * the check is, which codes are off or only warnings, and which files are left
 * out. It wins over the extension's settings. No VS Code API in this file.
 */
import type { CheckProblem } from "../../src/core/analyzer/analyzer";
import { CONFIG_FILE, excludes, levelOf, normalize, parseConfig, type CheckConfig } from "../../src/core/analyzer/config";

/** What applies to one file. */
export interface FileConfig {
  readonly config: CheckConfig;
  /** Whether the config leaves the file out. */
  readonly excluded: boolean;
  /** What is wrong with the config, if anything: then none of it applies. */
  readonly mistake?: string;
}

const NONE: FileConfig = { config: {}, excluded: false };

/** Find and read the config for a file. `read` gives a file's text, or undefined when there is none. */
export async function configFor(file: string, read: (path: string) => Promise<string | undefined>): Promise<FileConfig> {
  const path = normalize(file);
  for (let end = path.lastIndexOf("/"); end > 0; end = path.lastIndexOf("/", end - 1)) {
    const folder = path.slice(0, end);
    const text = await read(`${folder}/${CONFIG_FILE}`);
    if (text === undefined) continue;
    const parsed = parseConfig(text);
    if (!parsed.ok) return { ...NONE, mistake: `${folder}/${CONFIG_FILE} has a mistake: ${parsed.error}.` };
    return { config: parsed.value, excluded: excludes(parsed.value.exclude ?? [], folder)(path) };
  }
  return NONE;
}

/** The problems the command would report too. */
export const reported = (problems: readonly CheckProblem[], { config, excluded }: FileConfig): readonly CheckProblem[] =>
  excluded ? [] : problems.filter((problem) => levelOf(config, problem.code) !== "off");
