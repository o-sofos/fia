/**
 * Hydration: render a component over the HTML the server rendered for it,
 * adopting the server's nodes instead of building new ones.
 *
 * While it runs, each element factory asks for the next server node of its
 * scope (an element's children, or the nodes between a control-flow block's
 * markers). A node of the expected tag is adopted: its props and handlers
 * are applied, and bindings find their text already there. On the first
 * node that doesn't match, the rest of that scope's server nodes are removed
 * and the client renders it fresh (W108), so adopted nodes always come
 * before new ones and the usual append and insert paths stay correct.
 */

import { diagnoseHook } from "../errors";
import {
  getCurrentExecutionContext,
  hasExecutionContext,
  setHydration,
  HTML_NS,
  type ExecutionContext,
  type Hydration,
  type HydrationCursor,
} from "../context/context";

let cursors = new WeakMap<ExecutionContext | Node, HydrationCursor>();
/** Fields the user edited before hydration, with the event that reports the edit. */
let edited: [Element, string][] = [];
/**
 * An adopted HTML element's server attributes the client hasn't set yet,
 * removed at close if still unchanged; null marks a `style` cleared for
 * the client, removed at close if the client left it empty.
 */
let serverAttrs = new WeakMap<Element, Map<string, string | null>>();

/** A cursor over `parent`'s children, or the nodes strictly between two markers. */
function over(first: Node | null, last: Node | null): HydrationCursor {
  return { next: first === null || last === null ? null : first, last, first: null, dead: false };
}

/** The cursor of the context elements are being created in, if it hydrates. */
function scope(): HydrationCursor | undefined {
  return hasExecutionContext() ? cursors.get(getCurrentExecutionContext()) : undefined;
}

function advance(c: HydrationCursor, node: Node): void {
  c.next = node === c.last ? null : node.nextSibling;
}

const isBlank = (node: Node): boolean => node.nodeType === 3 && (node as Text).data.trim() === "";
const isComment = (node: Node, data: string): boolean => node.nodeType === 8 && (node as Comment).data === data;

/**
 * The next node to adopt. Removed on the way: whitespace a template put
 * between tags (Fia renders none), and portal ranges, which the server
 * appended to their host while its children were still rendering and the
 * client renders into the host again.
 */
function peek(c: HydrationCursor): Node | null {
  let node = c.next;
  while (node !== null) {
    if (isComment(node, "Portal")) {
      let depth = 0;
      for (;;) {
        const current: Node = node;
        if (isComment(current, "Portal")) depth++;
        else if (isComment(current, "/Portal")) depth--;
        advance(c, current);
        current.parentNode?.removeChild(current);
        node = c.next;
        if (depth === 0 || node === null) break;
      }
    } else if (isBlank(node)) {
      advance(c, node);
      node.parentNode?.removeChild(node);
      node = c.next;
    } else break;
  }
  return node;
}

/**
 * Remove the scope's remaining server nodes, except scripts. Returns the
 * first one that counts as content: whitespace doesn't, nor does a
 * portal's range, which the client renders into its host again.
 */
function drop(c: HydrationCursor): Node | null {
  let node = c.next;
  let found: Node | null = null;
  let portal = 0;
  while (node !== null) {
    const next = node === c.last ? null : node.nextSibling;
    if (node.nodeType === 8) {
      const data = (node as Comment).data;
      if (data === "Portal") portal++;
      else if (data === "/Portal" && portal > 0) portal--;
      else if (portal === 0 && found === null) found = node;
    } else if (node.nodeType === 1 && (node as Element).localName === "script") {
      // A script the page loads (the app's own, or a tool's), never Fia's content
      node = next;
      continue;
    } else if (portal === 0 && found === null && !isBlank(node)) found = node;
    node.parentNode?.removeChild(node);
    node = next;
  }
  c.next = null;
  return found;
}

/** The client wanted something the server didn't render here: render the rest fresh. */
function mismatch(c: HydrationCursor, at: Node | null): void {
  if (diagnoseHook !== undefined) diagnoseHook("W108", at);
  drop(c);
  c.dead = true;
}

/** The scope is done: remove what the server rendered beyond what the client did. */
function finish(c: HydrationCursor, at: Node): void {
  if (c.dead || c.next === null) return;
  const extra = drop(c);
  if (extra !== null && diagnoseHook !== undefined) diagnoseHook("W108", at);
}

const hook: Hydration = {
  claim(tag, ns) {
    const c = scope();
    if (c === undefined || c.dead) return null;
    const node = peek(c);
    if (node !== null && node.nodeType === 1 && (node as Element).localName === tag && (node as Element).namespaceURI === ns) {
      advance(c, node);
      if (c.first === null) c.first = node;
      // A textarea's text is its default value, not children the client renders;
      // a template's children live in its inert content DocumentFragment
      if (tag === "template") {
        const content = (node as HTMLTemplateElement).content;
        const inner = over(content.firstChild, content.lastChild);
        cursors.set(node, inner);
        cursors.set(content, inner);
      } else {
        cursors.set(node, tag === "textarea" ? over(null, null) : over(node.firstChild, node.lastChild));
      }
      const el = node as Element;
      if (ns === HTML_NS && el.attributes.length > 0) {
        const attrs = new Map<string, string | null>();
        for (const attr of Array.from(el.attributes)) attrs.set(attr.name, attr.value);
        serverAttrs.set(el, attrs);
      }
      return el;
    }
    mismatch(c, node);
    return null;
  },

  close(element) {
    const c = cursors.get(element);
    if (c === undefined) return;
    cursors.delete(element);
    if (element.localName === "template") cursors.delete((element as HTMLTemplateElement).content);
    // Server attributes the client never set go, unless code changed them since
    const attrs = serverAttrs.get(element);
    if (attrs !== undefined) {
      serverAttrs.delete(element);
      for (const [name, value] of attrs) if (element.getAttribute(name) === (value ?? "")) element.removeAttribute(name);
    }
    // A children callback that replaced the element's content took the server's nodes with it
    if (c.next !== null && c.next.parentNode !== element) c.next = null;
    finish(c, element);
  },

  attr(element, name) {
    const attrs = serverAttrs.get(element);
    if (attrs === undefined || typeof attrs.get(name) !== "string") return;
    if (name === "style") {
      // A style object is applied property by property: start from empty,
      // so none of the server's properties linger (emptied, not removed, so
      // the attribute keeps its place)
      element.setAttribute(name, "");
      attrs.set(name, null);
    } else attrs.delete(name);
  },

  text(element, text) {
    const c = cursors.get(element);
    if (c === undefined || c.dead) return false;
    // A textarea's text is its default value: right or not, it's no mismatch
    if (element.localName === "textarea") return element.textContent === text;
    // Empty text is no node: whatever the server had there is dropped at close
    if (text === "") return true;
    const node = c.next;
    if (node !== null && node.nodeType === 3 && (node as Text).data === text) {
      advance(c, node);
      return true;
    }
    mismatch(c, element);
    return false;
  },

  keep(element, key) {
    if (!cursors.has(element)) return false;
    if (element.localName === "select") {
      // Changed if the server selected an option and another one is selected now
      const { options, selectedIndex } = element as HTMLSelectElement;
      const picked = options[selectedIndex];
      if (picked === undefined || picked.hasAttribute("selected") || element.querySelector("option[selected]") === null) return false;
      edited.push([element, "input"], [element, "change"]);
      return true;
    }
    const field = element as HTMLInputElement;
    if (key === "value" ? "defaultValue" in field && field.value !== field.defaultValue : field.checked !== field.defaultChecked) {
      edited.push([element, key === "value" ? "input" : "change"]);
      return true;
    }
    return false;
  },

  region(name) {
    const c = scope();
    if (c === undefined || c.dead) return null;
    const start = peek(c);
    if (start !== null && start.nodeType === 8 && (start as Comment).data === name && start !== c.last) {
      // Find the matching end marker: blocks of the same kind nest
      const close = `/${name}`;
      let depth = 0;
      let node = start.nextSibling;
      while (node !== null) {
        if (node.nodeType === 8) {
          const data = (node as Comment).data;
          if (data === name) depth++;
          else if (data === close && depth-- === 0) break;
        }
        if (node === c.last) {
          node = null;
          break;
        }
        node = node.nextSibling;
      }
      if (node !== null) {
        const end = node as Comment;
        advance(c, end);
        if (c.first === null) c.first = start;
        const inner = start.nextSibling === end ? null : start.nextSibling;
        return { start: start as Comment, end, cursor: over(inner, inner === null ? null : end.previousSibling) };
      }
    }
    mismatch(c, start);
    return null;
  },

  enter(context, cursor) {
    cursor.first = null;
    cursors.set(context, cursor);
  },

  share(context, from) {
    const c = from === undefined ? scope() : cursors.get(from);
    if (c !== undefined) cursors.set(context, c);
  },

  leave(cursor, at) {
    finish(cursor, at);
  },
};

/**
 * Run `render` with `target` as a hydrating scope: elements it creates adopt
 * `target`'s server-rendered children. Afterwards, server nodes the client
 * didn't render are removed, and fields the user typed into before the
 * script ran report their value with an `input` or `change` event.
 * @internal
 */
export function hydrateInto<T>(target: Element, render: () => T): T {
  const outer = cursors;
  const outerEdited = edited;
  const outerAttrs = serverAttrs;
  cursors = new WeakMap();
  edited = [];
  serverAttrs = new WeakMap();
  cursors.set(target, over(target.firstChild, target.lastChild));
  const prev = setHydration(hook);
  const pending = edited;
  let result: T;
  try {
    result = render();
    hook.close(target);
  } finally {
    setHydration(prev);
    cursors = outer;
    edited = outerEdited;
    serverAttrs = outerAttrs;
  }
  for (const [field, type] of pending) field.dispatchEvent(new Event(type, { bubbles: true }));
  return result;
}
