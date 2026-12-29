/**
 * What a person has to look at: names, alt text and languages that are there,
 * so no rule can call them wrong, and that often don't help the people who
 * depend on them. "Click here" says nothing in a list of links; ten buttons
 * called "Delete" can't be told apart by ear.
 *
 * These are questions, not errors: `check()` gives them only when it is asked
 * to (`review: true`), marked `review`, and they never have to be fixed. An
 * `@fia-allow` comment with a reason answers one.
 */

import type { CheckProblem } from "./analyzer";
import { present, type Place } from "./event-rules";
import type { Cascade } from "./cascade";
import { fixed, hidden, rolesOf, type Names } from "./names";
import { alternatives, type PropValue, type RenderElement } from "./render-tree";
import { current } from "./selectors";
import { together } from "./structure";
import type { Finding } from "./tree-rules";

/** The codes that ask a person to look, rather than report a mistake. */
export const REVIEW: ReadonlySet<CheckProblem["code"]> = new Set(["W276", "W277", "W278", "W279", "W280", "W281", "W282", "W283", "W284", "W285", "W286", "W287", "W288", "W289"]);

const plain = (s: string): string => s.replace(/\s+/g, " ").trim();
/** Words to compare: no case, accents or punctuation. */
const simple = (s: string): string => plain(s.replace(/[^\p{L}\p{N}\p{M}\s]/gu, " ")).toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

/** Link texts that say nothing about where the link goes, in the languages Fia's users write most. */
const VAGUE = new Set([
  "here", "click here", "click", "press here", "tap here", "this", "this link", "this page", "link", "more", "read more", "learn more", "see more", "view more", "show more", "find out more", "more info", "more information", "info", "details", "more details", "see details", "view details", "read on", "continue reading",
  "εδώ", "κλικ εδώ", "πατήστε εδώ", "περισσότερα", "διαβάστε περισσότερα", "δείτε περισσότερα", "μάθετε περισσότερα", "λεπτομέρειες",
  "hier", "hier klicken", "klicken sie hier", "mehr", "mehr erfahren", "mehr lesen", "weiterlesen", "mehr infos", "lees meer", "klik hier", "meer informatie",
  "ici", "cliquez ici", "en savoir plus", "lire la suite", "voir plus",
  "aquí", "haz clic aquí", "más", "más información", "leer más", "ver más", "saber más", "aqui", "clique aqui", "saiba mais", "leia mais", "ver mais",
  "qui", "clicca qui", "scopri di più", "leggi di più", "leggi tutto",
].map(simple));

/** The controls people look for by name, in a list of them or by voice. */
const CONTROLS = new Set(["button", "link", "checkbox", "switch", "textbox", "searchbox", "combobox", "spinbutton", "slider", "menuitem", "tab"]);
const LONGEST_ALT = 150;
const FIELDS = new Set(["html:input", "html:select", "html:textarea"]);
/** Names that say what kind of thing it is, which its role says already. */
const EMPTY_NAMES = new Set(["label", "field", "input", "text", "textbox", "text field", "button", "btn", "icon", "image", "link", "select", "dropdown", "checkbox", "value"]);
/** Titles every page could have. */
const VAGUE_TITLES = new Set(["home", "home page", "homepage", "index", "untitled", "untitled document", "document", "page", "new page", "title", "page title", "website", "my website", "site", "app", "my app", "web app", "welcome", "test", "main", "vite app", "react app", "fia app", "αρχική", "αρχική σελίδα", "startseite", "accueil", "inicio"].map(simple));
/** The classes of fonts that draw a word as an icon. */
const LIGATURES = /(?:^|\s)material-(?:icons|symbols)(?:-[\w-]+)?(?:\s|$)/;
const TRANSCRIPT = /transcript|transkript|transcripción|trascrizione|transcrição|απομαγνητοφώνηση/i;
/** What each kind of field about the person filling it in is called, and the `autocomplete` token for it. */
const PERSONAL: readonly (readonly [name: RegExp, token: string])[] = [
  [/^(?:e-?mail|email-?address)$/, "email"], [/^(?:tel|phone|telephone|mobile|phone-?number)$/, "tel"],
  [/^(?:first-?name|given-?name|fname)$/, "given-name"], [/^(?:last-?name|family-?name|surname|lname)$/, "family-name"], [/^full-?name$/, "name"],
  [/^(?:zip|zip-?code|post-?code|postal-?code)$/, "postal-code"], [/^(?:street|street-?address|address)$/, "street-address"],
  [/^(?:birthday|birth-?date|date-?of-?birth|dob)$/, "bday"], [/^(?:card-?number|cc-?number)$/, "cc-number"], [/^(?:user-?name)$/, "username"],
];
const COLOR = "(?:red|green|blue|yellow|orange|purple|pink|grey|gray|black|white)";
const THING = "(?:button|link|icon|tab|box|field|area|item|arrow|dot|row)s?";
const DO = "\\b(?:[Cc]lick|[Pp]ress|[Tt]ap|[Ss]elect|[Cc]hoose|[Uu]se|[Hh]it|[Pp]ick|[Ss]ee)\\b";
/** Instructions that take seeing the page: "press the green button", "the menu on the right", "fields in red". English only. A capital letter in between is a name: "Press Save, the green button". */
const BY_SIGHT: readonly RegExp[] = [
  new RegExp(`${DO}[^.!?A-Z]{0,30}\\b(?:${COLOR}|round|square|big|large|small) ${THING}\\b`),
  new RegExp(`${DO}[^.!?A-Z]{0,30}\\b[a-z]+ ${THING} (?:on|at|to) the (?:right|left|top|bottom)\\b`),
  new RegExp(`\\b(?:fields?|items?|rows?|errors?|marked|shown|highlighted|those) in ${COLOR}\\b`, "i"),
];
/** What people type at the start of a line for a list: a sign, or a number. */
const BULLET = /^\s*(?:([•·▪◦‣●○■–—*-])|\d{1,2}[.)])\s+\S/;
/** Elements that only hold text: there is nothing to do at one. */
const PLAIN_TEXT = new Set(["p", "span", "h1", "h2", "h3", "h4", "h5", "h6", "li", "strong", "em", "b", "i", "small", "td", "th", "dt", "dd", "label", "blockquote", "figcaption", "div", "img"]);

const ASKS: Readonly<Record<string, string>> = { email: "an email address", tel: "a phone number", "given-name": "a first name", "family-name": "a last name", name: "a name", "postal-code": "a postal code", "street-address": "an address", bday: "a date of birth", "cc-number": "a card number", username: "a user name" };

/** Whether a form has a part the source doesn't fix. */
const varies = (form: string): boolean => form.includes("\u0001");
const quote = (s: string): string => JSON.stringify(plain(s));

/** Languages by the script they are written in. One that isn't here isn't checked. */
const WRITTEN: readonly (readonly [script: string, languages: string])[] = [
  ["Latin", "en de fr es it pt nl sv da no nb nn fi is pl cs sk hu ro hr sl lt lv et tr vi id ms sq eu ca gl cy ga mt af sw"],
  ["Greek", "el"], ["Cyrillic", "ru uk bg mk be"], ["Arabic", "ar fa ur ps"], ["Hebrew", "he yi"], ["Devanagari", "hi mr ne"], ["Thai", "th"],
  ["Hangul", "ko"], ["Han", "zh ja ko"], ["Hiragana", "ja"], ["Katakana", "ja"], ["Georgian", "ka"], ["Armenian", "hy"], ["Bengali", "bn"], ["Tamil", "ta"],
];
/** Scripts one language is written in, for a fix. */
const ONLY: Readonly<Record<string, string>> = { Greek: "el", Thai: "th", Hangul: "ko", Hiragana: "ja", Katakana: "ja", Georgian: "ka", Armenian: "hy", Bengali: "bn", Tamil: "ta" };
/** A word in each script but Latin: names and code in Latin letters are at home in every language. */
const FOREIGN = WRITTEN.filter(([script]) => script !== "Latin").map(([script]) => ({ script, word: new RegExp(`\\p{Script=${script}}{${/^(?:Han|Hiragana|Katakana|Hangul)$/.test(script) ? 2 : 3},}`, "u") }));
const primary = (lang: string): string => lang.trim().toLowerCase().split("-")[0]!;

/** The part of `text` that isn't in the script of `lang`, with its script. */
function foreign(text: string, lang: string): { readonly script: string; readonly word: string } | undefined {
  const scripts = WRITTEN.filter(([, languages]) => languages.split(" ").includes(primary(lang))).map(([script]) => script);
  if (scripts.length === 0) return undefined;
  for (const { script, word } of FOREIGN) {
    const hit = scripts.includes(script) ? null : word.exec(text);
    if (hit !== null) return { script, word: hit[0] };
  }
  return undefined;
}

/** A window on a desk. */
const WIDE = { width: 1280, height: 800, dark: false } as const;
const isTag = (el: RenderElement, ...tags: readonly string[]): boolean => tags.some((t) => el.tag === `html:${t}`);
const cut = (s: string): string => quote(plain(s).length > 60 ? `${plain(s).slice(0, 57)}...` : s);
/** Whether a prop's value is written right there, not passed in. */
const written = (p: PropValue | undefined): boolean => p !== undefined && /^(?:\w+\s*:\s*)?["'`]/.test(p.node.getText(p.file.file));

/** Ask about the elements of one tree. `pageLang` is the language of the project's pages, when they have one. */
export function review(places: readonly Place[], names: Names, css: Cascade, pageLang: string | undefined, found: Finding[]): void {
  const placeOf = new Map(places.map((p) => [p.el, p]));
  const seen = places.filter((p) => hidden(p.el) !== true && !p.ancestors.some((a) => a.tag === "html:template" || hidden(a) === true));
  const add = (code: Finding["code"], el: RenderElement, message: Finding["message"], more: Partial<Finding> = {}): void => { found.push({ code, at: el, with: undefined, message, ...more }); };

  /** The loop a place is in that renders it more than once. */
  const loopOf = (place: Place): Place["guards"][number]["node"] | undefined => place.guards.findLast((g) => g.node.kind === "repeat" && g.node.single !== true)?.node;
  /** Whether something around it, for each round of the loop, has a name of its own that screen readers say on the way in. */
  const inNamedGroup = (place: Place, loop: unknown): boolean => place.ancestors.some((a) => {
    const around = placeOf.get(a);
    if (around?.guards.some((g) => g.node === loop) !== true || (!isTag(a, "section", "article", "form", "fieldset") && !rolesOf(a).some((r) => r === "group" || r === "region" || r === "radiogroup" || r === "dialog"))) return false;
    const { forms } = names.name(a);
    return forms === undefined || forms.length > 1 || varies(forms[0]!);
  });

  /** The elements next to one, in the document's order, itself included. */
  const beside = Map.groupBy(seen, (p) => p.ancestors[0]);
  /** The one text an element shows, when the source fixes it. */
  const textOf = (el: RenderElement): string | undefined => {
    const forms = el.children.length === 0 && el.text === undefined && !el.attrs.has("textcontent") ? undefined : names.visible(el).forms;
    return forms?.length === 1 && !varies(forms[0]!) && plain(forms[0]!) !== "" ? forms[0] : undefined;
  };
  /** Where the words are, when the component has them itself: the place to change, wherever it is used. */
  const ownWords = (el: RenderElement): Partial<Finding> => (written(el.attrs.get("aria-label")) || written(el.text) || written(el.attrs.get("title")) ? { spot: { node: el.call, file: el.file, inHandler: true } } : {});

  const frames: { readonly place: Place; readonly name: string; readonly to: string }[] = [];
  const radios = new Set<string>();
  const lists = new Set<RenderElement | undefined>();
  const links: { readonly place: Place; readonly name: string; readonly to: string }[] = [];
  const images: { readonly place: Place; readonly alt: string; readonly src: string }[] = [];
  for (const place of seen) {
    language(place);
    if (place.el.tag === "html:img" && !place.el.attrs.has("role")) image(place);
    else control(place);
    if (!place.el.tag.startsWith("html:")) continue;
    ligature(place);
    if (isTag(place.el, "iframe")) frame(place);
    media(place);
    looksLike(place);
    group(place);
    if (FIELDS.has(place.el.tag)) field(place);
    bySight(place);
    stop(place);
    if (isTag(place.el, "title")) title(place.el);
  }

  /** W276, W277 and W278: what a control is called. */
  function control(place: Place): void {
    const { el } = place;
    const [role, ...others] = rolesOf(el);
    if (role === undefined || others.length > 0 || !CONTROLS.has(role)) return;
    const { some, forms } = names.name(el);
    if (some === false || forms === undefined) return;
    const said = forms.filter((f) => !varies(f) && plain(f) !== "");
    const symbol = said.find((f) => !/[\p{L}\p{N}]/u.test(f) || /^[xX]$/.test(plain(f)));
    if (symbol !== undefined) {
      add("W278", el, (say) => `${say(el)} is called ${quote(symbol)}. Screen readers say what the symbol is ("multiplication sign" for ×) or skip it, and people who use voice control have no word to say. Does it say what it does? If not, add ariaLabel: "Close". (WCAG 2.4.6)`, role === "button" || role === "link" ? { attr: "aria-label" } : {});
      return;
    }
    const empty = said.find((f) => EMPTY_NAMES.has(simple(f)));
    if (empty !== undefined) {
      add("W278", el, (say) => `${say(el)} is called ${quote(empty)}, which says what kind of thing it is, as its role does already. Should it say what it is for? For example, "Search the shop". (WCAG 2.4.6)`);
      return;
    }
    const vague = role === "link" && !el.attrs.has("aria-describedby") ? said.find((f) => VAGUE.has(simple(f))) : undefined;
    if (vague !== undefined) {
      add("W276", el, (say) => `${say(el)} says only ${quote(vague)}. People who go through a page's links hear them without the text around them. Does it say where it goes? If not, put that in the link: "Read the 2026 report". (WCAG 2.4.4)`);
      return;
    }
    const [name, ...more] = forms;
    if (name === undefined || more.length > 0 || varies(name) || plain(name) === "" || el.attrs.has("aria-describedby")) return;
    const loop = loopOf(place);
    if (loop !== undefined) {
      if (!inNamedGroup(place, loop)) add("W277", el, (say) => `${say(el)} is called ${quote(name)} for every item of a list, so by ear, or by voice, one can't be told from the next. Should the name say which item it is for? For example, ariaLabel: \`${plain(name)} \${item.name}\`. (WCAG 2.4.6)`, ownWords(el));
      return;
    }
    const to = role === "link" ? fixed(el, "href") : undefined;
    if (to === undefined) return;
    const named = links.filter((l) => l.name === simple(name));
    const other = named.some((l) => l.to === to) ? undefined : named.find((l) => together(l.place, place) === true);
    if (other !== undefined) add("W277", el, (say) => `${say(el)} is called ${quote(name)}, as ${say(other.place.el)} is, and they go to different places: ${quote(to)} and ${quote(other.to)}. Should their names tell them apart? (WCAG 2.4.4)`, { with: other.place.el });
    links.push({ place, name: simple(name), to });
  }

  /** W277: frames with one title and different pages in them. */
  function frame(place: Place): void {
    const name = fixed(place.el, "title");
    const to = fixed(place.el, "src");
    if (name === undefined || to === undefined || plain(name) === "") return;
    const other = frames.find((f) => f.name === simple(name) && f.to !== to && together(f.place, place) === true);
    if (other !== undefined) add("W277", place.el, (say) => `${say(place.el)} has the title ${quote(name)}, as ${say(other.place.el)} has, and they hold different pages: ${quote(to)} and ${quote(other.to)}. Should their titles tell them apart? (WCAG 4.1.2)`, { with: other.place.el });
    frames.push({ place, name: simple(name), to });
  }

  /** W278: a word an icon font draws as an icon, which screen readers read. */
  function ligature({ el, ancestors }: Place): void {
    const word = LIGATURES.test(fixed(el, "class") ?? "") ? textOf(el) : undefined;
    if (word === undefined || !/^[a-z0-9]+(?:_[a-z0-9]+)*$/.test(plain(word))) return;
    // A button with an ariaLabel is read as that alone
    if ([el, ...ancestors].some((a) => a.attrs.has("aria-label") || a.attrs.has("aria-labelledby"))) return;
    add("W278", el, (say) => `${say(el)} draws an icon with the word ${quote(word)}, and screen readers read the word. Is that what it should say? If not, hide it with ariaHidden: true, and give what it is in a name: ariaLabel: "Delete". (WCAG 1.1.1)`);
  }

  /** W281: pictures, sound and video whose alternative isn't in sight. */
  function media(place: Place): void {
    const { el, ancestors } = place;
    if (el.open) return;
    if (isTag(el, "canvas")) {
      if (["aria-label", "aria-labelledby", "title", "role"].some((a) => el.attrs.has(a)) || el.children.length > 0 || ancestors.some((a) => isTag(a, "figure") || rolesOf(a).includes("img"))) return;
      add("W281", el, (say) => `${say(el)} says nothing about what is drawn in it. Does it show something people need? If so, add role: "img" and an ariaLabel that says it, or put the same in a table or text. If it is decoration, add ariaHidden: true. (WCAG 1.1.1)`);
    } else if (isTag(el, "audio")) {
      if (present(el, "controls") !== true || seen.some((p) => TRANSCRIPT.test((names.visible(p.el).forms ?? []).join(" ")))) return;
      add("W281", el, (say) => `${say(el)} plays sound, and nothing here is called a transcript. If people speak in it, is there a text of what they say? Put it on the page, or link to it: a("/episode-1.txt", "Transcript"). (WCAG 1.2.1)`);
    } else if (isTag(el, "track")) {
      const kind = fixed(el, "kind") ?? (el.attrs.has("kind") ? undefined : "subtitles");
      if ((kind !== "captions" && kind !== "subtitles") || el.attrs.has("srclang")) return;
      add("W281", el, (say) => `${say(el)} doesn't say which language its ${kind} are in, so players can't offer them to the people who read it. Which is it? For example, srclang: "en". (WCAG 1.2.2)`);
    } else if (isTag(el, "video") && present(el, "muted") === true && present(el, "controls") === true && place.known) {
      if (place.inside.some((p) => isTag(p.el, "track"))) return;
      add("W281", el, (say) => `${say(el)} starts muted, but its controls turn the sound on, and it has no captions. Does it have sound that matters? If so, add track({ kind: "captions", src: "/talk.en.vtt", srclang: "en" }). (WCAG 1.2.2)`);
    }
  }

  /** W282: text that looks like a heading, a list or paragraphs, and is none to a screen reader. */
  function looksLike(place: Place): void {
    const { el, ancestors } = place;
    const around = ancestors[0];
    const within = beside.get(around) ?? [];
    if (isTag(el, "br")) {
      const list = around?.children ?? [];
      const at = list.indexOf(el);
      const [before, next] = [list[at - 1], list[at + 1]];
      if (at === -1 || next?.kind !== "element" || !isTag(next, "br") || (before?.kind === "element" && isTag(before, "br")) || isTag(around!, "address", "pre")) return;
      add("W282", el, (say) => `${say(el)} is one of several in a row, which look like a new paragraph and aren't one to a screen reader. Are these paragraphs? If so, use a p() for each, and CSS margins for the space. (WCAG 1.3.1)`);
      return;
    }
    if (!isTag(el, "p", "div", "span") || el.attrs.has("role") || ancestors.some((a) => isTag(a, "li", "label", "legend", "th", "td", "caption", "summary", "figcaption", "blockquote", "code", "pre") || rolesOf(a).some((r) => r === "heading" || CONTROLS.has(r)))) return;
    const mark = (p: Place | undefined): string | undefined => {
      if (p === undefined || p.el.tag !== el.tag || p.el.children.length > 0) return undefined;
      const hit = (names.visible(p.el).forms ?? []).map((f) => BULLET.exec(f.replaceAll(/[\u0001\u0002]/g, ""))).find((m) => m !== null);
      return hit === undefined || hit === null ? undefined : hit[1] ?? "1.";
    };
    const sign = isTag(el, "span") || lists.has(around) ? undefined : mark(place);
    if (sign !== undefined) {
      const next = within[within.indexOf(place) + 1];
      if (loopOf(place) !== undefined || (next !== undefined && mark(next) === sign && together(place, next) === true)) {
        lists.add(around);
        add("W282", el, (say) => `${say(el)} starts with a bullet or a number, as the ones next to it do, so it looks like a list and isn't one to a screen reader, which would say how many items there are. Is it a list? If so, use ul() or ol(), with an li() for each. (WCAG 1.3.1)`);
        return;
      }
    }
    const text = el.children.length === 0 ? textOf(el) : undefined;
    if (text === undefined || plain(text).length > 80 || /[.,:;!?…]$/.test(plain(text)) || !/\p{L}{3}/u.test(text) || css.bold(place, WIDE) !== true || (css.fontSize(place, WIDE) ?? 0) < 20) return;
    const next = within[within.indexOf(place) + 1];
    if (next === undefined || together(place, next) !== true) return;
    add("W282", el, (say) => `${say(el)} shows ${cut(text)} large and bold, with more below it, and isn't a heading to a screen reader, whose users move through a page by its headings. Is it one? If so, use h2(), or the level that fits. (WCAG 1.3.1)`);
  }

  /** W283: choices that belong together, with nothing that says what they are for. */
  function group(place: Place): void {
    const { el, ancestors } = place;
    if (isTag(el, "fieldset")) {
      // fieldset({ disabled }) only turns a form off
      if (el.open || !place.known || el.attrs.has("disabled") || el.attrs.has("role") || names.name(el).some !== false) return;
      add("W283", el, (say) => `${say(el)} has no legend(), so nothing says what its fields are about. Do they need one question that covers them? If so, put it first in it: legend("Which plan?"). If it only draws a border, use a div(). (WCAG 1.3.1)`);
      return;
    }
    if (!isTag(el, "input") || fixed(el, "type")?.toLowerCase() !== "radio") return;
    const name = names.keyOf(el, "name");
    if (name === undefined || radios.has(name) || ancestors.some((a) => a.open || rolesOf(a).some((r) => r === "radiogroup" || r === "group"))) return;
    if (loopOf(place) === undefined && !seen.some((p) => p !== place && isTag(p.el, "input") && names.keyOf(p.el, "name") === name)) return;
    radios.add(name);
    add("W283", el, (say) => `${say(el)} is one of several choices, and nothing around them says what they choose: people hear "Basic, radio button, 1 of 2". Is there a question they answer? If so, put them in fieldset(() => { legend("Which plan?"); ... }). (WCAG 1.3.1)`, { fromCaller: true });
  }

  /** W284 and W285: what a field's label says, and what the field says itself. */
  function field(place: Place): void {
    const { el, ancestors } = place;
    const type = fixed(el, "type")?.toLowerCase() ?? (el.attrs.has("type") ? undefined : "text");
    if (el.open || type === undefined || ["hidden", "submit", "reset", "button", "image"].includes(type)) return;
    const labels = names.labelsOf(place).filter((l) => seen.includes(l));
    const [first, second] = labels;
    if (first !== undefined && second !== undefined && together(first, second) === true) {
      add("W284", el, (say) => `${say(el)} has two labels: ${say(first.el)} and ${say(second.el)}. Some screen readers read only one. Can one say it all, with the rest in a hint that ariaDescribedBy points at? (WCAG 3.3.2)`, { with: second.el });
      return;
    }
    const label = first !== undefined ? textOf(first.el) : undefined;
    const name = fixed(el, "aria-label");
    if (label !== undefined && name !== undefined && simple(label) !== "" && !simple(name).includes(simple(label))) {
      add("W284", el, (say) => `${say(el)} has the label ${quote(label)}, but its ariaLabel makes screen readers say ${quote(name)} instead, and people who say what they see to a computer don't reach it. Should it only have the label? (WCAG 2.5.3)`, { hints: [{ kind: "drop", attr: "aria-label", why: "so its label is its name" }] });
      return;
    }
    if (label !== undefined && /^\s*\*|\*\s*$|\(required\)/i.test(label) && !el.attrs.has("required") && !el.attrs.has("aria-required")) {
      add("W284", el, (say) => `The label ${quote(label)} says that ${say(el)} has to be filled in, and the field doesn't, so screen readers don't either. Must it be? If so, add required: true, or ariaRequired: true if you check it yourself. (WCAG 3.3.2)`, { hints: [{ kind: "tell", attr: "required", value: "true" }] });
      return;
    }
    if (el.attrs.has("autocomplete") || !isTag(el, "input") || present(el, "readonly") !== false || present(el, "disabled") !== false || ancestors.some((a) => isTag(a, "form") && a.attrs.has("autocomplete"))) return;
    const called = [fixed(el, "name"), fixed(el, "id")].map((n) => n?.replace(/([a-z])([A-Z])/g, "$1-$2").replaceAll("_", "-").toLowerCase());
    const token = type === "email" || type === "tel" ? type : type === "text" ? PERSONAL.find(([n]) => called.some((c) => c !== undefined && n.test(c)))?.[1] : undefined;
    if (token === undefined) return;
    add("W285", el, (say) => `${say(el)} asks for ${ASKS[token] ?? "something about a person"}, and doesn't tell browsers so. Is it about the person who fills it in? If so, add autocomplete: "${token}": it saves typing, and lets tools show a symbol people know. (WCAG 1.3.5)`, { hints: [{ kind: "tell", attr: "autocomplete", value: JSON.stringify(token) }] });
  }

  /** W286: instructions that take seeing the page. */
  function bySight({ el }: Place): void {
    const text = el.children.every((c) => c.kind !== "element") ? textOf(el) : undefined;
    const hit = text === undefined ? undefined : BY_SIGHT.map((r) => r.exec(text)?.[0]).find((h) => h !== undefined);
    if (hit !== undefined) add("W286", el, (say) => `${say(el)} says ${cut(hit)}, which takes seeing the color, the shape or the place. Does it also say what the thing is called? If not, add its name: "Press Save, the green button on the right". (WCAG 1.3.3)`, ownWords(el));
  }

  /** W287: a stop for the Tab key where there is nothing to do. */
  function stop(place: Place): void {
    const { el, ancestors } = place;
    const acts = (e: RenderElement): boolean => e.onclick !== undefined || e.native.length > 0 || [...e.attrs.keys()].some((a) => a.startsWith("on"));
    if (el.open || fixed(el, "tabindex") !== "0" || !PLAIN_TEXT.has(el.tag.slice(5)) || ["role", "contenteditable", "aria-describedby", "title", "popover"].some((a) => el.attrs.has(a)) || [el, ...ancestors].some(acts)) return;
    if (place.inside.length > 0 || css.of(place, "overflow-x", WIDE).is !== "none" || css.of(place, "overflow-y", WIDE).is !== "none") return;
    add("W287", el, (say) => `${say(el)} is a stop for the Tab key, and there is nothing to do there. Screen readers read text without that, and people who use a keyboard have to press Tab once more to get past it. Is something missing, such as a handler? If not, remove tabIndex. (WCAG 2.4.3)`, { hints: [{ kind: "drop", attr: "tabindex" }] });
  }

  /** W289: a title that doesn't say which page it is. */
  function title(el: RenderElement): void {
    const text = textOf(el);
    if (text === undefined || !VAGUE_TITLES.has(simple(text))) return;
    add("W289", el, (say) => `${say(el)} is ${quote(text)}, which every site could have. People with many tabs, and screen reader users, know a page by its title. Should it say the page and the site? For example, "Prices | Acme". (WCAG 2.4.2)`);
  }

  /** W280: alt text that is there, and may not say what the image shows. */
  function image(place: Place): void {
    const { el } = place;
    const alt = fixed(el, "alt");
    if (alt === undefined || plain(alt) === "") return;
    const ask = (why: string, more: Partial<Finding> = {}): void => { add("W280", el, (say) => `${say(el)} has alt: ${quote(alt.length > 60 ? `${alt.slice(0, 57)}...` : alt)}${why} (WCAG 1.1.1)`, more); };
    const src = el.attrs.get("src");
    const from = fixed(el, "src");
    if (loopOf(place) !== undefined && src !== undefined && from === undefined) return ask(" for every image of a list. Does it say what each one shows? If not, take it from the item: alt: item.description. If the images are decoration, use alt: \"\".");
    if (/^(?:an? |the )?(?:image|picture|graphic|icon|img)(?: (?:of|showing|that shows))\b/i.test(plain(alt))) return ask(". Screen readers say that it is an image themselves. Start with what it shows.");
    if (plain(alt).length > LONGEST_ALT) return ask(`, ${plain(alt).length} characters, which screen readers read in one go. Could it say the point in a sentence, with the rest in the text of the page?`);
    if (from === undefined) return;
    const other = images.find((i) => i.alt === simple(alt) && i.src !== from && together(i.place, place) === true);
    if (other !== undefined) ask(`, as another image has: ${quote(from)} and ${quote(other.src)}. Do both show the same?`, { with: other.place.el });
    images.push({ place, alt: simple(alt), src: from });
  }

  /** W279: words in another language than the page's, by the letters they are written in. */
  function language({ el, ancestors }: Place): void {
    if (/^html:(?:script|style|code|title|meta|link)$/.test(el.tag) || ancestors.some((a) => a.tag === "html:code")) return;
    const own = [el, ...ancestors].find((a) => a.attrs.has("lang"));
    if (own === undefined && [el, ...ancestors].some((a) => a.open)) return;
    const lang = own !== undefined ? fixed(own, "lang") : pageLang;
    if (lang === undefined) return;
    const texts = [el.text, ...["alt", "aria-label", "title", "placeholder"].map((a) => el.attrs.get(a))].flatMap((p) => (p === undefined ? [] : alternatives(current(p.value)).flatMap((v) => (v.k === "lit" && typeof v.v === "string" ? [v.v] : []))));
    for (const text of texts) {
      const hit = foreign(text, lang);
      if (hit === undefined) continue;
      const to = ONLY[hit.script];
      add("W279", el, (say) => `${say(el)} says ${quote(text.length > 60 ? `${text.slice(0, 57)}...` : text)}, with ${hit.script} letters, on a page in "${lang}". Screen readers read it with the voice of that language. Is it in another one? If so, say which: lang: "${to ?? "..."}". A name can stay as it is. (WCAG 3.1.2)`, { fromCaller: own === undefined, ...(to !== undefined ? { hints: [{ kind: el.attrs.has("lang") ? "set" : "tell", attr: "lang", value: JSON.stringify(to) }] } : {}) });
      return;
    }
  }
}
