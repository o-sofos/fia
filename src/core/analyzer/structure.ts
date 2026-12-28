/**
 * The accessibility rules of `fia-analyzer` about structure: which roles and ARIA
 * attributes an element may have, what has to be around and inside it, ids and
 * what points at them, landmarks, tables, media and the page itself.
 *
 * Like the rules about names (`a11y.ts`) they are strict: what the source
 * leaves open is reported too, unless what it leaves open can't be wrong.
 */

import {
  ARIA_ATTRS, DEPRECATED_ROLES, GROUPS, LABELABLE, LANDMARKS, LANG, NOT_READ, ROLES, SHOWS_ITSELF, STANDS_ALONE, WIDGET_ROLES,
  allowedRoles, blocksZoom, cantBeNamed, contextOf, drawsNoOutline, goesNowhere, isCaptions, isSkipLink, isTransparent, ownsOf, refreshDelay, refuses, supports, targetInPage, validAutofill, type ReadAttr,
} from "../a11y/aria-data";
import { blend, hex, parseColor, ratio, type RGBA } from "../a11y/color";
import { focusable, present, type Place } from "./event-rules";
import { fixed, hidden, rolesOf, type Names } from "./names";
import { alternatives, type Frame, type Interpreter, type RenderElement, type RenderNode, type RenderOpaque, type Value } from "./render-tree";
import { current, matches, parseSelector } from "./selectors";
import { FILLER, type Hint } from "./fixes";
import type { Finding } from "./tree-rules";

/** Attributes that hold the ids of other elements. */
const REFERENCES = ["aria-labelledby", "aria-describedby", "aria-controls", "aria-owns", "aria-flowto", "aria-details", "aria-errormessage", "aria-activedescendant"];

/** Elements that take the color of the text around them, and show the background of what is behind them. */
const SEE_THROUGH = new Set(["article", "aside", "b", "blockquote", "body", "dd", "div", "dl", "dt", "em", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5", "h6", "header", "i", "label", "li", "main", "nav", "ol", "p", "section", "small", "span", "strong", "ul"]);
/** Inputs that show a caret when they have focus, with or without an outline. */
const NO_CARET = new Set(["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"]);
/** What a rule for `:focus` can show instead of an outline. */
const SHOWS_FOCUS = /(?:^|[;\s])(?:box-shadow|border|border-color|border-style|background|background-color|text-decoration)\s*:/;

const isTag = (el: RenderElement, ...tags: readonly string[]): boolean => tags.some((t) => el.tag === `html:${t}`);
const isHtml = (el: RenderElement): boolean => el.tag.startsWith("html:");
const tagOf = (el: RenderElement): string => el.tag.slice(el.tag.indexOf(":") + 1);
/** Its attributes as text; a part the source doesn't fix reads as U+0001. */
const reader = (el: RenderElement): ReadAttr => (name) => fixed(el, name) ?? (el.attrs.has(name) && present(el, name) !== false ? "\u0001" : undefined);

/** `a, b or c`. */
const list = (items: readonly string[]): string => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} or ${items[items.length - 1]}`);

/** The roles its `role` attribute may give it, with undefined for none; undefined when the source doesn't say. */
function explicitRoles(el: RenderElement): readonly (string | undefined)[] | undefined {
  const own = el.attrs.get("role");
  if (own === undefined) return el.open ? undefined : [undefined];
  const roles: (string | undefined)[] = [];
  for (const a of alternatives(current(own.value))) {
    if (a.k !== "lit") return undefined;
    roles.push(typeof a.v === "string" && a.v.trim() !== "" ? a.v.trim().toLowerCase().split(/\s+/)[0]! : undefined);
  }
  return roles;
}

/** Whether `a` had certainly left the page when `b` was created: unmounted, or removed itself or with an element around it. */
const leftBefore = (a: Place, b: Place): boolean => {
  const { gone } = b.el;
  return gone !== undefined && ((a.mounted !== undefined && gone.has(a.mounted.by)) || gone.has(a.el) || a.ancestors.some((e) => gone.has(e)));
};
/** Whether two `mount()` calls rendered them into the same element: each clears it, so only the last one's content is there. */
const replaced = (a: Place, b: Place): boolean =>
  a.mounted !== undefined && b.mounted !== undefined && !a.mounted.portal && !b.mounted.portal && a.mounted.by !== b.mounted.by && a.mounted.by.target !== undefined && a.mounted.by.target === b.mounted.by.target;

/** Whether two elements can be on the page at once: not in two branches of the same choice, nor when one leaves before the other comes. */
function together(a: Place, b: Place): boolean | undefined {
  if (leftBefore(a, b) || leftBefore(b, a) || replaced(a, b)) return false;
  if (a.guards.some((g) => b.guards.some((h) => h.node === g.node && h.branch !== g.branch))) return false;
  const only = (x: Place, y: Place): boolean => x.guards.some((g) => g.node.kind !== "repeat" && !y.guards.some((h) => h.node === g.node));
  return only(a, b) || only(b, a) ? undefined : true;
}

/** The first thing in `nodes` the source doesn't show, if any. */
function unseen(nodes: readonly RenderNode[]): RenderOpaque | undefined {
  for (const n of nodes) {
    if (n.kind === "opaque") { if (n.why !== "recursion") return n; continue; }
    if (n.kind === "detached") continue;
    const inner = n.kind === "alt" ? n.branches.map(unseen).find((x) => x !== undefined) : unseen(n.kind === "element" ? n.children : n.body);
    if (inner !== undefined) return inner;
  }
  return undefined;
}

/** Whether a text shows something, at least at times. */
const says = (v: Value | undefined): boolean => v !== undefined && alternatives(current(v)).some((a) => a.k !== "lit" || (a.v !== undefined && a.v !== null && a.v !== false && String(a.v).trim() !== ""));

/** Check the elements of one tree. `named` are the elements the rules about names already report. */
export function structure(places: readonly Place[], names: Names, interpreter: Interpreter, named: ReadonlySet<RenderElement>, found: Finding[]): void {
  const placeOf = new Map(places.map((p) => [p.el, p]));
  /** Whether the source shows everything these places render. */
  const complete = places.every((p) => p.known);
  /** Whether the app reads the part of the address after `#` itself, so `#about` may be a route. */
  let routes: boolean | undefined;
  /** What the `:focus` rules of the `style()` elements here apply to, for those that show focus some way. */
  let focusRules: readonly string[] | undefined;
  const live = places.filter((p) => !p.ancestors.some((a) => a.tag === "html:template"));
  const seen = live.filter((p) => hidden(p.el) !== true && !p.ancestors.some((a) => hidden(a) === true));
  const fromCaller = (el: RenderElement, attribute: string): boolean => {
    const p = el.attrs.get(attribute);
    return p !== undefined && interpreter.origin(p.file, p.node, el.frame).fromCaller;
  };
  const add = (code: Finding["code"], el: RenderElement, message: Finding["message"], more: Partial<Finding> = {}): void => {
    found.push({ code, at: el, with: undefined, message, ...more });
  };

  /** The roles an element has in its place; empty when the source doesn't say. */
  const rolesAt = (place: Place): readonly string[] => {
    const { el } = place;
    const own = explicitRoles(el);
    if (own === undefined) return [];
    if (own.every((r) => r !== undefined)) return own;
    if (isTag(el, "li")) {
      const around = place.ancestors[0];
      if (around !== undefined && !isTag(around, "li") && !rolesAt(placeOf.get(around)!).includes("list")) return ["generic"];
    } else if (isTag(el, "td", "th", "tr", "tbody", "thead", "tfoot")) {
      const table = place.ancestors.find((a) => isTag(a, "table"));
      if (table !== undefined && !rolesAt(placeOf.get(table)!).some((r) => r === "table" || r === "grid" || r === "treegrid")) return ["generic"];
    }
    return rolesOf(el);
  };
  const around = (place: Place): string | undefined => {
    const { el } = place;
    const outer = isTag(el, "li") ? place.ancestors[0] : isTag(el, "td", "th", "tr") ? place.ancestors.find((a) => isTag(a, "table")) : undefined;
    return outer !== undefined ? rolesAt(placeOf.get(outer)!)[0] : undefined;
  };

  for (const place of seen) {
    if (isHtml(place.el)) role(place);
    if (isHtml(place.el)) attributes(place);
    context(place);
    parts(place);
    label(place);
    link(place);
    table(place);
    media(place);
    language(place.el);
    colors(place.el);
    contrast(place);
    outline(place);
    scrolls(place);
  }
  landmarks();
  ids();
  for (const place of live) references(place);
  hiddenFocus();
  page();

  /** W236: roles an element can't have. */
  function role(place: Place): void {
    const { el } = place;
    if (!el.attrs.has("role")) return;
    const old = explicitRoles(el)?.find((r) => r !== undefined && DEPRECATED_ROLES[r] !== undefined);
    if (old !== undefined) {
      add("W236", el, (say) => `${say(el)} has role: "${old}", which ARIA has withdrawn, so screen readers may ignore it. Use ${DEPRECATED_ROLES[old] === rolesOf({ ...el, attrs: new Map([...el.attrs].filter(([a]) => a !== "role")) })[0] ? "no role: it is one already" : `role: "${DEPRECATED_ROLES[old]}"`}. (WCAG 4.1.2)`, { fromCaller: fromCaller(el, "role") });
      return;
    }
    if (explicitRoles(el)?.every((r) => r === "none" || r === "presentation") === true && focusable(el) === true) {
      add("W236", el, (say) => `${say(el)} has role: "${explicitRoles(el)![0]}", which says it means nothing, but it takes focus, so browsers ignore the role. Remove the role, or what makes it take focus. (WCAG 4.1.2)`, { fromCaller: fromCaller(el, "role") });
      return;
    }
    const allowed = allowedRoles(tagOf(el), reader(el), around(place));
    if (allowed === undefined) return;
    const bad = explicitRoles(el)?.find((r) => r !== undefined && ROLES.has(r) && !allowed.has(r));
    if (bad === undefined) return;
    add("W236", el, (say) => `${say(el)} has role: "${bad}", which <${tagOf(el)}> can't have${allowed.size > 0 ? ` (it can be ${[...allowed].join(", ")})` : ""}. The role hides what the element is and does. Remove it, or put it on a div or the element made for it. (WCAG 4.1.2)`, { fromCaller: fromCaller(el, "role") });
  }

  /** W237 and W238: names and ARIA attributes that do nothing where they are. */
  function attributes(place: Place): void {
    const { el } = place;
    const own = explicitRoles(el);
    const read = reader(el);
    const caller = fromCaller(el, "role");
    for (const name of ["aria-labelledby", "aria-label"]) {
      if (!el.attrs.has(name) || present(el, name) === false || fixed(el, name)?.trim() === "" || own === undefined) continue;
      const bad = own.find((r) => cantBeNamed(tagOf(el), r, read));
      if (bad === undefined && !own.some((r) => r === undefined && cantBeNamed(tagOf(el), r, read))) continue;
      add("W237", el, (say) => `${say(el)} has ${name}, but ${bad !== undefined ? `role "${bad}"` : `a plain <${tagOf(el)}>`} can't have a name, so screen readers may ignore it. Put the words in its text, or give it a role that has a name (role: "img", "group" or "region"). (WCAG 4.1.2)`, { fromCaller: caller, attr: name });
      break;
    }
    const roles = rolesAt(place);
    for (const [name] of el.attrs) {
      if (ARIA_ATTRS[name] === undefined || present(el, name) === false) continue;
      const why = refuses(tagOf(el), read, name);
      const bad = roles.find((r) => !r.includes("-") && !supports(r, name));
      if (why !== undefined) add("W238", el, (say) => `${say(el)} has ${name}, but <${tagOf(el)}> ${why}. Remove it. (WCAG 4.1.2)`, { attr: name, moot: true });
      else if (bad !== undefined) {
        add("W238", el, (say) => `${say(el)} has ${name}, which ${bad === "generic" ? "means nothing on an element with no role" : `role "${bad}" doesn't support`}, so screen readers ignore it. Put it on the element it describes, or give this one the role that has it. (WCAG 4.1.2)`, { fromCaller: caller, attr: name });
      } else continue;
      break;
    }
  }

  /** The places an element with `aria-owns` takes in. */
  function ownedBy(place: Place): readonly Place[] {
    return names.targets(place.el, "aria-owns").flatMap((t) => (t.place !== undefined ? [t.place] : []));
  }

  /** W239: an option outside a listbox, a tab outside a tablist. */
  function context(place: Place): void {
    const { el } = place;
    if (!el.attrs.has("role")) return;
    for (const own of explicitRoles(el) ?? []) {
      const needs = own !== undefined ? contextOf(own) : undefined;
      if (needs === undefined) continue;
      const owner = places.find((p) => p.el.attrs.has("aria-owns") && ownedBy(p).includes(place));
      let outer: readonly string[] | undefined = owner !== undefined ? rolesAt(owner) : undefined;
      if (outer === undefined) for (const a of place.ancestors) {
        const roles = rolesAt(placeOf.get(a)!);
        if (roles.length > 0 && roles.every(isTransparent)) continue;
        outer = roles;
        break;
      }
      if (outer?.some((r) => needs.includes(r)) === true) continue;
      const wrong = outer?.find((r) => !isTransparent(r));
      const where = outer === undefined ? "nothing here puts it in one" : wrong === undefined ? "the source doesn't fix the role around it" : `it is inside a ${wrong}`;
      add("W239", el, (say) => `${say(el)} has role: "${own}", which means something only directly inside ${list(needs)}; ${where}. Put it there (plain elements in between are fine), or use another element. (WCAG 1.3.1)`, {
        unproven: wrong === undefined && !place.onPage, fromCaller: outer === undefined && !place.onPage,
      });
      return;
    }
  }

  /** W240: a tablist with no tabs, a menu with a plain button in it. */
  function parts(place: Place): void {
    const { el } = place;
    if (!el.attrs.has("role") || present(el, "aria-busy") !== false) return;
    const own = explicitRoles(el)?.[0];
    const needs = own !== undefined ? ownsOf(own) : undefined;
    if (own === undefined || needs === undefined) return;
    const items: Place[] = [...ownedBy(place)];
    const collect = (nodes: readonly RenderNode[]): void => {
      for (const n of nodes) {
        if (n.kind === "alt") n.branches.forEach(collect);
        else if (n.kind === "opt" || n.kind === "repeat") collect(n.body);
        else if (n.kind === "element" && hidden(n) !== true) {
          const p = placeOf.get(n)!;
          const roles = rolesAt(p);
          if (roles.length > 0 && roles.every((r) => isTransparent(r) || GROUPS.has(r))) collect(n.children);
          else items.push(p);
        }
      }
    };
    collect(el.children);
    const fits = (p: Place): boolean => { const roles = rolesAt(p); return roles.length === 0 || roles.some((r) => needs.includes(r)); };
    const wrong = items.find((p) => !fits(p) && rolesAt(p).every((r) => WIDGET_ROLES.has(r)));
    if (wrong !== undefined) {
      add("W240", el, (say) => `${say(el)} has role: "${own}" with ${say(wrong.el)} in it, a ${rolesAt(wrong)[0]}, which screen readers don't expect there. A ${own} is made of ${list(needs)}: give it that role, or move it out. (WCAG 1.3.1)`, { with: wrong.el, hints: wrong.el.attrs.has("role") ? [] : [{ kind: "role", el: wrong.el, role: needs[0]! }] });
      return;
    }
    if (items.some(fits)) return;
    const gap = unseen(el.children);
    const open = gap !== undefined || el.escaped || el.open || el.attrs.has("innerhtml");
    add("W240", el, (say) => `${open ? "Can't prove that " : ""}${say(el)}, with role: "${own}", ${open ? "contains" : "contains no"} ${list(needs)}${open ? ": the source doesn't show what is in it" : `, so screen readers announce an empty ${own}`}. Give its items that role, or remove the role. (WCAG 1.3.1)`, { unproven: open, fromCaller: gap?.why === "param" });
  }

  /** W241: a label with nothing to label. */
  function label(place: Place): void {
    const { el } = place;
    if (!isTag(el, "label") || present(el, "for") === true) return;
    if (place.inside.some((p) => isHtml(p.el) && LABELABLE.has(tagOf(p.el)) && fixed(p.el, "type") !== "hidden")) return;
    const gap = unseen(el.children);
    const open = gap !== undefined || !place.known || present(el, "for") === undefined;
    add("W241", el, (say) => `${open ? `Can't prove that ${say(el)} labels anything: ` : `${say(el)} labels nothing: `}it has no htmlFor${open ? " for certain" : ""}, and no form control inside it. Put the control in it, or point it at one: htmlFor: "email". For text that isn't a label use span(). (WCAG 1.3.1)`, { hints: open ? [] : [{ kind: "rename", el, to: "span" }], unproven: open, fromCaller: gap?.why === "param" || fromCaller(el, "for") });
  }

  /** W242: links that go nowhere. */
  function link(place: Place): void {
    const { el } = place;
    const href = el.attrs.get("href");
    if (!isTag(el, "a") || href === undefined || !rolesAt(place).includes("link")) return;
    const why = alternatives(current(href.value)).map((a) => (a.k === "lit" && typeof a.v === "string" ? goesNowhere(a.v) : undefined)).find((w) => w !== undefined);
    if (why === undefined) { inPage(place, href); return; }
    add("W242", el, (say) => `${say(el)} has ${why}. Screen readers announce a link, and people expect to go somewhere: give it a real address ("#top" for the top of the page), or use button() for an action. (WCAG 4.1.2)`, { hints: [{ kind: "set", attr: "href", value: '"#top"', placeholder: "#top", title: "Give it an address" }], fromCaller: fromCaller(el, "href") });
  }

  /** W242: a link to a part of the page that isn't there. */
  function inPage(place: Place, href: { readonly value: Value }): void {
    const { el } = place;
    // Only a whole page shows every id; and a click handler may do something else
    if (!place.onPage || !complete || [el, ...place.ancestors].some((e) => e.onclick !== undefined || e.attrs.has("onclick") || e.native.length > 0)) return;
    const ids = alternatives(current(href.value)).map((a) => (a.k === "lit" && typeof a.v === "string" ? targetInPage(a.v) : undefined));
    const missing = ids.find((id) => id !== undefined && !live.some((p) => mayHaveId(p.el, id)));
    if (missing === undefined || (routes ??= [...interpreter.files.values()].some((f) => /\bhashchange\b|\bpopstate\b|\blocation\.hash\b|\bnavigation\b\s*\./.test(f.source)))) return;
    add("W242", el, (say) => `${say(el)} goes to "#${missing}", but nothing on the page has that id, so following it does nothing. Give the part it goes to id: "${missing}"${isSkipLink(`#${missing}`) && place.inside.length === 0 && /\bskip\b/i.test(names.name(el).forms?.[0] ?? "") ? `: main({ id: "${missing}" }, ...)` : ""}. (WCAG 2.4.1)`);
  }
  /** Whether an element may have this id: a part the source doesn't fix may be anything. */
  function mayHaveId(el: RenderElement, id: string): boolean {
    if (el.open || el.escaped || el.attrs.has("innerhtml")) return true;
    if ([el.attrs.get("id"), isTag(el, "a") ? el.attrs.get("name") : undefined].some((p) => mayBe(p?.value, id))) return true;
    const key = names.keyOf(el, "id");
    if (key === undefined || !key.includes("\u0001")) return false;
    return new RegExp(`^${key.split(/\u0001[^\u0002]*\u0002/).map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`, "s").test(id);
  }

  /** W213: header cells say something, and a title isn't a row of data. */
  function cells(place: Place, own: readonly Place[]): void {
    for (const p of own) {
      if (!isTag(p.el, "th") || !rolesAt(p).every((r) => r === "columnheader" || r === "rowheader") || p.inside.some((i) => focusable(i.el) !== false) || names.name(p.el).some !== false) continue;
      add("W213", p.el, (say) => `${say(p.el)} is a header cell with nothing in it, so screen readers announce a column or row with no name. Say what it is for (th("Actions")), or use td() for a corner that heads nothing. (WCAG 1.3.1)`, { hints: [{ kind: "rename", el: p.el, to: "td", drop: "scope" }] });
    }
    const rows = own.filter((p) => isTag(p.el, "tr"));
    const cellsOf = (row: Place): readonly Place[] => own.filter((p) => isTag(p.el, "td", "th") && p.ancestors.find((a) => isTag(a, "tr")) === row.el);
    const [first] = rows;
    if (first === undefined || first.guards.length > place.guards.length || !first.known || own.some((p) => isTag(p.el, "caption"))) return;
    const [title, more] = cellsOf(first);
    if (title === undefined || more !== undefined || !isTag(title.el, "td") || !(Number(fixed(title.el, "colspan")) > 1) || names.visible(title.el).some !== true || !rows.slice(1).some((r) => cellsOf(r).length > 1)) return;
    add("W213", title.el, (say) => `${say(title.el)} is the title of the table, written as a cell across its first row, so screen readers read it as data and the table has no name. Use caption("...") first in table(). (WCAG 1.3.1)`, { with: place.el });
  }

  /** W213: data tables have header cells. */
  function table(place: Place): void {
    const { el } = place;
    if (!isTag(el, "table") || rolesAt(place).some(isTransparent)) return;
    const own = place.inside.filter((p) => p.ancestors.find((a) => isTag(a, "table")) === el);
    cells(place, own);
    if (!own.some((p) => isTag(p.el, "td"))) return;
    if (own.some((p) => isTag(p.el, "th") || rolesOf(p.el).some((r) => r === "columnheader" || r === "rowheader"))) return;
    const gap = unseen(el.children);
    add("W213", el, (say) => `${place.known ? `${say(el)} has data cells but no header cells` : `Can't prove that ${say(el)} has header cells`}, so screen readers can't say which column or row a cell belongs to. Use th({ scope: "col" }, "Name") for headers, or role: "presentation" if the table only lays things out. (WCAG 1.3.1)`, { unproven: !place.known, fromCaller: gap?.why === "param" });
  }

  /** W225: videos with sound have captions. */
  function media(place: Place): void {
    const { el } = place;
    if (!isTag(el, "video") || present(el, "muted") === true) return;
    if (place.inside.some((p) => isTag(p.el, "track") && isCaptions(fixed(p.el, "kind") ?? (p.el.attrs.has("kind") ? "captions" : undefined)))) return;
    const gap = unseen(el.children);
    const open = !place.known || present(el, "muted") === undefined;
    add("W225", el, (say) => `${open ? `Can't prove that ${say(el)} has captions` : `${say(el)} has no captions`}, so people who can't hear it miss what is said. Add track({ kind: "captions", src: "talk.vtt", srclang: "en", label: "English" }) inside it, or muted: true if it has no sound that matters. (WCAG 1.2.2)`, { hints: [{ kind: "child", el, name: "track", args: '{ kind: "captions", src: "captions.vtt", srclang: "en", label: "English" }', placeholder: "captions.vtt" }], unproven: open, fromCaller: gap?.why === "param" });
  }

  /** W207, W208 and W230: values with a vocabulary of their own; W227 and W228: `meta` that takes control away. */
  function language(el: RenderElement): void {
    const lang = fixed(el, "lang")?.trim();
    if (lang !== undefined && !LANG.test(lang) && (lang !== "" || isTag(el, "html"))) {
      add(isTag(el, "html") ? "W207" : "W208", el, (say) => `${say(el)} has lang: "${lang}", which isn't a language tag, so screen readers may read it with the wrong voice. Use one such as "en", "en-GB" or "pt-BR". (WCAG ${isTag(el, "html") ? "3.1.1" : "3.1.2"})`, { fromCaller: fromCaller(el, "lang") });
    }
    const autofill = isTag(el, "input", "select", "textarea") ? fixed(el, "autocomplete") : undefined;
    if (autofill !== undefined && !validAutofill(autofill)) {
      add("W230", el, (say) => `${say(el)} has autocomplete: "${autofill}", which browsers and assistive technology don't know, so they can't fill it in. Use a token such as "email", "name", "street-address", "tel" or "one-time-code", with "shipping" or "billing" before it if needed. (WCAG 1.3.5)`, { hints: [autofillFor(fixed(el, "type")), { kind: "drop", attr: "autocomplete" }], fromCaller: fromCaller(el, "autocomplete") });
    }
    const content = isTag(el, "meta") ? fixed(el, "content") : undefined;
    if (content === undefined) return;
    if (fixed(el, "name")?.toLowerCase() === "viewport") {
      const blocks = blocksZoom(content);
      if (blocks !== undefined) add("W227", el, (say) => `${say(el)} stops people from zooming (${blocks}). Let them zoom to at least 200%: content: "width=device-width, initial-scale=1". (WCAG 1.4.4)`);
    }
    if ((fixed(el, "http-equiv") ?? fixed(el, "httpequiv"))?.toLowerCase() === "refresh") {
      const seconds = refreshDelay(content);
      if (seconds !== undefined) add("W228", el, (say) => `${say(el)} refreshes or redirects the page after ${seconds} seconds, which may not leave people time to finish reading. Redirect on the server, or let people choose when to move on. (WCAG 2.2.1)`);
    }
  }

  /** W222: rules in `style()` that hide focus. Most are in CSS files, which the audit checks. */
  function colors(el: RenderElement): void {
    const css = isTag(el, "style") ? current(el.text?.value ?? { k: "?" }) : undefined;
    if (css?.k === "lit" && typeof css.v === "string") {
      for (const [, selector, body] of css.v.matchAll(/([^{}]*:focus(?!-within)[^{}]*)\{([^{}]*)\}/g)) {
        if (/:not\(:focus-visible\)/.test(selector!) || !/(?:^|[;\s])outline(?:-style|-width)?\s*:\s*(?:none|0(?:px)?)\s*(?:;|!|$)/.test(body!)) continue;
        if (SHOWS_FOCUS.test(body!)) continue;
        add("W222", el, () => `The rule "${selector!.trim().replace(/\s+/g, " ")}" removes the focus outline and puts nothing in its place, so people who use a keyboard can't see where they are. Keep the outline, or give :focus-visible another one. (WCAG 2.4.7)`);
        break;
      }
    }
  }

  /** The `style` an element is given, by property: undefined when the source doesn't show it, or it isn't an object. */
  function styleOf(el: RenderElement): ReadonlyMap<string, { readonly value: Value }> | undefined {
    const style = el.attrs.get("style")?.value;
    if (style === undefined) return el.open || el.escaped ? undefined : new Map();
    return style.k === "obj" && !style.open && !el.escaped ? style.props : undefined;
  }

  /** What a CSS property of an element may be, as text; an unknown part reads as "". */
  function written(style: ReadonlyMap<string, { readonly value: Value }>, name: string): readonly string[] {
    const p = style.get(name);
    return p === undefined ? [] : alternatives(current(p.value)).map((a) => (a.k === "lit" && (typeof a.v === "string" || typeof a.v === "number") ? String(a.v) : ""));
  }

  /**
   * The colors an element's text or background may be: its own, or those of
   * the nearest element around it with one, when nothing in between says it
   * changes them. `from`: the element that has them.
   */
  function colorsOf(place: Place, names: readonly string[]): { readonly from: RenderElement; readonly each: readonly (RGBA | undefined)[] } | undefined {
    for (const el of [place.el, ...place.ancestors]) {
      const style = styleOf(el);
      if (style === undefined || ["opacity", "filter", "mixBlendMode", "backgroundImage"].some((n) => style.has(n))) return undefined;
      const name = names.find((n) => style.has(n));
      if (name !== undefined) return { from: el, each: written(style, name).map(parseColor) };
      // Its own colors may come from the browser, or from CSS for its class
      if (!isHtml(el) || !SEE_THROUGH.has(tagOf(el)) || el.attrs.has("class") || el.attrs.has("id")) return undefined;
      if (names.includes("backgroundColor") && written(style, "position").some((p) => p !== "static" && p !== "relative")) return undefined;
    }
    return undefined;
  }

  /** W224: text the source itself shows is hard to read. Most colors are in CSS files, which the audit checks. */
  function contrast(place: Place): void {
    const { el } = place;
    if (!isHtml(el) || !(says(el.text?.value) || says(el.attrs.get("textcontent")?.value)) || present(el, "disabled") !== false) return;
    const own = styleOf(el);
    const text = colorsOf(place, ["color"]);
    const behind = colorsOf(place, ["backgroundColor", "background"]);
    // Two colors that both change may never meet
    if (own === undefined || text === undefined || behind === undefined || (text.each.length > 1 && behind.each.length > 1)) return;
    const size = written(own, "fontSize").map((s) => Number(/^([\d.]+)(?:px)?$/.exec(s)?.[1] ?? Number.NaN));
    const weight = written(own, "fontWeight").map((w) => (w === "normal" ? 400 : Number(w)));
    // Large text needs 3:1, and its size may come from CSS
    const small = size.length > 0 && size.every((s) => s < 18.66 || (s < 24 && weight.length > 0 && weight.every((w) => w < 700)));
    const min = small ? 4.5 : 3;
    let worst: { readonly r: number; readonly top: RGBA; readonly under: RGBA } | undefined;
    for (const top of text.each) for (const under of behind.each) {
      if (top === undefined || under === undefined || under[3] < 1) continue;
      const shown = blend(top, under);
      const r = ratio(shown, under);
      if (r < min && (worst === undefined || r < worst.r)) worst = { r, top: shown, under };
    }
    if (worst === undefined) return;
    const { r, top, under } = worst;
    const other = behind.from !== el ? behind.from : text.from !== el ? text.from : undefined;
    const times = text.each.length > 1 || behind.each.length > 1 ? " at times" : "";
    add("W224", el, (say) => `${say(el)} shows ${hex(top)} on ${hex(under)}${times}${other === undefined ? "" : `, the ${other === behind.from ? "background" : "color"} of ${say(other)}`}, a contrast of ${r.toFixed(2)}:1. Text needs at least 4.5:1, or 3:1 when it is large. Darken the text or lighten the background, or the reverse. (WCAG 1.4.3)`, {
      with: other, unproven: other !== undefined, hints: text.from === el && text.each.length === 1 ? [{ kind: "color", value: readable(top, under) }] : [],
    });
  }

  /** W222: a control whose own `style` hides the focus outline. */
  function outline(place: Place): void {
    const { el } = place;
    if (!isHtml(el) || focusable(el) !== true || fixed(el, "tabindex")?.startsWith("-") === true) return;
    if (isTag(el, "textarea") || (isTag(el, "input") && !NO_CARET.has(fixed(el, "type")?.toLowerCase() ?? "text"))) return; // the caret shows it
    const style = styleOf(el);
    if (style === undefined) return;
    const name = ["outline", "outlineStyle", "outlineWidth"].find((n) => { const each = written(style, n); return each.length > 0 && each.every(drawsNoOutline); });
    if (name === undefined || style.has("boxShadow") || ["onfocus", "onfocusin"].some((h) => el.attrs.has(h)) || el.native.length > 0) return;
    focusRules ??= live.flatMap((p) => {
      const css = isTag(p.el, "style") ? current(p.el.text?.value ?? { k: "?" }) : undefined;
      if (css?.k !== "lit" || typeof css.v !== "string") return [];
      return [...css.v.matchAll(/([^{}]*:focus(?!-within)[^{}]*)\{([^{}]*)\}/g)].filter(([, , body]) => SHOWS_FOCUS.test(body!)).map(([, selector]) => selector!.replace(/:focus(?:-visible)?/g, "").trim() || "*");
    });
    if (focusRules.some((s) => { const selector = parseSelector(s); return selector === undefined || matches(el, place.ancestors, selector, place.onPage) !== false; })) return;
    const value = JSON.stringify(written(style, name)[0]);
    add("W222", el, (say) => `${say(el)} has ${name}: ${value} in its style, which also beats the outline a :focus-visible rule in your CSS gives it, so people who use a keyboard may not see where they are. Remove it, or hide the outline in CSS and give :focus-visible another one. (WCAG 2.4.7)`, { unproven: true, hints: [{ kind: "unstyle", property: name }] });
  }

  /** W252: a box that scrolls, with nothing in it a keyboard can get to. */
  function scrolls(place: Place): void {
    const { el } = place;
    if (!isHtml(el) || isTag(el, "body", "html", "textarea", "select", "iframe") || focusable(el) !== false || !place.known) return;
    const style = styleOf(el);
    if (style === undefined || !["overflow", "overflowY"].some((n) => { const each = written(style, n); return each.length > 0 && each.every((v) => /\b(?:auto|scroll)$/.test(v)); })) return;
    if (!["height", "maxHeight", "blockSize", "maxBlockSize"].some((n) => written(style, n).some((v) => v !== "" && v !== "auto" && v !== "none"))) return;
    if (place.inside.some((p) => focusable(p.el) !== false) || !(place.inside.length > 0 || says(el.text?.value) || says(el.attrs.get("textcontent")?.value))) return;
    add("W252", el, (say) => `Can't prove that a keyboard can scroll ${say(el)}: nothing in it takes focus, and not every browser lets people get to a box that scrolls. Let it take focus and give it a name: tabIndex: 0, role: "group", ariaLabel: "Order history". (WCAG 2.1.1)`, { unproven: true });
  }

  /** The landmark an element always is; undefined when it isn't one for certain. */
  function landmark(place: Place): string | undefined {
    const { el } = place;
    if (el.attrs.has("role") || el.open) {
      const own = explicitRoles(el);
      const [only] = own ?? [];
      if (own?.length !== 1) return undefined;
      if (only !== undefined) return LANDMARKS.has(only) && (only !== "form" && only !== "region" || names.name(el).some === true) ? only : undefined;
    }
    const within = (...tags: readonly string[]): boolean => place.ancestors.some((a) => isTag(a, ...tags));
    switch (el.tag) {
      case "html:main": return "main";
      case "html:nav": return "navigation";
      case "html:search": return "search";
      case "html:aside": return !within("article", "section") || names.name(el).some === true ? "complementary" : undefined;
      case "html:section": return names.name(el).some === true ? "region" : undefined;
      case "html:form": return names.name(el).some === true ? "form" : undefined;
      case "html:header": case "html:footer": return within("article", "aside", "main", "nav", "section") ? undefined : el.tag === "html:header" ? "banner" : "contentinfo";
      default: return undefined;
    }
  }

  /** W243: two landmarks of a kind have names that differ. */
  function landmarks(): void {
    const before: { readonly place: Place; readonly kind: string; readonly name: string }[] = [];
    for (const place of seen) {
      const kind = landmark(place);
      if (kind === undefined) continue;
      const { some, forms } = names.name(place.el);
      if (some === undefined || forms?.length !== 1) continue;
      const name = forms[0]!.trim().toLowerCase();
      const twin = before.find((b) => b.kind === kind && b.name === name && together(b.place, place) === true);
      if (twin === undefined) { before.push({ place, kind, name }); continue; }
      const shown = name === "" ? "with no name" : name.includes("\u0001") ? "with the same name" : `named "${name}"`;
      add("W243", place.el, (say) => `${say(place.el)} and ${say(twin.place.el)} are both ${kind} landmarks ${shown}, so people who jump between landmarks can't tell them apart. ${["main", "banner", "contentinfo"].includes(kind) ? "Keep one per page." : 'Name each one: ariaLabel: "Main", ariaLabel: "Breadcrumb".'} (WCAG 1.3.1)`, { with: twin.place.el });
    }
  }

  /** Whether the content of an element may be in a landmark, or stands on its own; `intro`: it comes before the main content. */
  function settlesPlace(place: Place, intro: boolean): boolean {
    const { el } = place;
    if (el.open || el.escaped || landmark(place) !== undefined) return true;
    const own = explicitRoles(el);
    if (own === undefined) return true;
    // A role it has at times, or a name the source leaves open, may make it one
    if (own.some((r) => (r === undefined ? own.length > 1 && LANDMARKS.has(rolesOf(el)[0] ?? "") : LANDMARKS.has(r) && (r !== "form" && r !== "region" || names.name(el).some !== false)))) return true;
    if (isTag(el, "aside", "section", "form") && names.name(el).some !== false) return true;
    if (rolesAt(place).some((r) => STANDS_ALONE.has(r)) || present(el, "popover") !== false) return true;
    if (present(el, "aria-live") !== false && fixed(el, "aria-live") !== "off") return true;
    const href = isTag(el, "a") ? el.attrs.get("href")?.value : undefined;
    return intro && href !== undefined && alternatives(current(href)).some((a) => a.k !== "lit" || (typeof a.v === "string" && isSkipLink(a.v)));
  }

  /** Whether an element shows people something by itself, apart from the elements in it. */
  function showsSomething(el: RenderElement): boolean {
    if (isTag(el, "input")) return !mayBe(el.attrs.get("type")?.value, "hidden");
    if (isTag(el, "img")) return says(el.attrs.get("alt")?.value);
    if (isTag(el, "audio")) return present(el, "controls") === true;
    if (isHtml(el) && SHOWS_ITSELF.has(tagOf(el))) return true;
    return says(el.text?.value) || says(el.attrs.get("textcontent")?.value) || (fixed(el, "role") === "img" && names.name(el).some === true);
  }

  /** W250: content that is certainly outside every landmark of a page that has a `main`. */
  function strays(page: Place): void {
    const mains = page.inside.filter((p) => landmark(p) === "main");
    if (mains.length === 0) return; // W231 says so
    const order = new Map(page.inside.map((p, i) => [p.el, i]));
    const [first, last] = [order.get(mains[0]!.el)!, order.get(mains[mains.length - 1]!.el)!];
    /** The component calls that also render something with a place of its own, or that the source doesn't show. */
    const mixed = new Set<Frame>();
    const settled = (frame: Frame | undefined): "both" => {
      for (let f = frame; f !== undefined; f = f.parent) mixed.add(f);
      return "both";
    };
    const outside: { readonly el: RenderElement; readonly parent: RenderElement }[] = [];
    /** What the children of an element are: nothing to read, only content outside landmarks, or that and a place where content may be. */
    const inside = (parent: RenderElement, own: boolean): "nothing" | "outside" | "both" => {
      const parts: (readonly [el: RenderElement | undefined, what: "nothing" | "outside" | "both"])[] = [];
      const go = (nodes: readonly RenderNode[]): void => {
        for (const n of nodes) {
          if (n.kind === "alt") n.branches.forEach(go);
          else if (n.kind === "opt" || n.kind === "repeat") go(n.body);
          else if (n.kind === "opaque") parts.push([undefined, settled(n.frame)]);
          else if (n.kind === "element") parts.push([n, visit(n)]);
        }
      };
      go(parent.children);
      if (parent !== page.el && !parts.some(([, what]) => what === "both")) return own || parts.some(([, what]) => what === "outside") ? "outside" : "nothing";
      for (const [el, what] of parts) if (el !== undefined && what === "outside") outside.push({ el, parent });
      return settled(parent === page.el ? undefined : parent.frame);
    };
    const visit = (el: RenderElement): "nothing" | "outside" | "both" => {
      if ((isHtml(el) && NOT_READ.has(tagOf(el))) || hidden(el) === true || present(el, "inert") === true) return "nothing";
      if (settlesPlace(placeOf.get(el)!, order.get(el)! < first) || el.attrs.has("innerhtml") || el.attrs.has("outerhtml")) return settled(el.frame);
      return inside(el, showsSomething(el));
    };
    inside(page.el, false);
    const has = (kind: string): boolean => page.inside.some((p) => landmark(p) === kind);
    for (const { el, parent } of outside) {
      const at = order.get(el)!;
      const start = at < first;
      // Reported at the component call in the body that renders it: a fix there takes all it renders along
      const own = new Set<Frame>();
      for (let f = page.el.frame; f !== undefined; f = f.parent) own.add(f);
      let call: Frame | undefined;
      for (let f = el.frame; f !== undefined && !own.has(f); f = f.parent) call = f;
      const hints: Hint[] = [];
      if ((parent === page.el || isTag(parent, "div")) && (call === undefined || !mixed.has(call)) && (start || at > last)) {
        const box = start ? "header" : "footer";
        if (!has(start ? "banner" : "contentinfo")) hints.push({ kind: "wrap", in: box });
        hints.push({ kind: "into", el: (start ? mains[0]! : mains[mains.length - 1]!).el, end: !start });
      }
      add("W250", el, (say) => `${say(el)} is outside every landmark, so people who move from landmark to landmark can miss it. Put it in main(), or in the header(), nav(), aside() or footer() it belongs to. (WCAG 1.3.1)`, { with: page.el, hints });
    }
  }

  /** W214: ids are unique. */
  function ids(): void {
    const byId = Map.groupBy(live.filter((p) => names.keyOf(p.el, "id")?.trim()), (p) => names.keyOf(p.el, "id")!);
    for (const [id, all] of byId) {
      const dynamic = id.includes("\u0001");
      const shown = dynamic ? "the same id" : `id: "${id}"`;
      all.forEach((place, i) => {
        const { el } = place;
        const twin = all.slice(0, i).find((p) => together(p, place) !== false);
        if (twin !== undefined) {
          add("W214", el, (say) => `${say(el)} has ${shown} ${dynamic ? `as ${say(twin.el)}` : `, which ${say(twin.el)} has too`}. Labels and ARIA references reach only the first one. Make ids unique, for example with a parameter of the component. (WCAG 4.1.2)`.replace(" ,", ","), { with: twin.el, hints: dynamic ? [] : [{ kind: "set", attr: "id", value: `"${id}-2"`, placeholder: `${id}-2` }], unproven: together(twin, place) === undefined });
        } else if (!dynamic && place.guards.some((g) => g.node.kind === "repeat" && g.node.single !== true)) {
          add("W214", el, (say) => `${say(el)} has ${shown}, and a list renders it once per item, so several elements get the same id. Labels and ARIA references reach only the first one. Make it part of the item: id: \`${id}-\${item.id}\`. (WCAG 4.1.2)`, { unproven: true, hints: [{ kind: "drop", attr: "id" }] });
        }
      });
    }
  }

  /** W217: what points at an element points at one that is there. */
  function references(place: Place): void {
    const { el } = place;
    const shape = (key: string): string => key.replace(/\u0001[^\u0002]*\u0002/g, "*");
    for (const name of isTag(el, "label") ? ["for", ...REFERENCES] : isTag(el, "td", "th") ? ["headers", ...REFERENCES] : REFERENCES) {
      const p = el.attrs.get(name);
      if (name === "headers") { headers(place); continue; }
      if (p === undefined || present(el, name) === false || (name === "aria-labelledby" && named.has(el))) continue;
      const values = alternatives(current(p.value));
      const literal = values.every((v) => v.k === "lit");
      const missing = literal
        ? values.flatMap((v) => (v.k === "lit" && typeof v.v === "string" ? v.v.split(/\s+/).filter(Boolean) : [])).find((id) => !live.some((q) => names.keyOf(q.el, "id") === id || mayBe(q.el.attrs.get("id")?.value, id)))
        // An id made from state (the active option) can only be compared by its fixed parts
        : names.targets(el, name).find((t) => t.place === undefined && !live.some((q) => { const id = names.keyOf(q.el, "id"); return id !== undefined && id.includes("\u0001") && (shape(id) === shape(t.id) || shape(t.id) === "*"); }))?.id;
      if (missing === undefined) continue;
      const shown = missing.includes("\u0001") ? "the id it is given" : `id: "${missing}"`;
      const prop = name === "for" ? "htmlFor" : name;
      add("W217", el, (say) => `${say(el)} has ${prop}, but nothing rendered here has ${shown}. Point it at an element on the page, or render that element. (WCAG 1.3.1)`, { unproven: !complete || !place.onPage, fromCaller: !place.onPage, attr: name });
    }
  }

  /** W217: the `headers` of a cell are other cells of its table. */
  function headers(place: Place): void {
    const { el } = place;
    const value = el.attrs.get("headers")?.value;
    const around = place.ancestors.find((a) => isTag(a, "table"));
    const table = around !== undefined ? placeOf.get(around) : undefined;
    if (value === undefined || table?.known !== true || present(el, "headers") === false) return;
    const cells = table.inside.filter((p) => p.el !== el && isTag(p.el, "td", "th"));
    const missing = alternatives(current(value)).flatMap((v) => (v.k === "lit" && typeof v.v === "string" ? v.v.split(/\s+/).filter(Boolean) : [])).find((id) => !cells.some((p) => mayHaveId(p.el, id)));
    if (missing === undefined) return;
    add("W217", el, (say) => `${say(el)} has headers: "${missing}", but no other cell of its table has that id, so screen readers can't say what heads it. Give the header cell id: "${missing}", or remove headers: th({ scope: "col" }, ...) is enough in most tables. (WCAG 1.3.1)`, { fromCaller: fromCaller(el, "headers"), attr: "headers" });
  }

  /** W218: what is hidden from screen readers can't take focus. */
  function hiddenFocus(): void {
    for (const place of live) {
      const { el } = place;
      const path = [el, ...place.ancestors];
      const veil = path.find((e) => e.attrs.has("aria-hidden") && hiddenByAria(e) !== false);
      if (veil === undefined || path.some((e) => present(e, "inert") !== false || present(e, "hidden") === true)) continue;
      if (focusable(el) !== true || fixed(el, "tabindex")?.startsWith("-") === true) continue;
      const always = hiddenByAria(veil) === true;
      add("W218", el, (say) => `${say(el)} can take keyboard focus ${always ? "" : "even while it "}${always ? "but is" : "is"} hidden from screen readers by the ariaHidden of ${veil === el ? "its own" : say(veil)}, so people land on something nobody announces. ${always ? "Remove ariaHidden, or take it out of the tab order (tabIndex: -1)" : "Hide the region with inert or hidden instead: both also stop focus"}. (WCAG 4.1.2)`, { with: veil === el ? undefined : veil, ...(veil === el ? { attr: "aria-hidden" } : {}), unproven: !always, fromCaller: fromCaller(veil, "aria-hidden") });
    }
  }

  /** W209, W231, W234 and W250: what a page needs, when the source renders the page itself. */
  function page(): void {
    for (const place of live) {
      const { el } = place;
      if (isTag(el, "head")) {
        const titles = place.inside.filter((p) => isTag(p.el, "title"));
        if (titles.length === 0 && ![...interpreter.files.values()].some((f) => f.setsTitle)) {
          add("W209", el, (say) => `${place.known ? `${say(el)} has no title()` : `Can't prove that ${say(el)} has a title()`}, so people can't tell this page from their other tabs, and screen readers have nothing to announce when it opens. Add title("What the page is about"). (WCAG 2.4.2)`, { hints: [{ kind: "child", el, name: "title", args: JSON.stringify(FILLER.page), placeholder: FILLER.page }], unproven: !place.known });
        }
      }
      if (!isTag(el, "body")) continue;
      const why = place.known ? "" : "Can't prove it: some of the page isn't in the source. ";
      if (!place.inside.some((p) => landmark(p) === "main" || rolesAt(p).includes("main"))) {
        add("W231", el, (say) => `${say(el)} has no main() in it, so people who use a keyboard or screen reader can't jump to the content. ${why}Put the page's content in main(() => ...). (WCAG 2.4.1)`, { hints: [{ kind: "around", name: "main" }], unproven: !place.known });
      }
      strays(place);
      const top = (p: Place): boolean => (isTag(p.el, "h1") && rolesOf(p.el).includes("heading")) || (rolesOf(p.el).includes("heading") && fixed(p.el, "aria-level") === "1");
      if (!place.inside.some(top)) {
        add("W234", el, (say) => `${say(el)} has no h1() in it, so the page has no heading that says what it is about. ${why}Add one h1() for its main content. (WCAG 1.3.1)`, { hints: [{ kind: "child", el: place.inside.find((p) => isTag(p.el, "main"))?.el ?? el, name: "h1", args: JSON.stringify(FILLER.page), placeholder: FILLER.page }], unproven: !place.known });
      }
    }
  }
}

const mayBe = (v: Value | undefined, text: string): boolean => v !== undefined && alternatives(current(v)).some((a) => a.k === "lit" && a.v === text);

/** A color as close to `top` as stands out on `under` by 4.5:1. */
function readable(top: RGBA, under: RGBA): string {
  // On a color in the middle only one of black and white is far enough
  const end: RGBA = ratio([0, 0, 0, 1], under) >= ratio([255, 255, 255, 1], under) ? [0, 0, 0, 1] : [255, 255, 255, 1];
  for (let step = 1; step < 20; step++) {
    const mixed = blend([end[0], end[1], end[2], step / 20], top);
    if (ratio(mixed, under) >= 4.6) return hex(mixed);
  }
  return hex(end);
}

/** The `autocomplete` token an input's type suggests. */
function autofillFor(type: string | undefined): Hint {
  const token = type === "email" || type === "tel" || type === "url" ? type : type === "password" ? "current-password" : "name";
  return { kind: "set", attr: "autocomplete", value: `"${token}"`, placeholder: token };
}

/** Whether `aria-hidden` hides it: undefined when it depends. */
function hiddenByAria(el: RenderElement): boolean | undefined {
  const v = el.attrs.get("aria-hidden");
  if (v === undefined) return false;
  const on = alternatives(current(v.value)).map((a) => (a.k === "lit" ? String(a.v) === "true" : undefined));
  return on.every((x) => x === true) ? true : on.every((x) => x === false) ? false : undefined;
}
