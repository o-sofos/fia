import { $, $e, Mut, button, code, div, pre, span, textarea, type WritableSignal } from "fia";
import { tokenize } from "../lib/highlight";
import { visibleCode } from "../lib/markdown";
import { scrollBox } from "./scroll-box";

const LANG_LABEL: Record<string, string> = {
  ts: "TypeScript",
  typescript: "TypeScript",
  js: "JavaScript",
  bash: "Terminal",
  sh: "Terminal",
  html: "HTML",
  json: "JSON",
  text: "Text",
};

/** Copies `text` (or what the getter returns at click time) */
export function CopyButton(text: string | (() => string), label = "Copy") {
  const copied = $(Mut(false));
  return button({
    type: "button",
    class: "copy",
    textContent: $(() => (copied.value ? "Copied" : label)),
    onclick: () => {
      void navigator.clipboard?.writeText(typeof text === "function" ? text() : text).then(() => {
        copied.value = true;
        setTimeout(() => (copied.value = false), 1500);
      });
    },
  });
}

/** Append `code` to `el` as highlighted tokens */
export function highlight(el: HTMLElement, code: string, lang: string) {
  for (const tok of tokenize(code, lang)) {
    if (!tok.cls) el.append(tok.text);
    else {
      const s = document.createElement("span");
      s.className = `tok-${tok.cls}`;
      s.textContent = tok.text;
      el.append(s);
    }
  }
}

/** Syntax-highlighted code with a copy button. Hidden lines (see markdown.ts) are dropped. */
export function CodeBlock(source: string, lang: string, label?: string) {
  const shown = visibleCode(source, lang).replace(/\n+$/, "");
  return div({ class: "code" }, () => {
    div({ class: "code-head" }, () => {
      span({ class: "code-lang", textContent: label ?? LANG_LABEL[lang] ?? lang ?? "" });
      CopyButton(shown);
    });
    pre((el) => {
      const c = document.createElement("code");
      highlight(c, shown, lang);
      el.append(c);
      scrollBox(el, `${label ?? LANG_LABEL[lang] ?? "Code"} sample`);
    });
  });
}

/** Code without a head or a copy button; long lines wrap on a phone */
export function CodeLines(source: string) {
  return pre({ class: "code-lines" }, (el) => {
    scrollBox(el, "Code sample");
    code(() => {
      for (const line of source.trimEnd().split("\n")) span({ class: "line" }, (row) => highlight(row, `${line}\n`, "ts"));
    });
  });
}

/** Leaves the browser's undo history intact, which writing to `value` doesn't */
const typeText = (text: string): boolean => document.execCommand("insertText", false, text);

/**
 * Code to edit: a textarea whose own text is clear, over the same text
 * highlighted. Tab moves on, as in any other field; Ctrl+Enter (or ⌘) runs.
 */
export function CodeEditor(props: { readonly label: string; readonly text: WritableSignal<string>; readonly onrun: () => void }) {
  return div({ class: "code-lines editor" }, () => {
    code({ ariaHidden: true }, (el) => {
      $e(() => {
        const lines = props.text.value.split("\n").map((line) => {
          const row = document.createElement("span");
          row.className = "line";
          highlight(row, `${line}\n`, "ts");
          return row;
        });
        el.replaceChildren(...lines);
      });
    });
    textarea({
      ariaLabel: props.label,
      ariaKeyShortcuts: "Control+Enter Meta+Enter",
      value: props.text,
      spellcheck: false,
      autocomplete: "off",
      autoCapitalize: "off",
      oninput: (e) => (props.text.value = e.currentTarget.value),
      onkeydown: (e) => {
        if (e.key !== "Enter" || e.isComposing) return;
        if (e.ctrlKey || e.metaKey) {
          e.preventDefault();
          props.onrun();
          return;
        }
        // A new line starts where the one above it does
        const { value, selectionStart } = e.currentTarget;
        const indent = /^ */.exec(value.slice(value.lastIndexOf("\n", selectionStart - 1) + 1, selectionStart))?.[0] ?? "";
        if (indent && typeText(`\n${indent}`)) e.preventDefault();
      },
    });
  });
}
