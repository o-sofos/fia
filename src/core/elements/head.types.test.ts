/**
 * Type-level and runtime tests for all 8 HTML `<head>` metadata elements:
 * `title`, `base`, `link`, `meta`, `style`, `script`, `noscript`, `template`.
 *
 * Type claims are enforced by `bun run test:types` (tsconfig.tests.json);
 * runtime assertions run under `bun run test`.
 */
import { describe, expect, test } from "bun:test";
import {
  title,
  base,
  link,
  meta,
  style,
  script,
  noscript,
  template,
  div,
  span,
  head,
} from "./elements";
import { $, Mut } from "../reactivity/reactivity";
import { pushExecutionContext, popExecutionContext } from "../context/context";

type Equal<X, Y> = (<T>() => T extends X ? 1 : 2) extends <T>() => T extends Y ? 1 : 2 ? true : false;
const assertType = <T extends true>(_: T) => {};

describe("<title>", () => {
  test("accepts static text, signals, text+props, and props with textContent", () => {
    const t1 = title("My App");
    const name = $(Mut("Inbox"));
    const t2 = title($(() => `${name.value} (2)`));
    const t3 = title("Settings", { id: "page-title" });
    const t4 = title({ textContent: "About", lang: "en" });

    assertType<Equal<typeof t3.id, "page-title">>(true);
    assertType<Equal<typeof t4.lang, "en">>(true);
    expect(t1.textContent).toBe("My App");
    expect(t2.textContent).toBe("Inbox (2)");
    name.value = "Drafts";
    expect(t2.textContent).toBe("Drafts (2)");
    expect(t3.id).toBe("page-title");
    expect(t4.textContent).toBe("About");
  });

  test("rejects empty title, element children, and props without textContent", () => {
    // @ts-expect-error title requires text content (WCAG 2.4.2)
    if (false) title();
    // @ts-expect-error title cannot contain element children
    if (false) title(() => span("bad"));
    // @ts-expect-error title props require textContent
    if (false) title({ id: "t" });
    expect(true).toBe(true);
  });
});

describe("<base>", () => {
  test("accepts href shorthand, href+props, and props with href and/or target", () => {
    const b1 = base("https://example.com/");
    const b2 = base("https://example.com/docs/", { target: "_blank" });
    const b3 = base({ href: "https://cdn.example.com/" });
    const b4 = base({ target: "_top" });
    const b5 = base({ href: "https://example.com/", target: "_self" });

    assertType<Equal<typeof b1.href, "https://example.com/">>(true);
    assertType<Equal<typeof b2.target, "_blank">>(true);
    assertType<Equal<typeof b3.href, "https://cdn.example.com/">>(true);
    assertType<Equal<typeof b4.target, "_top">>(true);
    assertType<Equal<typeof b5.target, "_self">>(true);

    expect(b1.getAttribute("href")).toBe("https://example.com/");
    expect(b2.getAttribute("target")).toBe("_blank");
    expect(b4.getAttribute("target")).toBe("_top");
  });

  test("rejects empty base() and base({})", () => {
    // @ts-expect-error base requires href, target, or both
    if (false) base();
    // @ts-expect-error base requires href, target, or both
    if (false) base({});
    expect(true).toBe(true);
  });
});

describe("<link>", () => {
  test("accepts valid rel-discriminated variants and maps camelCase attributes", () => {
    const css = link({ rel: "stylesheet", href: "/app.css", disabled: true });
    const altCss = link({ rel: "alternate stylesheet", href: "/dark.css", title: "Dark" });
    const preloadFont = link({ rel: "preload", as: "font", href: "/inter.woff2", crossOrigin: "anonymous" });
    const preloadImgHref = link({ rel: "preload", as: "image", href: "/hero.webp" });
    const preloadImgSet = link({
      rel: "preload",
      as: "image",
      imageSrcset: "/hero-1x.webp 1x, /hero-2x.webp 2x",
      imageSizes: "100vw",
    });
    const modPreload = link({ rel: "modulepreload", href: "/chunk.js" });
    const icon = link({ rel: "icon", href: "/favicon.png", sizes: "32x32" });
    const iconAny = link({ rel: "icon", href: "/favicon.svg", sizes: "any" });
    const mask = link({ rel: "mask-icon", href: "/safari.svg", color: "#111" });
    const preconnect = link({ rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "" });
    const dns = link({ rel: "dns-prefetch", href: "https://api.example.com" });
    const expectEl = link({ rel: "expect", href: "#main", blocking: "render" });
    const rss = link({ rel: "alternate", href: "/feed.xml", type: "application/rss+xml" });
    const canon = link({ rel: "canonical", href: "https://example.com/" });

    assertType<Equal<typeof css.rel, "stylesheet">>(true);
    assertType<Equal<typeof css.disabled, boolean extends typeof css.disabled ? never : true>>(true);
    assertType<Equal<typeof preloadFont.as, "font">>(true);
    assertType<Equal<typeof canon.rel, "canonical">>(true);

    expect(preloadImgSet.getAttribute("imagesrcset")).toBe("/hero-1x.webp 1x, /hero-2x.webp 2x");
    expect(preloadImgSet.getAttribute("imagesizes")).toBe("100vw");
    expect(preloadImgHref.getAttribute("as")).toBe("image");
    expect(modPreload.getAttribute("rel")).toBe("modulepreload");
    expect(icon.getAttribute("sizes")).toBe("32x32");
    expect(iconAny.getAttribute("sizes")).toBe("any");
    expect(mask.getAttribute("color")).toBe("#111");
    expect(altCss.getAttribute("title")).toBe("Dark");
    expect(preconnect.getAttribute("rel")).toBe("preconnect");
    expect(dns.getAttribute("rel")).toBe("dns-prefetch");
    expect(expectEl.getAttribute("blocking")).toBe("render");
    expect(rss.getAttribute("type")).toBe("application/rss+xml");
  });

  test("rejects invalid rel/attribute combinations", () => {
    // @ts-expect-error link requires props with rel and href
    if (false) link();
    // @ts-expect-error stylesheet requires href
    if (false) link({ rel: "stylesheet" });
    // @ts-expect-error stylesheet forbids as
    if (false) link({ rel: "stylesheet", href: "/a.css", as: "style" });
    // @ts-expect-error stylesheet forbids color
    if (false) link({ rel: "stylesheet", href: "/a.css", color: "#000" });
    // @ts-expect-error alternate stylesheet requires title
    if (false) link({ rel: "alternate stylesheet", href: "/dark.css" });
    // @ts-expect-error preload requires as
    if (false) link({ rel: "preload", href: "/a.js" });
    // @ts-expect-error non-image preload forbids imageSrcset
    if (false) link({ rel: "preload", as: "font", href: "/f.woff2", imageSrcset: "a.png 1x" });
    // @ts-expect-error image preload requires href or imageSrcset
    if (false) link({ rel: "preload", as: "image" });
    // @ts-expect-error icon sizes must be "any" or "<w>x<h>"
    if (false) link({ rel: "icon", href: "/i.png", sizes: "huge" });
    // @ts-expect-error icon forbids disabled
    if (false) link({ rel: "icon", href: "/i.png", disabled: true });
    // @ts-expect-error canonical forbids as
    if (false) link({ rel: "canonical", href: "/a", as: "document" });
    // @ts-expect-error preconnect forbids media
    if (false) link({ rel: "preconnect", href: "https://cdn.example", media: "screen" });
    expect(true).toBe(true);
  });
});

describe("<meta>", () => {
  test("accepts narrowed charset, name, httpEquiv, property, itemProp, and signals", () => {
    const scheme = $(Mut<"light" | "dark">("light"));
    const c = meta({ charset: "utf-8" });
    const desc = meta({ name: "description", content: "My app" });
    const cs = meta({ name: "color-scheme", content: scheme });
    const themeLight = meta({ name: "theme-color", content: "#fff", media: "(prefers-color-scheme: light)" });
    const ref = meta({ name: "referrer", content: "strict-origin-when-cross-origin" });
    const robots = meta({ name: "robots", content: "index, follow" });
    const fmt = meta({ name: "format-detection", content: "telephone=no, email=no" });
    const card = meta({ name: "twitter:card", content: "summary_large_image" });
    const custom = meta({ name: "x-app-version", content: "1.0.0" });
    const refresh = meta({ httpEquiv: "refresh", content: "5; url=/home" });
    const ct = meta({ httpEquiv: "content-type", content: "text/html; charset=utf-8" });
    const og = meta({ property: "og:type", content: "website" });
    const ip = meta({ itemProp: "name", content: "Fia" });

    assertType<Equal<typeof desc.name, "description">>(true);
    assertType<Equal<typeof desc.content, "My app">>(true);
    assertType<Equal<typeof card.content, "summary_large_image">>(true);
    assertType<Equal<typeof cs.content, "light" | "dark">>(true);

    expect(c.getAttribute("charset")).toBe("utf-8");
    expect(cs.getAttribute("content")).toBe("light");
    scheme.value = "dark";
    expect(cs.getAttribute("content")).toBe("dark");
    expect(themeLight.getAttribute("media")).toBe("(prefers-color-scheme: light)");
    expect(ref.getAttribute("content")).toBe("strict-origin-when-cross-origin");
    expect(robots.getAttribute("content")).toBe("index, follow");
    expect(fmt.getAttribute("content")).toBe("telephone=no, email=no");
    expect(custom.getAttribute("name")).toBe("x-app-version");
    expect(refresh.getAttribute("http-equiv")).toBe("refresh");
    expect(ct.getAttribute("content")).toBe("text/html; charset=utf-8");
    expect(og.getAttribute("property")).toBe("og:type");
    expect(ip.getAttribute("itemprop")).toBe("name");
  });

  test("rejects invalid charset, narrowed content, misplaced media, and mixed discriminants", () => {
    // @ts-expect-error meta requires props
    if (false) meta();
    // @ts-expect-error HTML5 only allows utf-8
    if (false) meta({ charset: "latin1" });
    // @ts-expect-error invalid twitter:card value
    if (false) meta({ name: "twitter:card", content: "invalid" });
    // @ts-expect-error invalid color-scheme value
    if (false) meta({ name: "color-scheme", content: "purple" });
    // @ts-expect-error invalid referrer policy
    if (false) meta({ name: "referrer", content: "never" });
    // @ts-expect-error media is only allowed with name="theme-color"
    if (false) meta({ name: "description", content: "hi", media: "(prefers-color-scheme: dark)" });
    // @ts-expect-error invalid http-equiv refresh content
    if (false) meta({ httpEquiv: "refresh", content: "not-a-refresh" });
    // @ts-expect-error name and property are mutually exclusive
    if (false) meta({ name: "description", property: "og:title", content: "x" });
    // @ts-expect-error itemProp and name are mutually exclusive
    if (false) meta({ itemProp: "name", name: "description", content: "x" });
    // @ts-expect-error itemProp requires content
    if (false) meta({ itemProp: "name" });
    // @ts-expect-error property requires content
    if (false) meta({ property: "og:title" });
    expect(true).toBe(true);
  });
});

describe("<style>", () => {
  test("accepts CSS strings, reactive signals, typed rule objects, and props", () => {
    const css = $(Mut("p { color: red; }"));
    const s1 = style("body { margin: 0; }");
    const s2 = style(css);
    const s3 = style("h1 { font-size: 2rem; }", { media: "print" });
    const s4 = style(
      {
        ":root": { "--brand": "oklch(0.7 0.1 200)" },
        body: { margin: 0, padding: 16, opacity: 0.9, color: { type: "hex", value: "#111" } },
        "@media (min-width: 600px)": {
          ".grid": { display: "grid", gridTemplateColumns: "1fr 1fr" },
        },
        ".clamped": { webkitLineClamp: 2 },
      },
      { media: "screen", disabled: false },
    );
    const s5 = style({ textContent: "a { color: blue; }", disabled: true });
    const s6 = style();

    assertType<Equal<typeof s3.media, "print">>(true);
    assertType<Equal<typeof s4.media, "screen">>(true);
    assertType<Equal<typeof s5.disabled, true>>(true);

    expect(s1.textContent).toBe("body { margin: 0; }");
    expect(s2.textContent).toBe("p { color: red; }");
    css.value = "p { color: green; }";
    expect(s2.textContent).toBe("p { color: green; }");
    expect(s3.getAttribute("media")).toBe("print");
    expect(s4.textContent).toContain(":root{--brand:oklch(0.7 0.1 200);}");
    expect(s4.textContent).toContain("body{margin:0px;padding:16px;opacity:0.9;color:#111;}");
    expect(s4.textContent).toContain("@media (min-width: 600px){.grid{display:grid;grid-template-columns:1fr 1fr;}}");
    expect(s4.textContent).toContain(".clamped{-webkit-line-clamp:2;}");
    expect(s5.hasAttribute("disabled")).toBe(true);
    expect(s6.tagName).toBe("STYLE");
  });

  test("rejects child callbacks and invalid CSS properties in rule objects", () => {
    // @ts-expect-error style cannot take HTML children
    if (false) style(() => div());
    // @ts-expect-error misspelled CSS property
    if (false) style({ body: { colr: "red" } });
    // @ts-expect-error invalid gridTemplateColumns grammar
    if (false) style({ ".grid": { display: "grid", gridTemplateColumns: "invalid!!!" } });
    // @ts-expect-error unknown prop
    if (false) style({ unknownProp: 123 });
    expect(true).toBe(true);
  });
});

describe("<script>", () => {
  test("accepts external classic/module, inline code, and safely serialized structured payloads", () => {
    const detached = document.createDocumentFragment();
    pushExecutionContext(detached);
    try {
    const ext = script({ src: "/app.js", defer: true, crossOrigin: "anonymous" });
    const mod = script({ type: "module", src: "/main.js", async: true });
    const inline = script("console.log('hi')", { nonce: "abc" });
    const inlineText = script({ textContent: "window.x = 1;", noModule: true });
    const inlineMod = script("export const a = 1;", { type: "module" });
    const map = script(
      { type: "importmap" },
      { imports: { fia: "/esm/fia.js" }, scopes: { "/admin/": { fia: "/esm/admin.js" } } },
    );
    const rules = script(
      { type: "speculationrules" },
      { prefetch: [{ source: "list", urls: ["/next"], eagerness: "moderate" }] },
    );
    const ld = script(
      { type: "application/ld+json" },
      { "@context": "https://schema.org", "@type": "WebSite", name: "</script><xss>" },
    );
    const data = script({ type: "application/json", id: "state" }, { count: 3, ok: true });

    assertType<Equal<typeof ext.src, "/app.js">>(true);
    assertType<Equal<typeof mod.type, "module">>(true);
    assertType<Equal<typeof map.type, "importmap">>(true);
    assertType<Equal<typeof ld.type, "application/ld+json">>(true);

    expect(ext.getAttribute("src")).toBe("/app.js");
    expect(ext.hasAttribute("defer")).toBe(true);
    expect(mod.getAttribute("type")).toBe("module");
    expect(inline.textContent).toBe("console.log('hi')");
    expect(inline.getAttribute("nonce")).toBe("abc");
    expect(inlineText.hasAttribute("nomodule")).toBe(true);
    expect(inlineMod.getAttribute("type")).toBe("module");
    expect(JSON.parse(map.textContent ?? "")).toEqual({
      imports: { fia: "/esm/fia.js" },
      scopes: { "/admin/": { fia: "/esm/admin.js" } },
    });
    expect(JSON.parse(rules.textContent ?? "")).toEqual({
      prefetch: [{ source: "list", urls: ["/next"], eagerness: "moderate" }],
    });
    expect(ld.textContent).not.toContain("</script>");
    expect(ld.textContent).toContain("\\u003c/script>");
    expect(JSON.parse(ld.textContent ?? "").name).toBe("</script><xss>");
    expect(JSON.parse(data.textContent ?? "")).toEqual({ count: 3, ok: true });
    } finally {
      popExecutionContext();
    }
  });

  test("rejects invalid script combinations and payloads", () => {
    // @ts-expect-error script requires src, code, or payload
    if (false) script();
    // @ts-expect-error script cannot take HTML children
    if (false) script(() => div());
    // @ts-expect-error defer is forbidden on module scripts
    if (false) script({ type: "module", src: "/main.js", defer: true });
    // @ts-expect-error noModule is forbidden on module scripts
    if (false) script({ type: "module", src: "/main.js", noModule: true });
    // @ts-expect-error importmap cannot have src
    if (false) script({ type: "importmap", src: "/map.json" });
    // @ts-expect-error importmap cannot have async
    if (false) script({ type: "importmap", async: true });
    // @ts-expect-error importmap requires content or payload
    if (false) script({ type: "importmap" });
    // @ts-expect-error cannot pass both textContent and payload
    if (false) script({ type: "importmap", textContent: "{}" }, { imports: {} });
    // @ts-expect-error inline script forbids src
    if (false) script("alert(1)", { src: "/a.js" });
    // @ts-expect-error inline script forbids defer
    if (false) script("alert(1)", { defer: true });
    // @ts-expect-error JsonLd requires @context and @type
    if (false) script({ type: "application/ld+json" }, { name: "oops" });
    // @ts-expect-error unknown key on ImportMap
    if (false) script({ type: "importmap" }, { unknownKey: {} });
    expect(true).toBe(true);
  });
});

describe("<noscript>", () => {
  test("supports text shorthand, props, and children", () => {
    const n1 = noscript("Enable JavaScript");
    const n2 = noscript("Enable JavaScript", { class: "fallback" });
    const n3 = noscript(() => {
      link({ rel: "stylesheet", href: "/noscript.css" });
    });
    expect(n1.textContent).toBe("Enable JavaScript");
    expect(n2.className).toBe("fallback");
    expect(n3.querySelector("link")?.getAttribute("href")).toBe("/noscript.css");
  });
});

describe("<template>", () => {
  test("renders children into template.content and maps shadowRootCustomElementRegistry", () => {
    const t = template(
      { shadowRootMode: "open", shadowRootDelegatesFocus: true, shadowRootCustomElementRegistry: "my-reg" },
      () => {
        span("Inside template");
      },
    );
    assertType<Equal<typeof t.shadowRootMode, "open">>(true);
    expect(t.content.querySelector("span")?.textContent).toBe("Inside template");
    expect(t.getAttribute("shadowrootmode")).toBe("open");
    expect(t.getAttribute("shadowrootdelegatesfocus")).toBe("");
    expect(t.getAttribute("shadowrootcustomelementregistry")).toBe("my-reg");
  });

  test("rejects shadow root props without shadowRootMode", () => {
    // @ts-expect-error shadowRootDelegatesFocus requires shadowRootMode
    if (false) template({ shadowRootDelegatesFocus: true });
    expect(true).toBe(true);
  });
});

describe("head() deduplication", () => {
  test("preserves separate theme-color meta tags with different media queries", () => {
    document.head.innerHTML =
      '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#eee">' +
      '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#111">' +
      '<link rel="CANONICAL" href="https://old.example/">';

    head(() => {
      meta({ name: "theme-color", media: "(prefers-color-scheme: light)", content: "#fff" });
      link({ rel: "canonical", href: "https://new.example/" });
    });

    const themes = document.head.querySelectorAll('meta[name="theme-color"]');
    expect(themes.length).toBe(2);
    expect(
      document.head.querySelector('meta[name="theme-color"][media="(prefers-color-scheme: light)"]')?.getAttribute("content"),
    ).toBe("#fff");
    expect(
      document.head.querySelector('meta[name="theme-color"][media="(prefers-color-scheme: dark)"]')?.getAttribute("content"),
    ).toBe("#111");
    const canonicals = document.head.querySelectorAll("link");
    expect(canonicals.length).toBe(1);
    expect(canonicals[0]?.getAttribute("href")).toBe("https://new.example/");
  });
});
