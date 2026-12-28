/** Hash routing: `#/` home, `#/<page slug>`, `#/<page slug>#<heading id>`. */

import { $, Mut, closest, query, tryCatch, unwrapOr } from "fia";
import { findLegacyAnchor, loadApi } from "./site";

export interface Route {
  slug: string;
  anchor: string;
}

/** The hash, percent-decoded; a malformed escape (`#/x%E0%A4%A`) is kept as written */
const decoded = (): string => unwrapOr(tryCatch(() => decodeURIComponent(location.hash)), location.hash);

const read = (): Route => {
  const hash = decoded();
  if (!hash.startsWith("#/")) return { slug: "", anchor: hash.slice(1) };
  const [path = "", anchor = ""] = hash.slice(2).split("#");
  return { slug: path.replace(/\/$/, ""), anchor };
};

const hash = $(Mut(location.hash));

export const route = $(() => {
  void hash.value;
  return read();
});

/** Scroll to the heading with this id, or to the top when there is none */
export function scrollToAnchor(anchor: string) {
  const target = anchor ? query(`#${CSS.escape(anchor)}`) : undefined;
  if (target?.ok) target.value.scrollIntoView();
  else window.scrollTo(0, 0);
}

export function startRouter() {
  // Links from the old single-page site (#control-flow-match) still land on their section
  const old = location.hash && !location.hash.startsWith("#/") ? location.hash : "";
  const legacy = old ? findLegacyAnchor(old.slice(1)) : null;
  if (legacy) history.replaceState(null, "", legacy);
  else if (old) {
    // Not a guide heading: it may be an API entry, which loads separately
    void loadApi().then(() => {
      const moved = location.hash === old ? findLegacyAnchor(old.slice(1)) : null;
      if (!moved) return;
      history.replaceState(null, "", moved);
      hash.value = location.hash;
    });
  }
  hash.value = location.hash;
  window.addEventListener("hashchange", () => (hash.value = location.hash));
  // A link to the hash already in the URL fires no hashchange: scroll anyway
  document.addEventListener("click", (e) => {
    if (!(e.target instanceof Element)) return;
    const link = closest("a[href^='#']", e.target);
    if (!link.ok || link.value.getAttribute("href") !== location.hash) return;
    scrollToAnchor(read().anchor);
  });
}
