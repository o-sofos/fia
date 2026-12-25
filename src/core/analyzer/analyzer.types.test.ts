/**
 * Type-level tests: the real TypeScript 7.0 and 7.1 APIs satisfy fia-analyzer's
 * structural interfaces, so `check()` and `checkFile()` take either one.
 * `bun run test:types` is the gate; the runtime test only keeps bun happy.
 */
import { expect, test } from "bun:test";
import type { API as API70, Project as Project70 } from "typescript/unstable/async";
import type { SyntaxKind as SyntaxKind70 } from "typescript/unstable/ast";
import type { API as API71, Project as Project71 } from "typescript-7-1/async";
import type { SyntaxKind as SyntaxKind71 } from "typescript-7-1/ast";
import type { CheckFileOptions, CheckOptions, TsApi, TsProject, TsSyntaxKind } from "./analyzer";

type Assignable<From, To> = [From] extends [To] ? true : false;

const api70: Assignable<API70, TsApi> = true;
const api71: Assignable<API71, TsApi> = true;
// The editor's connection to its language server is an API<true>
const lspApi71: Assignable<API71<true>, TsApi> = true;
const project70: Assignable<Project70, TsProject> = true;
const project71: Assignable<Project71, TsProject> = true;
const kind70: Assignable<typeof SyntaxKind70, TsSyntaxKind> = true;
const kind71: Assignable<typeof SyntaxKind71, TsSyntaxKind> = true;

// Something that is neither API is rejected
// @ts-expect-error: no updateSnapshot or createSnapshot
const notAnApi: CheckOptions = { api: {}, SyntaxKind: {} as typeof SyntaxKind70, project: "tsconfig.json" };
// @ts-expect-error: a project needs a program and a checker
const notAProject: CheckFileOptions = { project: { configFileName: "tsconfig.json" }, SyntaxKind: {} as typeof SyntaxKind71, file: "/a.ts" };

test("TypeScript 7.0 and 7.1 both fit fia-analyzer's structural types", () => {
  expect([api70, api71, lspApi71, project70, project71, kind70, kind71]).toEqual([true, true, true, true, true, true, true]);
  expect([notAnApi.project, notAProject.file]).toEqual(["tsconfig.json", "/a.ts"]);
});
