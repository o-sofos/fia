/**
 * fia/build with the real Bun: entries are written to a temporary project
 * that imports this checkout, prerendered in the test DOM, and bundled.
 */
import { afterAll, describe, expect, test } from "bun:test";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { build, dev, run, type BuildRuntime, type PrerenderDom } from "./build";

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
import { $, Mut, html, head, body, title, main, meta, h1, button } from "FIA";
import "./style.css";
const count = $(Mut(2));
const label = $(() => \`Clicked \${count.value} times\`);
html({ lang: "en" }, () => {
  head(() => {
    title(label);
    meta({ name: "description", content: "A counter" });
  });
  body({ class: "counter" }, () => {
    main(() => {
      h1("Counter");
      button({ textContent: label, onclick: () => count.value++ });
    });
  });
});
`;

describe("build()", () => {
  test("prerenders the page from main.ts and bundles it into dist/", async () => {
    const dir = project({ "src/main.ts": COUNTER, "src/style.css": "h1 { color: teal; }" });
    const dom = testDom();
    const built = await build({ bun: Bun, dom, cwd: dir });
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.error.message);
    const result = built.value;
    expect(result.success).toBe(true);
    expect(dom.calls).toEqual(["register http://localhost/", "unregister"]);

    const page = readFileSync(join(dir, "dist/index.html"), "utf8");
    expect(page).toStartWith("<!doctype html>\n<html lang=\"en\">");
    expect(page).toContain('<meta charset="utf-8">');
    expect(page).toContain('<meta name="viewport"');
    expect(page).toContain('<title data-fia-head="">Clicked 2 times</title>');
    expect(page).toContain('<meta name="description" content="A counter" data-fia-head="">');
    // body() in the browser adopts these nodes: the marker tells it to
    expect(page).toContain('<body class="counter" data-fia-hydrate=""><main><h1>Counter</h1><button>Clicked 2 times</button></main></body>');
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
    await build({ bun: Bun, dom: testDom(), cwd: dir, audit: false });
    const page = readFileSync(join(dir, "dist/index.html"), "utf8");
    expect(page.match(/name="viewport"/g)).toHaveLength(1);
    expect(page).toContain('content="width=device-width" data-fia-head=""');
    expect(page.match(/charset/g)).toHaveLength(1);
  });

  test("runs main.ts again on every build in the same process", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p(String(Date.now())));` });
    await build({ bun: Bun, dom: testDom(), cwd: dir, audit: false });
    const first = readFileSync(join(dir, "dist/index.html"), "utf8");
    await new Promise((r) => setTimeout(r, 5));
    await build({ bun: Bun, dom: testDom(), cwd: dir, audit: false });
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
    await build({ bun: Bun, dom: testDom(), cwd: dir, audit: false });
    expect(readFileSync(join(dir, "dist/index.html"), "utf8")).toContain("<p>src</p>");
    await build({ bun: Bun, dom: testDom(), cwd: dir, entry: "./app/page.ts", audit: false });
    expect(readFileSync(join(dir, "dist/index.html"), "utf8")).toContain("<p>named</p>");
  });

  test("E107: a page with accessibility problems isn't built, and each problem is named", async () => {
    const dir = project({
      "main.ts": `import { body, head, html, img, main, title } from "FIA";
html(() => { head(() => { title("Shop"); }); body(() => { main(() => { img({ src: "/a.png" } as never); }); }); });`,
    });
    const failed = await build({ bun: Bun, dom: testDom(), cwd: dir });
    expect(failed.ok).toBe(false);
    if (failed.ok) return;
    expect(failed.error.code).toBe("E107");
    expect([...failed.error.message.matchAll(/^ {2}\[Fia (W\d+)\]/gm)].map((m) => m[1])).toEqual(["W201", "W207", "W234"]);
    expect(failed.error.message).toContain("3 accessibility problems");
    expect(existsSync(join(dir, "dist"))).toBe(false);
    // Some rules off, or all of them
    expect((await build({ bun: Bun, dom: testDom(), cwd: dir, audit: { disable: ["W201", "html-lang", "W234"] } })).ok).toBe(true);
    expect((await build({ bun: Bun, dom: testDom(), cwd: dir, audit: false })).ok).toBe(true);
  });

  test("the check leaves out what the build can't see: colors, and content rendered only in the browser", async () => {
    const dir = project({
      "main.ts": `import { body, h1, head, html, main, p, style, title } from "FIA";
html({ lang: "en" }, () => {
  head(() => { title("Shop"); style("p { color: #eee; background: #fff } :focus { outline: none }"); });
  body(() => { main(() => { h1("Shop"); p("Pale"); }); });
});`,
      "late.ts": `import { head, html, title } from "FIA"; html({ lang: "en" }, () => { head(() => { title("Shop"); }); });`,
    });
    expect((await build({ bun: Bun, dom: testDom(), cwd: dir })).ok).toBe(true);
    expect((await build({ bun: Bun, dom: testDom(), cwd: dir, entry: "late.ts" })).ok).toBe(true);
  });

  test("reports a failed bundle without throwing", async () => {
    const dir = project({ "main.ts": `import "./missing";` });
    const built = await build({ bun: Bun, cwd: dir });
    expect(built.ok).toBe(true);
    if (!built.ok) throw new Error(built.error.message);
    expect(built.value.success).toBe(false);
    expect(built.value.logs.length).toBeGreaterThan(0);
  });
});

describe("dev()", () => {
  test("serves the generated page for the entry", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p("dev"));` });
    const started = await dev({ bun: Bun, cwd: dir, port: 0, hmr: false });
    expect(started.ok).toBe(true);
    if (!started.ok) throw new Error(started.error.message);
    const server = started.value;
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

/**
 * Bun, except that starting a dev server with a file watcher fails the way it
 * does when the system has none left. Records the `development` it was given.
 */
function outOfWatchers(errno: "EMFILE" | "ENOSPC" | "other"): BuildRuntime & { modes: unknown[]; servers: { stop(): unknown }[] } {
  const modes: unknown[] = [];
  const servers: { stop(): unknown }[] = [];
  return {
    modes,
    servers,
    build: (options) => Bun.build(options),
    write: (path, data) => Bun.write(path, data),
    file: (path) => Bun.file(path),
    serve: (options) => {
      modes.push(options.development);
      const dev = options.development;
      if (typeof dev === "object" && dev.hmr) {
        throw new Error(errno === "other" ? "Failed to bind to port" : `Failed to start the file watcher of the development server: ${errno}`);
      }
      const server = Bun.serve({ ...options, port: 0 });
      servers.push(server);
      return server;
    },
  };
}

describe("dev() when the system has no file watcher left", () => {
  test("serves without hot reload and warns with W002, naming the limit to raise", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p("dev"));` });
    for (const [errno, setting] of [["EMFILE", "max_user_instances"], ["ENOSPC", "max_user_watches"]] as const) {
      const bun = outOfWatchers(errno);
      const warnings: string[] = [];
      const started = await dev({ bun, cwd: dir, warn: (m) => void warnings.push(m) });
      expect(started.ok).toBe(true);
      if (!started.ok) throw new Error(started.error.message);
      const server = started.value;
      try {
        expect(server.hmr).toBe(false);
        expect(bun.modes).toEqual([{ hmr: true, console: true }, { hmr: false, console: true }]);
        expect(warnings).toHaveLength(1);
        expect(warnings[0]).toStartWith(`[Fia W002] hot reload is off: the system has no file watcher left for it (${errno})`);
        expect(warnings[0]).toContain(`fs.inotify.${setting}`);
        expect(await (await Bun.fetch(server.url)).text()).toContain("<script");
      } finally {
        server.stop();
      }
    }
  });

  test("other errors still throw, and hmr: false never asks for a watcher", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p("dev"));` });
    await expect(dev({ bun: outOfWatchers("other"), cwd: dir, warn: () => {} })).rejects.toThrow("Failed to bind to port");
    const bun = outOfWatchers("EMFILE");
    const started = await dev({ bun, cwd: dir, hmr: false });
    expect(started.ok).toBe(true);
    if (started.ok) started.value.stop();
    // `development: true` would start the watcher anyway
    expect(bun.modes).toEqual([{ hmr: false, console: true }]);
  });

  test("fia dev prints the warning and says hot reload is off", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p("dev"));` });
    const out: string[] = [];
    const err: string[] = [];
    // run() leaves the server running, as on the command line: stop it through the runtime
    const bun = outOfWatchers("EMFILE");
    expect(await run({ bun, cwd: dir, argv: ["dev"], log: (l) => void out.push(l), error: (l) => void err.push(l) })).toBe(0);
    for (const server of bun.servers) server.stop();
    expect(err.join("\n")).toContain("[Fia W002]");
    expect(out.join("\n")).toMatch(/^fia dev: serving at http:\/\/localhost:\d+\/ \(hot reload off\)$/);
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
    expect(await run({ bun: Bun, dom: testDom(), cwd: dir, argv: ["build", "--outdir", "public", "--no-audit"], ...io })).toBe(0);
    expect(io.out.join("\n")).toContain("public/index.html");
    expect(readFileSync(join(dir, "public/index.html"), "utf8")).toContain("<p>cli</p>");
  });

  test("build stops at accessibility problems, unless --no-audit", async () => {
    const dir = project({ "main.ts": `import { body, p } from "FIA"; body(() => p("cli"));` });
    const io = capture();
    expect(await run({ bun: Bun, dom: testDom(), cwd: dir, argv: ["build"], ...io })).toBe(1);
    expect(io.err.join("\n")).toContain("[Fia E107]");
    expect(await run({ bun: Bun, dom: testDom(), cwd: dir, argv: ["build", "--no-audit"], ...capture() })).toBe(0);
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
