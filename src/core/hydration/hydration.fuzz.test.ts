/**
 * Property test: hydrating server HTML gives the DOM a client render gives.
 *
 * A random tree of elements, text (static, signal-bound, per list item),
 * `Show`, `Match`, `Each` and `fragment()` is rendered with `renderToString`,
 * then hydrated with the same component. Checks:
 *
 * - with the same state on both sides: no W108, the HTML is unchanged and
 *   every server node is still there (adopted, not rebuilt)
 * - with different client state (a mismatch): the hydrated DOM equals a
 *   fresh client render all the same
 * - after random state edits, the hydrated DOM keeps matching a fresh client
 *   render driven by the same signals
 * - after unmounting nothing stays subscribed
 */

import { describe, expect, test } from "bun:test";
import { $, batch, Mut, type WritableSignal } from "../reactivity/reactivity";
import { Each, Match, Show } from "../control/control";
import { fragment } from "../context/context";
import { setDiagnoseHook } from "../errors";
import { b, div, li, p, section, span, ul } from "../elements/elements";
import { hydrate, mount } from "../mount";
import { renderToString } from "../server/server";
import { checkProperty, shrinkArray, trackLeaks, type Rng } from "../../testing/mod";

type TextSpec = { static: string } | { signal: number } | { item: true };

type Spec =
  | { k: "el"; tag: "div" | "section" | "ul"; props: Props; kids: Spec[] }
  | { k: "text"; tag: "span" | "p" | "b" | "li"; text: TextSpec }
  | { k: "show"; on: number; then: Spec[]; else: Spec[] | null }
  | { k: "match"; on: number; yes: Spec[]; no: Spec[] }
  | { k: "each"; list: number; item: Spec[] }
  | { k: "frag"; kids: Spec[] };

/** An element's props: each refers to a state slot, or is left out. */
interface Props {
  /** `title` is passed only while this bool is true when the element renders (not reactive) */
  title: number | null;
  /** `class` bound to this text signal */
  cls: number | null;
  /** `hidden` bound to this bool signal */
  hide: number | null;
}

interface State {
  bools: boolean[];
  texts: string[];
  lists: string[][];
}

type Edit =
  | { t: "bool"; i: number; v: boolean }
  | { t: "text"; i: number; v: string }
  | { t: "list"; i: number; v: string[] };

interface Case {
  tree: Spec[];
  server: State;
  /** Edits applied to the client's state before hydrating (a mismatch), if any */
  drift: Edit[];
  edits: Edit[];
}

const WORDS = ["", " ", "a", "b", "hello", "x y"];
const KEYS = ["k1", "k2", "k3", "k4", "k5"];
const N = 3;

function genText(r: Rng, inItem: boolean): TextSpec {
  return r.weighted<() => TextSpec>([
    [3, () => ({ static: r.pick(WORDS) })],
    [3, () => ({ signal: r.int(N) })],
    [inItem ? 3 : 0, () => ({ item: true })],
  ])();
}

function genSpecs(r: Rng, depth: number, inItem: boolean): Spec[] {
  const count = depth <= 0 ? r.int(2) : r.int(4);
  return Array.from({ length: count }, (): Spec => {
    const leaf = depth <= 0;
    return r.weighted<() => Spec>([
      [4, () => ({ k: "text", tag: r.pick(["span", "p", "b", "li"] as const), text: genText(r, inItem) })],
      [leaf ? 0 : 3, () => ({ k: "el", tag: r.pick(["div", "section", "ul"] as const), props: genProps(r), kids: genSpecs(r, depth - 1, inItem) })],
      [leaf ? 0 : 2, () => ({ k: "show", on: r.int(N), then: genSpecs(r, depth - 1, inItem), else: r.bool() ? genSpecs(r, depth - 1, inItem) : null })],
      [leaf ? 0 : 1, () => ({ k: "match", on: r.int(N), yes: genSpecs(r, depth - 1, inItem), no: genSpecs(r, depth - 1, inItem) })],
      [leaf ? 0 : 2, () => ({ k: "each", list: r.int(N), item: genSpecs(r, depth - 1, true) })],
      [leaf ? 0 : 1, () => ({ k: "frag", kids: genSpecs(r, depth - 1, inItem) })],
    ])();
  });
}

const slot = (r: Rng): number | null => (r.bool(0.4) ? r.int(N) : null);
const genProps = (r: Rng): Props => ({ title: slot(r), cls: slot(r), hide: slot(r) });

const genList = (r: Rng): string[] => r.shuffle(r.subset(KEYS));

function genState(r: Rng): State {
  return {
    bools: Array.from({ length: N }, () => r.bool()),
    texts: Array.from({ length: N }, () => r.pick(WORDS)),
    lists: Array.from({ length: N }, () => genList(r)),
  };
}

function genEdit(r: Rng): Edit {
  return r.weighted<() => Edit>([
    [2, () => ({ t: "bool", i: r.int(N), v: r.bool() })],
    [2, () => ({ t: "text", i: r.int(N), v: r.pick(WORDS) })],
    [2, () => ({ t: "list", i: r.int(N), v: genList(r) })],
  ])();
}

function genCase(r: Rng): Case {
  return {
    tree: genSpecs(r, 3, false),
    server: genState(r),
    drift: r.bool(0.3) ? Array.from({ length: r.range(1, 3) }, () => genEdit(r)) : [],
    edits: Array.from({ length: r.int(8) }, () => genEdit(r)),
  };
}

/** The state as signals the component reads. */
interface Live {
  bools: WritableSignal<boolean>[];
  texts: WritableSignal<string>[];
  lists: { list: string[] }[];
}

function live(s: State): Live {
  return {
    bools: s.bools.map((v) => $(Mut(v))),
    texts: s.texts.map((v) => $(Mut(v))),
    lists: s.lists.map((v) => $({ list: v }, "list")),
  };
}

function apply(l: Live, e: Edit): void {
  if (e.t === "bool") l.bools[e.i]!.value = e.v;
  else if (e.t === "text") l.texts[e.i]!.value = e.v;
  else l.lists[e.i]!.list = e.v;
}

const TEXT = { span, p, b, li };

function build(specs: readonly Spec[], l: Live, item: string): void {
  for (const s of specs) {
    switch (s.k) {
      case "text": {
        const t = s.text;
        const el = TEXT[s.tag];
        if ("static" in t) el(t.static);
        else if ("signal" in t) el(l.texts[t.signal]!);
        else el(item);
        break;
      }
      case "el": {
        const { title, cls, hide } = s.props;
        const props: { title?: string; class?: WritableSignal<string>; hidden?: WritableSignal<boolean> } = {};
        if (title !== null && l.bools[title]!.peek()) props.title = "t";
        if (cls !== null) props.class = l.texts[cls]!;
        if (hide !== null) props.hidden = l.bools[hide]!;
        const kids = (): void => build(s.kids, l, item);
        if (s.tag === "div") div(props, kids);
        else if (s.tag === "section") section(props, kids);
        else ul(props, kids);
        break;
      }
      case "show": {
        const on = l.bools[s.on]!;
        const otherwise = s.else;
        if (otherwise === null) Show(() => on.value, () => build(s.then, l, item));
        else Show(() => on.value, { then: () => build(s.then, l, item), else: () => build(otherwise, l, item) });
        break;
      }
      case "match": {
        const on = l.bools[s.on]!;
        Match(() => on.value, { true: () => build(s.yes, l, item), false: () => build(s.no, l, item) });
        break;
      }
      case "each": {
        const list = l.lists[s.list]!;
        Each(() => list.list, (key) => build(s.item, l, key));
        break;
      }
      case "frag":
        fragment(() => build(s.kids, l, item));
        break;
    }
  }
}

function nodes(root: Node): Node[] {
  const out: Node[] = [];
  const walk = (n: Node): void => {
    for (let c = n.firstChild; c !== null; c = c.nextSibling) {
      out.push(c);
      walk(c);
    }
  };
  walk(root);
  return out;
}

/** `root`'s content with each element's attributes sorted: their order means nothing. */
function canonical(root: Node): string {
  let out = "";
  for (let n = root.firstChild; n !== null; n = n.nextSibling) {
    if (n.nodeType === 1) {
      const el = n as Element;
      const attrs = Array.from(el.attributes).map((a) => ` ${a.name}="${a.value}"`).sort().join("");
      out += `<${el.localName}${attrs}>${canonical(el)}</${el.localName}>`;
    } else if (n.nodeType === 3) out += JSON.stringify((n as Text).data);
    else if (n.nodeType === 8) out += `<!--${(n as Comment).data}-->`;
  }
  return out;
}

function check(c: Case): void {
  const app = (l: Live) => (): HTMLElement => div(() => build(c.tree, l, ""));
  const rendered = renderToString(app(live(c.server)));
  if (!rendered.ok) throw new Error(rendered.error.message);
  const html = rendered.value;

  const host = document.createElement("main");
  host.innerHTML = html;
  document.body.appendChild(host);
  const reference = document.createElement("main");
  document.body.appendChild(reference);
  const before = nodes(host);

  const client = live(c.server);
  batch(() => c.drift.forEach((e) => apply(client, e)));
  const leaks = trackLeaks();
  const warnings: unknown[] = [];
  const prev = setDiagnoseHook((code, subject) => {
    if (code === "W108") warnings.push(subject);
  });
  let unhydrate: () => void;
  try {
    unhydrate = hydrate(app(client), host);
  } finally {
    setDiagnoseHook(prev);
  }
  const unmount = mount(app(client), reference);
  expect(canonical(host)).toBe(canonical(reference));

  if (c.drift.length === 0) {
    expect(warnings).toEqual([]);
    expect(host.innerHTML).toBe(html);
    const after = nodes(host);
    expect(after.length).toBe(before.length);
    for (let i = 0; i < after.length; i++) {
      if (after[i] !== before[i]) throw new Error(`server node ${i} was replaced`);
    }
  }

  c.edits.forEach((e, i) => {
    apply(client, e);
    if (canonical(host) !== canonical(reference)) {
      throw new Error(`after edit ${i} ${JSON.stringify(e)}:\n  hydrated:  ${canonical(host)}\n  reference: ${canonical(reference)}`);
    }
  });

  unhydrate();
  unmount();
  leaks.expectNone();
}

function* shrinkSpecs(specs: Spec[]): Generator<Spec[]> {
  yield* shrinkArray(specs, function* (s): Generator<Spec> {
    switch (s.k) {
      case "el":
        yield* s.kids;
        if (s.props.title !== null || s.props.cls !== null || s.props.hide !== null) yield { ...s, props: { title: null, cls: null, hide: null } };
        for (const kids of shrinkSpecs(s.kids)) yield { ...s, kids };
        break;
      case "frag":
        yield* s.kids;
        for (const kids of shrinkSpecs(s.kids)) yield { ...s, kids };
        break;
      case "show":
        yield* s.then;
        if (s.else !== null) yield { ...s, else: null };
        for (const then of shrinkSpecs(s.then)) yield { ...s, then };
        break;
      case "match":
        for (const yes of shrinkSpecs(s.yes)) yield { ...s, yes };
        for (const no of shrinkSpecs(s.no)) yield { ...s, no };
        break;
      case "each":
        for (const item of shrinkSpecs(s.item)) yield { ...s, item };
        break;
      case "text":
        if (!("static" in s.text)) yield { ...s, text: { static: "a" } };
        break;
    }
  });
}

describe("hydrate (property)", () => {
  test("hydrated DOM equals a client render and keeps the server's nodes", () => {
    checkProperty("hydration matches a client render", {
      runs: 300,
      generate: genCase,
      check,
      shrink: (c) => (function* () {
        for (const tree of shrinkSpecs(c.tree)) yield { ...c, tree };
        for (const edits of shrinkArray(c.edits)) yield { ...c, edits };
        for (const drift of shrinkArray(c.drift)) yield { ...c, drift };
      })(),
    });
  });
});
