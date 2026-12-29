/**
 * A small syntax highlighter: code → tokens with a CSS class each
 * (`tok-k` keyword, `tok-s` string, `tok-c` comment, `tok-n` number,
 * `tok-f` function call, `tok-t` type, `tok-o` punctuation). Colors live in
 * styles.css so both themes work. Pure; the site turns tokens into spans.
 */

export interface Token {
  text: string;
  cls: "" | "k" | "s" | "c" | "n" | "f" | "t" | "o";
}

const KEYWORDS = new Set([
  "const", "let", "var", "import", "from", "export", "default", "function", "return",
  "if", "else", "for", "while", "do", "switch", "case", "break", "continue", "new",
  "delete", "typeof", "instanceof", "class", "extends", "implements", "interface",
  "type", "enum", "async", "await", "yield", "throw", "try", "catch", "finally",
  "true", "false", "null", "undefined", "void", "this", "super", "of", "in", "as",
  "keyof", "readonly", "declare", "satisfies", "infer", "is",
]);

const PRIMITIVES = new Set(["string", "number", "boolean", "object", "any", "never", "unknown", "bigint", "symbol"]);

const TS_TOKEN =
  /\/\/[^\n]*|\/\*[\s\S]*?\*\/|`(?:[^`\\]|\\[\s\S])*`|"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\b\d[\d_]*(?:\.\d+)?\b|[A-Za-z_$][\w$]*|=>|[{}()[\];,.<>:?|&=+\-*/%!~^@]|\s+|./g;

function tokenizeTs(code: string): Token[] {
  const raw = code.match(TS_TOKEN) ?? [];
  const out: Token[] = [];
  for (let i = 0; i < raw.length; i++) {
    const t = raw[i]!; // i < raw.length
    let cls: Token["cls"] = "";
    if (t.startsWith("//") || t.startsWith("/*")) cls = "c";
    else if (t[0] === '"' || t[0] === "'" || t[0] === "`") cls = "s";
    else if (/^\d/.test(t)) cls = "n";
    else if (/^[A-Za-z_$]/.test(t)) {
      let j = i + 1;
      while (j < raw.length && /^\s+$/.test(raw[j]!)) j++;
      const next = raw[j];
      const prev = raw[i - 1];
      if (KEYWORDS.has(t) && prev !== ".") cls = "k";
      else if (PRIMITIVES.has(t)) cls = "t";
      else if (next === "(" || (next === "<" && /^[a-z$]/.test(t) && raw[j + 2] !== "=")) cls = "f";
      else if (/^[A-Z]/.test(t)) cls = "t";
    } else if (!/^\s/.test(t)) cls = "o";
    out.push({ text: t, cls });
  }
  return out;
}

function tokenizeShell(code: string): Token[] {
  const out: Token[] = [];
  for (const line of code.split(/(\n)/)) {
    if (line === "\n") {
      out.push({ text: line, cls: "" });
      continue;
    }
    const m = /^(\s*)(#.*)$/.exec(line);
    if (m) {
      // Both groups are mandatory in the pattern
      out.push({ text: m[1]!, cls: "" }, { text: m[2]!, cls: "c" });
      continue;
    }
    const parts = line.match(/"[^"]*"|'[^']*'|\s+|[^\s"']+/g) ?? [];
    let first = true;
    for (const p of parts) {
      if (/^\s+$/.test(p)) out.push({ text: p, cls: "" });
      else {
        out.push({ text: p, cls: first ? "f" : p[0] === '"' || p[0] === "'" ? "s" : p.startsWith("-") ? "k" : "" });
        first = false;
      }
    }
  }
  return out;
}

export function tokenize(code: string, lang: string): Token[] {
  if (["ts", "typescript", "js", "javascript", "tsx", "jsx", "vue", "json"].includes(lang)) return tokenizeTs(code);
  if (["bash", "sh", "shell", "console"].includes(lang)) return tokenizeShell(code);
  return [{ text: code, cls: "" }];
}
