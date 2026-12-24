// Ambient declarations for the docs site build (scripts/build-docs.ts) and the dev page (src/example.ts).

/** Markdown pages are bundled as text (Bun's text loader). */
declare module "*.md" {
  const content: string;
  export default content;
}

/** Injected by scripts/build-docs.ts with Bun's `define`. */
declare const __SITE__: import("./site-data").SiteData;

/** An image import: its URL in the page. */
declare module "*.svg" {
  const url: string;
  export default url;
}
