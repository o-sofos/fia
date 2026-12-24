import { $, Mut, button, div, pre, span } from "fia";
import { tokenize } from "../lib/highlight";
import { visibleCode } from "../lib/markdown";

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
function highlight(el: HTMLElement, code: string, lang: string) {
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
  const code = visibleCode(source, lang).replace(/\n+$/, "");
  return div({ class: "code" }, () => {
    div({ class: "code-head" }, () => {
      span({ class: "code-lang", textContent: label ?? LANG_LABEL[lang] ?? lang ?? "" });
      CopyButton(code);
    });
    pre((el) => {
      const c = document.createElement("code");
      highlight(c, code, lang);
      el.append(c);
    });
  });
}

/** One highlighted element per line, for code whose lines are marked or lit up on their own */
export function CodeLines(source: string, lineClass: (line: string) => string = () => "") {
  return pre({ class: "code-lines" }, (el) => {
    const c = document.createElement("code");
    for (const line of source.trimEnd().split("\n")) {
      const row = document.createElement("span");
      row.className = `line ${lineClass(line)}`.trimEnd();
      highlight(row, `${line}\n`, "ts");
      c.append(row);
    }
    el.append(c);
  });
}
