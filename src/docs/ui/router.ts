/** Hash routing: `#/` home, `#/<page slug>`, `#/<page slug>#<heading id>`. */

import { $, Mut } from "fia";
import { findLegacyAnchor } from "./site";

export interface Route {
  slug: string;
  anchor: string;
}

const read = (): Route => {
  const hash = decodeURIComponent(location.hash);
  if (!hash.startsWith("#/")) return { slug: "", anchor: hash.slice(1) };
  const [path, anchor = ""] = hash.slice(2).split("#");
  return { slug: path.replace(/\/$/, ""), anchor };
};

const hash = $(Mut(location.hash));

export const route = $(() => {
  void hash.value;
  return read();
});

export function startRouter() {
  // Links from the old single-page site (#control-flow-match) still land on their section
  const legacy = location.hash && !location.hash.startsWith("#/") ? findLegacyAnchor(location.hash.slice(1)) : null;
  if (legacy) history.replaceState(null, "", legacy);
  hash.value = location.hash;
  window.addEventListener("hashchange", () => (hash.value = location.hash));
}
