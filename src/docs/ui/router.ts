/** Hash routing: `#/` home, `#/<page slug>`, `#/<page slug>#<heading id>`. */

import { $, Mut } from "fia";
import { findLegacyAnchor, loadApi } from "./site";

export interface Route {
  slug: string;
  anchor: string;
}

/** The hash, percent-decoded; a malformed escape (`#/x%E0%A4%A`) is kept as written */
const decoded = (): string => {
  try {
    return decodeURIComponent(location.hash);
  } catch {
    return location.hash;
  }
};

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
    const link = e.target instanceof Element ? e.target.closest("a[href^='#']") : null;
    if (!link || link.getAttribute("href") !== location.hash) return;
    const { anchor } = read();
    const target = anchor ? document.getElementById(anchor) : null;
    if (target) target.scrollIntoView();
    else window.scrollTo(0, 0);
  });
}
