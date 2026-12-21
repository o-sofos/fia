/**
 * fia/build with the real Bun: entries are written to a temporary project
 * that imports this checkout, prerendered in the test DOM, and bundled.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build, dev, run, type PrerenderDom } from "./build";

const FIA = resolve(import.meta.dir, "../mod.ts");
const projects: string[] = [];

/** A temporary project with these files; `FIA` in them is this checkout's entry. */
function project(files: Record<string, string>): string {
  const dir = mkdtempSync(join(tmpdir(), "fia-build-"));
  projects.push(dir);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(join(dir, name, ".."), { recursive: true });
    writeFileSync(join(dir, name), content.replaceAll("FIA", FIA));
  }
  return dir;
}

afterAll(() => {
  for (const dir of projects) rmSync(dir, { recursive: true, force: true });
});

/** The test preload already installed happy-dom: register and unregister are no-ops, recorded. */
function testDom(): PrerenderDom & { calls: string[] } {
  const calls: string[] = [];
  return {
    calls,
    register: (options) => void calls.push(`register ${options?.url ?? ""}`),
    unregister: async () => void calls.push("unregister"),
  };
}

const COUNTER = `
import { $, Mut, html, head, body, title, meta, h1, button } from "FIA";
import "./style.css";
const count = $(Mut(2));
const label = $(() => \`Clicked \${count.value} times\`);
html({ lang: "en" }, () => {
  head(() => {
    title(label);
    meta({ name: "description", content: "A counter" });
  });
  body(() => {
    h1("Counter");
    button({ textContent: label, onclick: () => count.value++ });
  });
});
`;

describe("build()", () => {
  test("prerenders the page from main.ts and bundles it into dist/", async () => {
    const dir = project({ "src/main.ts": COUNTER, "src/style.css": "h1 { color: teal; }" });
    const dom = testDom();
    const result = await build({ bun: Bun, dom, cwd: dir });
    expect(result.success).toBe(true);
    expect(dom.calls).toEqual(["register http://localhost/", "unregister"]);

    const page = readFileSync(join(dir, "dist/index.html"), "utf8");
    expect(page).toStartWith("<!doctype html>\n<html lang=\"en\">");
    expect(page).toContain('<meta charset="utf-8">');
    expect(page).toContain('<meta name="viewport"');
    expect(page).toContain('<title data-fia-head="">Clicked 2 times</title>');
    expect(page).toContain('<meta name="description" content="A counter" data-fia-head="">');
    expect(page).toContain("<body><h1>Counter</h1><button>Clicked 2 times</button></body>");
    expect(page).toMatch(/<script type="module" crossorigin src="\.\/[\w-]+\.js"><\/script>/);
    expect(page).toMatch(/<link rel="stylesheet" crossorigin href="\.\/[\w-]+\.css">/);
    expect(result.files.map((f) => f.path.slice(dir.length + 1)).sort()).toEqual(
      expect.arrayContaining(["dist/index.html"]),
    );
    expect(result.files.every((f) => f.size > 0)).toBe(true);
  });

  test("the app's own viewport replaces the default, and a charset it sets isn't repeated", async () => {
    const dir = project({
      "main.ts": `
import { head, body, meta, p } from "FIA";
head(() => {
  meta({ charset: "utf-8" });
  meta({ name: "viewport", content: "width=device-width" });
});
body(() => p("hi"));
`,
    });
    await build({ bun: Bun, dom: testDom(), cwd: dir });
    const page = readFileSync(join(dir, "dist/index.html"), "utf8");
    expect(page.match(/name="viewport"/g)).toHaveLength(1);
    expect(page).toContain('content="width=device-width" data-fia-head=""');
    expect(page.match(/charset/g)).toHaveLength(1);
  });

  test("runs main.ts again on every build in the same process", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p(String(Date.now())));` });
    await build({ bun: Bun, dom: testDom(), cwd: dir });
    const first = readFileSync(join(dir, "dist/index.html"), "utf8");
    await new Promise((r) => setTimeout(r, 5));
    await build({ bun: Bun, dom: testDom(), cwd: dir });
    expect(readFileSync(join(dir, "dist/index.html"), "utf8")).not.toBe(first);
  });

  test("without a DOM, or with prerender: false, the page is the empty shell", async () => {
    const dir = project({ "main.ts": COUNTER.replace('import "./style.css";', "") });
    const dom = testDom();
    await build({ bun: Bun, dom, cwd: dir, prerender: false, outdir: "out" });
    expect(dom.calls).toEqual([]);
    const page = readFileSync(join(dir, "out/index.html"), "utf8");
    expect(page).toContain("<body></body>");
    expect(page).not.toContain("<title");
  });

  test("prefers src/main.ts to main.ts, and takes a named entry", async () => {
    const dir = project({
      "src/main.ts": `import { body, p } from "FIA"; body(() => p("src"));`,
      "main.ts": `import { body, p } from "FIA"; body(() => p("root"));`,
      "app/page.ts": `import { body, p } from "FIA"; body(() => p("named"));`,
    });
    await build({ bun: Bun, dom: testDom(), cwd: dir });
    expect(readFileSync(join(dir, "dist/index.html"), "utf8")).toContain("<p>src</p>");
    await build({ bun: Bun, dom: testDom(), cwd: dir, entry: "./app/page.ts" });
    expect(readFileSync(join(dir, "dist/index.html"), "utf8")).toContain("<p>named</p>");
  });

  test("reports a failed bundle without throwing", async () => {
    const dir = project({ "main.ts": `import "./missing";` });
    const result = await build({ bun: Bun, cwd: dir });
    expect(result.success).toBe(false);
    expect(result.logs.length).toBeGreaterThan(0);
  });
});

describe("dev()", () => {
  test("serves the generated page for the entry", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p("dev"));` });
    const server = await dev({ bun: Bun, cwd: dir, port: 0, hmr: false });
    try {
      // Bun's own fetch: the test DOM's would apply the browser's CORS rules
      const page = await (await Bun.fetch(server.url)).text();
      expect(page).toContain('<meta charset="utf-8">');
      expect(page).toMatch(/<script type="module"[^>]* src="[^"]+\.js"/);
      // Any path serves the app, so a client-side router can take over
      expect(await (await Bun.fetch(new URL("/some/route", server.url))).text()).toBe(page);
    } finally {
      server.stop();
    }
    expect(existsSync(join(dir, ".fia/index.html"))).toBe(true);
  });
});

describe("run()", () => {
  function capture(): { log: (line: string) => void; error: (line: string) => void; out: string[]; err: string[] } {
    const out: string[] = [];
    const err: string[] = [];
    return { out, err, log: (l) => void out.push(l), error: (l) => void err.push(l) };
  }

  test("build prints the files it wrote", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p("cli"));` });
    const io = capture();
    expect(await run({ bun: Bun, dom: testDom(), cwd: dir, argv: ["build", "--outdir", "public"], ...io })).toBe(0);
    expect(io.out.join("\n")).toContain("public/index.html");
    expect(readFileSync(join(dir, "public/index.html"), "utf8")).toContain("<p>cli</p>");
  });

  test("--no-prerender builds the empty shell", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p("cli"));` });
    const dom = testDom();
    expect(await run({ bun: Bun, dom, cwd: dir, argv: ["build", "--no-prerender"], ...capture() })).toBe(0);
    expect(dom.calls).toEqual([]);
  });

  test("--port needs a positive port number", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p("cli"));` });
    for (const port of ["0", "http", "-1"]) {
      const io = capture();
      expect(await run({ bun: Bun, cwd: dir, argv: ["dev", "--port", port, "--no-hmr"], ...io })).toBe(1);
      expect(io.err.join("\n")).toContain("--port needs a port number");
    }
  });

  test("usage, unknown options and errors", async () => {
    const dir = project({});
    let io = capture();
    expect(await run({ bun: Bun, cwd: dir, argv: [], ...io })).toBe(0);
    expect(io.err.join("\n")).toContain("Usage:");
    io = capture();
    expect(await run({ bun: Bun, cwd: dir, argv: ["deploy"], ...io })).toBe(1);
    io = capture();
    expect(await run({ bun: Bun, cwd: dir, argv: ["build", "--watch"], ...io })).toBe(1);
    expect(io.err.join("\n")).toContain("Unknown option --watch");
    io = capture();
    expect(await run({ bun: Bun, cwd: dir, argv: ["build"], ...io })).toBe(1);
    expect(io.err.join("\n")).toContain("[Fia E105]");
  });
});
