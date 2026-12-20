/**
 * Link targets in the docs content. Pages link to each other with relative
 * Markdown paths (`../guide/reactivity.md#effects`), which also work when
 * the files are read on GitHub; the site turns them into hash routes
 * (`#/guide/reactivity#effects`). check-docs.ts validates every one. The
 * generated API reference is linked as the built file, `docs/api.md`.
 */

export type LinkTarget =
  | { kind: "external"; href: string }
  | { kind: "internal"; slug: string; anchor: string; route: string };

/** Route for a page and optional heading anchor */
export const routeOf = (slug: string, anchor = "") => `#/${slug}${anchor ? `#${anchor}` : ""}`;

export function resolveLink(href: string, fromSlug: string): LinkTarget {
  if (/^[a-z][a-z0-9+.-]*:/i.test(href)) return { kind: "external", href };
  if (href.startsWith("#/")) {
    const [slug = "", anchor = ""] = href.slice(2).split("#");
    return { kind: "internal", slug: slug.replace(/\/$/, ""), anchor, route: href };
  }
  if (href.startsWith("#")) {
    const anchor = href.slice(1);
    return { kind: "internal", slug: fromSlug, anchor, route: routeOf(fromSlug, anchor) };
  }
  const [path = "", anchor = ""] = href.split("#");
  // The API reference is generated (docs/api.md): pages link to that file so
  // the link also works on GitHub, and the site shows it as its #/api page
  if (/(^|\/)docs\/api\.md$/.test(path)) return { kind: "internal", slug: "api", anchor, route: routeOf("api", anchor) };
  const parts = fromSlug.split("/").slice(0, -1);
  for (const seg of path.replace(/\.md$/, "").split("/")) {
    if (seg === "..") parts.pop();
    else if (seg && seg !== ".") parts.push(seg);
  }
  const slug = parts.join("/");
  return { kind: "internal", slug, anchor, route: routeOf(slug, anchor) };
}
