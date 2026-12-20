// Ambient declarations for the docs site build (scripts/build-docs.ts).

/** Markdown pages are bundled as text (Bun's text loader). */
declare module "*.md" {
  const content: string;
  export default content;
}

/** Injected by scripts/build-docs.ts with Bun's `define`. */
declare const __SITE__: import("./site-data").SiteData;
