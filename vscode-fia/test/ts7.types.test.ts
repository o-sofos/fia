/**
 * The real TypeScript 7.1 API fits the shapes the extension declares in
 * src/ts7.ts (checked by `bun run test:types`), and the runtime guards
 * accept 7.1's modules and refuse 7.0's, whose language-server sessions
 * don't follow the editor's changes.
 */
import { describe, expect, test } from "bun:test";
import type { API as API71 } from "typescript-7-1/async";
import { isApiModule, isAstModule, isTs7ExtensionApi, isTs7Sdk, type ApiModule, type AstModule, type LspApi } from "../src/ts7";

type Assignable<From, To> = [From] extends [To] ? true : false;
const apiModule: Assignable<typeof import("typescript-7-1/async"), ApiModule> = true;
const astModule: Assignable<typeof import("typescript-7-1/ast"), AstModule> = true;
const lspApi: Assignable<API71<true>, LspApi> = true;
// @ts-expect-error: 7.0's API has no language-server snapshot
const lspApi70: Assignable<import("typescript/unstable/async").API<true>, LspApi> = true;

describe("the extension's view of TypeScript 7", () => {
  test("7.1's modules fit the declared shapes", () => {
    expect([apiModule, astModule, lspApi, lspApi70]).toEqual([true, true, true, true]);
  });
  test("the guards accept TypeScript 7.1's modules", async () => {
    expect(isApiModule(await import("typescript-7-1/async"))).toBe(true);
    expect(isAstModule(await import("typescript-7-1/ast"))).toBe(true);
  });
  test("the guards refuse 7.0's API, and things that aren't modules", async () => {
    expect(isApiModule(await import("typescript/unstable/async"))).toBe(false);
    expect(isApiModule({ API: {} })).toBe(false);
    expect(isApiModule(null)).toBe(false);
    expect(isAstModule({ SyntaxKind: {} })).toBe(false);
  });
  test("the TypeScript 7 extension's exports and SDK are recognised by shape", () => {
    expect(isTs7ExtensionApi({ onLanguageServerInitialized: () => ({ dispose() {} }) })).toBe(true);
    expect(isTs7ExtensionApi({})).toBe(false);
    const sdk = { version: "7.1.2", importModule: async () => ({}), initializeAPIConnection: async () => "/tmp/pipe" };
    expect(isTs7Sdk(sdk)).toBe(true);
    expect(isTs7Sdk(undefined)).toBe(false);
    expect(isTs7Sdk({ version: "7.1.2" })).toBe(false);
  });
});
